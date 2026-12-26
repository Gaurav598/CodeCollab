package com.collabcode.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Origin validation for endpoints that create, rotate, or revoke the HttpOnly
 * refresh cookie. General API authorization remains a Bearer token and is not
 * cookie-authenticated.
 */
public class CookieCsrfFilter extends OncePerRequestFilter {

    private static final Set<String> PROTECTED_PATHS = Set.of(
            "/auth/login", "/auth/register", "/auth/refresh", "/auth/logout");
    private final List<Pattern> trustedOriginPatterns;

    public CookieCsrfFilter(String allowedOrigins, String frontendUrl) {
        this.trustedOriginPatterns = Arrays.stream((allowedOrigins + "," + frontendUrl).split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .map(CookieCsrfFilter::normalizeOrigin)
                .distinct()
                .map(CookieCsrfFilter::compileOriginPattern)
                .toList();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String path = stripContextPath(request);
        if (!"POST".equalsIgnoreCase(request.getMethod()) || !PROTECTED_PATHS.contains(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        String origin = request.getHeader("Origin");
        if (origin == null || origin.isBlank()) {
            // Non-browser clients and same-origin form submissions may omit Origin.
            // Cross-origin browser fetches include it and are validated below.
            filterChain.doFilter(request, response);
            return;
        }
        String normalizedOrigin = normalizeOrigin(origin);
        boolean trusted = trustedOriginPatterns.stream()
                .anyMatch(pattern -> pattern.matcher(normalizedOrigin).matches());
        if (!trusted) {
            response.sendError(HttpStatus.FORBIDDEN.value(), "Untrusted request origin");
            return;
        }
        filterChain.doFilter(request, response);
    }

    private String stripContextPath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String context = request.getContextPath();
        return context != null && !context.isBlank() && uri.startsWith(context)
                ? uri.substring(context.length())
                : uri;
    }

    private static Pattern compileOriginPattern(String normalizedPattern) {
        StringBuilder regex = new StringBuilder("^");
        for (String part : normalizedPattern.split("\\*", -1)) {
            regex.append(Pattern.quote(part));
            regex.append("[^/]*");
        }
        regex.setLength(regex.length() - "[^/]*".length());
        regex.append("$");
        return Pattern.compile(regex.toString(), Pattern.CASE_INSENSITIVE);
    }

    private static String normalizeOrigin(String raw) {
        try {
            URI uri = URI.create(raw);
            if (uri.getScheme() == null || uri.getHost() == null) {
                return raw.replaceAll("/+$", "").toLowerCase();
            }
            int port = uri.getPort();
            return uri.getScheme().toLowerCase() + "://" + uri.getHost().toLowerCase()
                    + (port == -1 ? "" : ":" + port);
        } catch (RuntimeException ex) {
            return raw.replaceAll("/+$", "").toLowerCase();
        }
    }
}
