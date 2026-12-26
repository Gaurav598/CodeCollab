package com.collabcode.auth.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.room.service.InternalService;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Issues and atomically redeems short-lived, single-use WebSocket tickets so
 * browser Yjs upgrades never need to pass long-lived access JWTs in URLs.
 */
@Service
public class WsTicketService {

    static final int TICKET_TTL_SECONDS = 30;
    private static final int SESSION_WINDOW_SECONDS = 900;
    private static final String KEY_PREFIX = "ws:ticket:";

    private final StringRedisTemplate redis;
    private final InternalService internalService;
    private final SecureRandom secureRandom = new SecureRandom();
    private final ConcurrentHashMap<String, LocalTicket> fallbackTickets = new ConcurrentHashMap<>();

    public WsTicketService(StringRedisTemplate redis, InternalService internalService) {
        this.redis = redis;
        this.internalService = internalService;
    }

    public Map<String, Object> issueTicket(UUID userId, UUID roomId, UUID fileId) {
        // Verify caller actually has room + file access before issuing a ticket.
        internalService.validateCollaboration(roomId, fileId, userId);

        byte[] raw = new byte[32];
        secureRandom.nextBytes(raw);
        String ticket = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        long expiresAt = Instant.now().getEpochSecond() + TICKET_TTL_SECONDS;
        String payload = userId + "|" + roomId + "|" + fileId + "|" + expiresAt;

        boolean storedInRedis = false;
        try {
            redis.opsForValue().set(KEY_PREFIX + ticket, payload, Duration.ofSeconds(TICKET_TTL_SECONDS));
            storedInRedis = true;
        } catch (DataAccessException ignored) {
            // Fall back to process-local storage during transient Redis outages.
        }
        if (!storedInRedis) {
            fallbackTickets.put(ticket, new LocalTicket(userId, roomId, fileId, expiresAt));
            if (fallbackTickets.size() > 10_000) {
                long now = Instant.now().getEpochSecond();
                fallbackTickets.entrySet().removeIf(e -> e.getValue().expiresAt <= now);
            }
        }

        return Map.of(
                "ticket", ticket,
                "expiresInSeconds", TICKET_TTL_SECONDS
        );
    }

    public Map<String, Object> redeemTicket(String ticket, UUID roomId, UUID fileId) {
        if (ticket == null || ticket.isBlank() || ticket.length() > 128) {
            throw ApiException.unauthorized("INVALID_WS_TICKET", "Missing or invalid WebSocket ticket");
        }

        LocalTicket record = consume(ticket);
        if (record == null) {
            throw ApiException.unauthorized("INVALID_WS_TICKET", "WebSocket ticket is invalid, expired, or already used");
        }
        if (Instant.now().getEpochSecond() > record.expiresAt) {
            throw ApiException.unauthorized("EXPIRED_WS_TICKET", "WebSocket ticket has expired");
        }
        if (!record.roomId.equals(roomId) || !record.fileId.equals(fileId)) {
            throw ApiException.forbidden("TICKET_SCOPE_MISMATCH", "WebSocket ticket does not match requested room or file");
        }

        // Re-check live membership and role at upgrade time.
        Map<String, Object> access = internalService.validateCollaboration(roomId, fileId, record.userId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("allowed", access.get("allowed"));
        result.put("canEdit", access.get("canEdit"));
        result.put("role", access.get("role"));
        result.put("userId", record.userId.toString());
        result.put("tokenExp", Instant.now().getEpochSecond() + SESSION_WINDOW_SECONDS);
        return result;
    }

    private LocalTicket consume(String ticket) {
        try {
            String value = redis.opsForValue().getAndDelete(KEY_PREFIX + ticket);
            if (value != null) {
                return parsePayload(value);
            }
        } catch (DataAccessException ignored) {
            // Check local fallback below.
        }
        return fallbackTickets.remove(ticket);
    }

    private LocalTicket parsePayload(String payload) {
        String[] parts = payload.split("\\|");
        if (parts.length != 4) return null;
        try {
            return new LocalTicket(
                    UUID.fromString(parts[0]),
                    UUID.fromString(parts[1]),
                    UUID.fromString(parts[2]),
                    Long.parseLong(parts[3])
            );
        } catch (RuntimeException ex) {
            return null;
        }
    }

    private record LocalTicket(UUID userId, UUID roomId, UUID fileId, long expiresAt) {}
}
