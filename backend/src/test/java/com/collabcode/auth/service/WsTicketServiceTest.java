package com.collabcode.auth.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.room.service.InternalService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class WsTicketServiceTest {

    private StringRedisTemplate redis;
    private ValueOperations<String, String> valueOps;
    private InternalService internalService;
    private WsTicketService service;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        redis = mock(StringRedisTemplate.class);
        valueOps = mock(ValueOperations.class);
        internalService = mock(InternalService.class);
        when(redis.opsForValue()).thenReturn(valueOps);
        service = new WsTicketService(redis, internalService);
    }

    @Test
    void ticketIsSingleUseAndWorksWithInMemoryFallbackWhenRedisUnavailable() {
        UUID userId = UUID.randomUUID();
        UUID roomId = UUID.randomUUID();
        UUID fileId = UUID.randomUUID();

        doThrow(new DataAccessResourceFailureException("Redis down"))
                .when(valueOps).set(anyString(), anyString(), any());
        when(valueOps.getAndDelete(anyString()))
                .thenThrow(new DataAccessResourceFailureException("Redis down"));
        when(internalService.validateCollaboration(roomId, fileId, userId))
                .thenReturn(Map.of("allowed", true, "canEdit", true, "role", "editor"));

        Map<String, Object> issued = service.issueTicket(userId, roomId, fileId);
        String ticket = (String) issued.get("ticket");
        assertNotNull(ticket);
        assertEquals(30, issued.get("expiresInSeconds"));

        Map<String, Object> redeemed = service.redeemTicket(ticket, roomId, fileId);
        assertEquals(true, redeemed.get("allowed"));
        assertEquals(true, redeemed.get("canEdit"));
        assertEquals(userId.toString(), redeemed.get("userId"));

        // Second redemption of the same single-use ticket must be rejected.
        ApiException replay = assertThrows(ApiException.class,
                () -> service.redeemTicket(ticket, roomId, fileId));
        assertEquals("INVALID_WS_TICKET", replay.getCode());
    }

    @Test
    void rejectsTicketRedeemedForDifferentFileOrRoom() {
        UUID userId = UUID.randomUUID();
        UUID roomId = UUID.randomUUID();
        UUID fileId = UUID.randomUUID();
        UUID otherFileId = UUID.randomUUID();

        doThrow(new DataAccessResourceFailureException("Redis down"))
                .when(valueOps).set(anyString(), anyString(), any());
        when(valueOps.getAndDelete(anyString()))
                .thenThrow(new DataAccessResourceFailureException("Redis down"));
        when(internalService.validateCollaboration(roomId, fileId, userId))
                .thenReturn(Map.of("allowed", true, "canEdit", true, "role", "editor"));

        String ticket = (String) service.issueTicket(userId, roomId, fileId).get("ticket");

        ApiException ex = assertThrows(ApiException.class,
                () -> service.redeemTicket(ticket, roomId, otherFileId));
        assertEquals("TICKET_SCOPE_MISMATCH", ex.getCode());
    }
}
