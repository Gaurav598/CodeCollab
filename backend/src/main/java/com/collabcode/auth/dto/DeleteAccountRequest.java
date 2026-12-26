package com.collabcode.auth.dto;

public record DeleteAccountRequest(
        String currentPassword,
        String confirmation
) {}
