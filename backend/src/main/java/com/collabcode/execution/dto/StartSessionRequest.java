package com.collabcode.execution.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record StartSessionRequest(
        @NotNull UUID fileId,
        @NotBlank @Size(max = 65536) String code,
        @NotBlank @Size(max = 32) String language
) {}
