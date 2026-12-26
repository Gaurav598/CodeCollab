package com.collabcode.internal.security;

import com.collabcode.config.SecurityProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

public class ServiceJwtFilter extends OncePerRequestFilter {

    private final SecurityProperties properties;

    public ServiceJwtFilter(SecurityProperties properties) {
        this.properties = properties;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String path = stripContextPath(request);
        if (!path.equals("/internal") && !path.startsWith("/internal/")) {
            filterChain.doFilter(request, response);
            return;
        }

        String configuredSecret = properties.getServiceJwtSecret();
        if (configuredSecret == null || configuredSecret.isBlank()) {
            response.sendError(HttpStatus.INTERNAL_SERVER_ERROR.value(), "Service authentication is not configured");
            return;
        }

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            response.sendError(HttpStatus.UNAUTHORIZED.value(), "Missing service token");
            return;
        }

        String token = header.substring(7);
        if (token.isBlank()) {
            response.sendError(HttpStatus.UNAUTHORIZED.value(), "Missing service token");
            return;
        }
        byte[] expected = configuredSecret.getBytes(StandardCharsets.UTF_8);
        byte[] provided = token.getBytes(StandardCharsets.UTF_8);
        if (MessageDigest.isEqual(expected, provided)) {
            UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(
                        "sync-service",
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_SERVICE")));
            SecurityContextHolder.getContext().setAuthentication(auth);
            filterChain.doFilter(request, response);
        } else {
            response.sendError(HttpStatus.UNAUTHORIZED.value(), "Invalid service token");
        }
    }

    private String stripContextPath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String context = request.getContextPath();
        return context != null && !context.isBlank() && uri.startsWith(context)
                ? uri.substring(context.length())
                : uri;
    }
}
