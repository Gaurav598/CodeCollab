package com.collabcode.execution.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.config.ExecutionEngineProperties;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ExecutionRateLimiter {

    private static final String KEY_PREFIX = "execution:rate:";
    private static final DefaultRedisScript<Long> FIXED_WINDOW_SCRIPT = new DefaultRedisScript<>(
            "local c = redis.call('INCR', KEYS[1]); " +
            "if c == 1 or redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; " +
            "return c;",
            Long.class);

    private final StringRedisTemplate redis;
    private final ExecutionEngineProperties properties;
    private final ConcurrentHashMap<String, LocalWindow> fallbackWindows = new ConcurrentHashMap<>();

    public ExecutionRateLimiter(StringRedisTemplate redis, ExecutionEngineProperties properties) {
        this.redis = redis;
        this.properties = properties;
    }

    public void checkLimit(UUID userId, UUID roomId) {
        checkRedisLimit(KEY_PREFIX + "user:" + userId, properties.getRateLimitPerMinute());
        checkRedisLimit(KEY_PREFIX + "room:" + roomId, properties.getRateLimitPerMinute() * 5);
    }

    private void checkRedisLimit(String key, int limit) {
        try {
            Long count = redis.execute(FIXED_WINDOW_SCRIPT, List.of(key), "60");
            if (count != null && count > limit) {
                throw new ApiException(
                        org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                        "RATE_LIMIT_EXCEEDED",
                        "Execution rate limit exceeded. Try again later."
                );
            }
        } catch (ApiException ex) {
            throw ex; // re-throw rate-limit exceptions
        } catch (org.springframework.dao.DataAccessException ex) {
            checkLocalLimit(key, limit);
        }
    }

    private void checkLocalLimit(String key, int limit) {
        long minute = Instant.now().getEpochSecond() / 60;
        LocalWindow window = fallbackWindows.compute(key, (ignored, existing) -> {
            if (existing == null || existing.minute != minute) return new LocalWindow(minute, 1);
            existing.count++;
            return existing;
        });
        if (window.count > limit) {
            throw new ApiException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                    "RATE_LIMIT_EXCEEDED", "Execution rate limit exceeded. Try again later.");
        }
        if (fallbackWindows.size() > 10_000) {
            fallbackWindows.entrySet().removeIf(entry -> entry.getValue().minute < minute - 1);
        }
    }

    private static final class LocalWindow {
        private final long minute;
        private int count;

        private LocalWindow(long minute, int count) {
            this.minute = minute;
            this.count = count;
        }
    }
}
