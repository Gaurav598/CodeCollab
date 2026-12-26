package com.collabcode.execution.dto;

public record StartSessionResponse(
        String sessionId,
        boolean compileError,
        String stdout,
        String stderr,
        int exitCode,
        long executionTimeMs,
        String error
) {}
