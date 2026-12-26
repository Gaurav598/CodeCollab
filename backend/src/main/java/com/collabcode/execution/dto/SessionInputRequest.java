package com.collabcode.execution.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SessionInputRequest(
        @NotNull @Size(max = 4096) String data
) {}
