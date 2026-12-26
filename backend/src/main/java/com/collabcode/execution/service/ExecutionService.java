package com.collabcode.execution.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.config.ExecutionEngineProperties;
import com.collabcode.execution.dto.RunCodeRequest;
import com.collabcode.execution.dto.RunCodeResponse;
import com.collabcode.execution.dto.SandboxExecuteResult;
import com.collabcode.execution.dto.StartSessionRequest;
import com.collabcode.execution.dto.StartSessionResponse;
import com.collabcode.room.domain.FileEntry;
import com.collabcode.room.repository.FileRepository;
import com.collabcode.room.service.RoomAccessService;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ExecutionService {

    private static final Set<String> SUPPORTED_LANGUAGES = Set.of(
            "java", "c", "cpp", "python", "javascript", "typescript", "go"
    );

    private record SessionOwner(UUID userId, UUID roomId, Instant createdAt) {}

    private final ConcurrentHashMap<String, SessionOwner> activeSessions = new ConcurrentHashMap<>();

    private final FileRepository fileRepository;
    private final RoomAccessService roomAccessService;
    private final ExecutionEngineClient executionEngineClient;
    private final ExecutionRateLimiter rateLimiter;
    private final ExecutionEngineProperties executionEngineProperties;

    public ExecutionService(FileRepository fileRepository,
                            RoomAccessService roomAccessService,
                            ExecutionEngineClient executionEngineClient,
                            ExecutionRateLimiter rateLimiter,
                            ExecutionEngineProperties executionEngineProperties) {
        this.fileRepository = fileRepository;
        this.roomAccessService = roomAccessService;
        this.executionEngineClient = executionEngineClient;
        this.rateLimiter = rateLimiter;
        this.executionEngineProperties = executionEngineProperties;
    }

    
    public RunCodeResponse runCode(RunCodeRequest request, UUID userId) {
        if (!SUPPORTED_LANGUAGES.contains(request.language().toLowerCase())) {
            throw ApiException.badRequest("UNSUPPORTED_LANGUAGE",
                    "Language not supported. Supported: " + String.join(", ", SUPPORTED_LANGUAGES));
        }

        FileEntry file = fileRepository.findById(request.fileId())
                .orElseThrow(() -> ApiException.notFound("FILE_NOT_FOUND", "File not found"));

        roomAccessService.requireEditor(file.getRoomId(), userId);
        rateLimiter.checkLimit(userId, file.getRoomId());

        SandboxExecuteResult result = executionEngineClient.execute(
                request.language().toLowerCase(),
                request.code(),
                request.stdin(),
                executionEngineProperties.getDefaultTimeoutMs()
        );

        return toResponse(result);
    }

    public StartSessionResponse startSession(StartSessionRequest request, UUID userId) {
        String lang = request.language().toLowerCase();
        if (!SUPPORTED_LANGUAGES.contains(lang)) {
            throw ApiException.badRequest("UNSUPPORTED_LANGUAGE",
                    "Language not supported. Supported: " + String.join(", ", SUPPORTED_LANGUAGES));
        }

        FileEntry file = fileRepository.findById(request.fileId())
                .orElseThrow(() -> ApiException.notFound("FILE_NOT_FOUND", "File not found"));

        roomAccessService.requireEditor(file.getRoomId(), userId);
        rateLimiter.checkLimit(userId, file.getRoomId());
        pruneExpiredSessions();

        StartSessionResponse response = executionEngineClient.startSession(lang, request.code());
        if (!response.compileError() && response.sessionId() != null) {
            activeSessions.put(response.sessionId(), new SessionOwner(userId, file.getRoomId(), Instant.now()));
        }
        return response;
    }

    public InputStream openSessionEvents(String sessionId, UUID userId) throws IOException, InterruptedException {
        requireSessionOwner(sessionId, userId);
        return executionEngineClient.openSessionEvents(sessionId);
    }

    public void sendSessionInput(String sessionId, String data, UUID userId) {
        requireSessionOwner(sessionId, userId);
        if (!executionEngineClient.sendSessionInput(sessionId, data)) {
            activeSessions.remove(sessionId);
            throw ApiException.notFound("SESSION_CLOSED", "Execution session has already ended");
        }
    }

    public void killSession(String sessionId, UUID userId) {
        SessionOwner owner = activeSessions.get(sessionId);
        if (owner == null) {
            return;
        }
        if (!owner.userId().equals(userId)) {
            throw ApiException.forbidden("SESSION_FORBIDDEN", "You do not own this execution session");
        }
        activeSessions.remove(sessionId);
        executionEngineClient.killSession(sessionId);
    }

    public void releaseSession(String sessionId) {
        activeSessions.remove(sessionId);
    }

    private void requireSessionOwner(String sessionId, UUID userId) {
        if (sessionId == null || !sessionId.matches("^[a-fA-F0-9-]{8,64}$")) {
            throw ApiException.badRequest("INVALID_SESSION_ID", "Invalid execution session ID");
        }
        SessionOwner owner = activeSessions.get(sessionId);
        if (owner == null) {
            throw ApiException.notFound("SESSION_NOT_FOUND", "Execution session not found or expired");
        }
        if (!owner.userId().equals(userId)) {
            throw ApiException.forbidden("SESSION_FORBIDDEN", "You do not own this execution session");
        }
        roomAccessService.requireEditor(owner.roomId(), userId);
    }

    private void pruneExpiredSessions() {
        Instant cutoff = Instant.now().minusSeconds(120);
        activeSessions.entrySet().removeIf(entry -> entry.getValue().createdAt().isBefore(cutoff));
    }

    private RunCodeResponse toResponse(SandboxExecuteResult result) {
        String stderr = nullToEmpty(result.stderr());
        if (result.timedOut()) {
            stderr = stderr.isBlank()
                    ? "Execution timed out"
                    : stderr;
        }
        if (result.error() != null && !"EXECUTION_TIMEOUT".equals(result.error())) {
            stderr = stderr.isBlank() ? result.error() : stderr;
        }
        return new RunCodeResponse(
                nullToEmpty(result.stdout()),
                stderr,
                result.exitCode(),
                result.executionTimeMs()
        );
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
