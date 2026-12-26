package com.collabcode.execution.controller;

import com.collabcode.auth.security.CollabUserDetails;
import com.collabcode.execution.dto.RunCodeRequest;
import com.collabcode.execution.dto.RunCodeResponse;
import com.collabcode.execution.dto.SessionInputRequest;
import com.collabcode.execution.dto.StartSessionRequest;
import com.collabcode.execution.dto.StartSessionResponse;
import com.collabcode.execution.service.ExecutionService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.InputStream;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/execution")
public class ExecutionController {

    private final ExecutionService executionService;

    public ExecutionController(ExecutionService executionService) {
        this.executionService = executionService;
    }

    /** POST /execution/run — batch execution with pre-supplied stdin */
    @PostMapping("/run")
    public ResponseEntity<RunCodeResponse> runCode(
            @Valid @RequestBody RunCodeRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        RunCodeResponse response = executionService.runCode(request, userId(principal));
        return ResponseEntity.ok(response);
    }

    /** POST /execution/sessions — start an interactive PTY execution session */
    @PostMapping("/sessions")
    public ResponseEntity<StartSessionResponse> startSession(
            @Valid @RequestBody StartSessionRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(executionService.startSession(request, userId(principal)));
    }

    /** GET /execution/sessions/{sessionId}/events — live SSE output stream */
    @GetMapping(value = "/sessions/{sessionId}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<StreamingResponseBody> streamSessionEvents(
            @PathVariable String sessionId,
            @AuthenticationPrincipal UserDetails principal) throws Exception {
        InputStream upstream = executionService.openSessionEvents(sessionId, userId(principal));
        StreamingResponseBody body = outputStream -> {
            byte[] buffer = new byte[1024];
            try (InputStream in = upstream) {
                int read;
                while ((read = in.read(buffer)) != -1) {
                    outputStream.write(buffer, 0, read);
                    outputStream.flush();
                }
            } finally {
                executionService.releaseSession(sessionId);
            }
        };
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_EVENT_STREAM)
                .header("Cache-Control", "no-cache, no-transform")
                .header("X-Accel-Buffering", "no")
                .body(body);
    }

    /** POST /execution/sessions/{sessionId}/input — send interactive stdin to running session */
    @PostMapping("/sessions/{sessionId}/input")
    public ResponseEntity<Map<String, Boolean>> sendSessionInput(
            @PathVariable String sessionId,
            @Valid @RequestBody SessionInputRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        executionService.sendSessionInput(sessionId, request.data(), userId(principal));
        return ResponseEntity.ok(Map.of("ok", true));
    }

    /** DELETE /execution/sessions/{sessionId} — terminate a running session */
    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<Map<String, Boolean>> killSession(
            @PathVariable String sessionId,
            @AuthenticationPrincipal UserDetails principal) {
        executionService.killSession(sessionId, userId(principal));
        return ResponseEntity.ok(Map.of("ok", true));
    }

    private UUID userId(UserDetails principal) {
        return ((CollabUserDetails) principal).getId();
    }
}
