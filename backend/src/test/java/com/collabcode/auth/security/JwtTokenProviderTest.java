package com.collabcode.auth.security;

import com.collabcode.auth.domain.User;
import com.collabcode.config.SecurityProperties;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class JwtTokenProviderTest {

    private static final String TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";
    private JwtTokenProvider provider;

    @BeforeEach
    void setUp() {
        SecurityProperties props = new SecurityProperties(
                TEST_SECRET, 900, 30, "service-secret-placeholder", false);
        provider = new JwtTokenProvider(props);
    }

    @Test
    void generatedTokenContainsSubAndUsernameWithoutEmailPii() {
        UUID userId = UUID.randomUUID();
        User user = mock(User.class);
        when(user.getId()).thenReturn(userId);
        when(user.getUsername()).thenReturn("alice");

        String token = provider.generateAccessToken(user);
        assertTrue(provider.isValid(token));
        assertEquals(userId, provider.extractUserId(token));

        Claims claims = provider.parseToken(token);
        assertEquals(userId.toString(), claims.getSubject());
        assertEquals("alice", claims.get("username", String.class));
        assertNull(claims.get("email"), "Access JWT must not leak email PII");
        assertNotNull(claims.getIssuedAt());
        assertNotNull(claims.getExpiration());
    }

    @Test
    void rejectsTokenSignedWithDifferentSecret() {
        SecurityProperties otherProps = new SecurityProperties(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 900, 30, "svc", false);
        JwtTokenProvider otherProvider = new JwtTokenProvider(otherProps);

        User user = mock(User.class);
        when(user.getId()).thenReturn(UUID.randomUUID());
        when(user.getUsername()).thenReturn("bob");

        String foreignToken = otherProvider.generateAccessToken(user);
        assertFalse(provider.isValid(foreignToken));
    }
}
