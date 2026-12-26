package com.collabcode.auth.security;

import com.collabcode.auth.domain.AuthProvider;
import com.collabcode.auth.domain.User;
import com.collabcode.auth.repository.UserRepository;
import com.collabcode.auth.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Handles the OAuth2 post-authorization callback:
 * 1. Extracts verified provider identity from OAuth2User (with GitHub private-email fallback).
 * 2. Finds or creates the local User record without silently auto-linking unverified local accounts.
 * 3. Creates a Session, sets httpOnly refreshToken cookie, clears temporary OAuth HTTP session.
 * 4. Redirects to /auth/success on the frontend.
 */
@Component
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final AuthService authService;
    private final OAuth2AuthorizedClientService authorizedClientService;
    private final RestTemplate restTemplate;
    private final String frontendUrl;
    private final SecureRandom secureRandom = new SecureRandom();

    public OAuth2SuccessHandler(UserRepository userRepository,
                                AuthService authService,
                                OAuth2AuthorizedClientService authorizedClientService,
                                RestTemplate restTemplate,
                                @Value("${collabcode.frontend-url}") String frontendUrl) {
        this.userRepository = userRepository;
        this.authService = authService;
        this.authorizedClientService = authorizedClientService;
        this.restTemplate = restTemplate;
        this.frontendUrl = frontendUrl;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();
        String registrationId = resolveRegistrationId(authentication);

        String resolvedEmail = resolveEmail(oAuth2User, registrationId, authentication);
        invalidateTempSession(request);
        if (resolvedEmail == null || resolvedEmail.isBlank()) {
            getRedirectStrategy().sendRedirect(request, response, frontendUrl + "/login?error=oauth_email_required");
            return;
        }

        String email = resolvedEmail.trim().toLowerCase(Locale.ROOT);
        String name  = oAuth2User.getAttribute("name");
        String avatar = oAuth2User.getAttribute("avatar_url");
        if (avatar == null) avatar = oAuth2User.getAttribute("picture");
        final String finalAvatar = avatar;

        AuthProvider provider = "github".equals(registrationId) ? AuthProvider.github : AuthProvider.google;

        Optional<User> existing = userRepository.findByEmail(email);
        User user;
        if (existing.isPresent()) {
            user = existing.get();
            if (user.getProvider() == AuthProvider.local) {
                getRedirectStrategy().sendRedirect(request, response, frontendUrl + "/login?error=oauth_account_exists_local");
                return;
            }
        } else {
            String username = generateUsername(name, email);
            user = userRepository.save(User.createOAuth(username, email, finalAvatar, provider));
        }

        authService.issueRefreshCookie(response, user);
        getRedirectStrategy().sendRedirect(request, response, frontendUrl + "/auth/success");
    }

    private void invalidateTempSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    private String resolveEmail(OAuth2User oAuth2User, String registrationId, Authentication authentication) {
        if ("google".equals(registrationId)) {
            Object verified = oAuth2User.getAttribute("email_verified");
            if (verified != null && !Boolean.TRUE.equals(verified)) {
                return null;
            }
        }
        String email = oAuth2User.getAttribute("email");
        if (email != null && !email.isBlank()) {
            return email;
        }
        if ("github".equals(registrationId) && authentication instanceof OAuth2AuthenticationToken oauthToken) {
            return fetchGithubPrimaryVerifiedEmail(oauthToken);
        }
        return null;
    }

    private String fetchGithubPrimaryVerifiedEmail(OAuth2AuthenticationToken oauthToken) {
        try {
            OAuth2AuthorizedClient client = authorizedClientService.loadAuthorizedClient(
                    oauthToken.getAuthorizedClientRegistrationId(),
                    oauthToken.getName());
            if (client == null || client.getAccessToken() == null) {
                return null;
            }
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(client.getAccessToken().getTokenValue());
            headers.set(HttpHeaders.ACCEPT, "application/vnd.github+json");
            ResponseEntity<List<Map<String, Object>>> resp = restTemplate.exchange(
                    "https://api.github.com/user/emails",
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    new ParameterizedTypeReference<>() {});
            List<Map<String, Object>> emails = resp.getBody();
            if (emails == null) return null;
            return emails.stream()
                    .filter(e -> Boolean.TRUE.equals(e.get("verified")) && e.get("email") instanceof String)
                    .sorted((a, b) -> Boolean.compare(Boolean.TRUE.equals(b.get("primary")), Boolean.TRUE.equals(a.get("primary"))))
                    .map(e -> (String) e.get("email"))
                    .findFirst()
                    .orElse(null);
        } catch (RuntimeException ex) {
            return null;
        }
    }

    private String resolveRegistrationId(Authentication authentication) {
        if (authentication instanceof OAuth2AuthenticationToken token) {
            return token.getAuthorizedClientRegistrationId();
        }
        return "google";
    }

    private String generateUsername(String name, String email) {
        String base = (name != null && !name.isBlank())
                ? name.replaceAll("\\s+", "").toLowerCase()
                : email.split("@")[0];
        base = base.replaceAll("[^a-z0-9_]", "");
        if (base.isBlank()) {
            base = "user";
        }
        base = base.substring(0, Math.min(base.length(), 20));

        String username;
        do {
            username = base + "_" + (secureRandom.nextInt(90000) + 10000);
        } while (userRepository.existsByUsernameIgnoreCase(username));
        return username;
    }
}
