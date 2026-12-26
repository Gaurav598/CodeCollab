package com.collabcode.ai.service;

import com.collabcode.config.AiProperties;
import org.springframework.stereotype.Component;

import java.util.regex.Pattern;

@Component
public class AiPromptSanitizer {

    private static final Pattern ENV_ASSIGNMENT = Pattern.compile(
            "(?i)(api[_-]?key|secret|token|password)([\"']?\\s*[:=]\\s*)([\"']?)([^\\s'\"`,;\\]\\}]+)\\3");
    private static final Pattern KNOWN_PREFIX_TOKENS = Pattern.compile(
            "\\b(sk-[a-zA-Z0-9_-]{16,}|gh[pousr]_[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\\b");
    private static final Pattern PEM_BLOCK = Pattern.compile("-----BEGIN [A-Z ]+-----[\\s\\S]*?-----END [A-Z ]+-----");
    private static final Pattern JWT = Pattern.compile("eyJ[a-zA-Z0-9_-]+\\.[a-zA-Z0-9_-]+\\.[a-zA-Z0-9_-]+");

    private final AiProperties properties;

    public AiPromptSanitizer(AiProperties properties) {
        this.properties = properties;
    }

    public String sanitize(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String sanitized = PEM_BLOCK.matcher(value).replaceAll("[REDACTED_PRIVATE_KEY]");
        sanitized = JWT.matcher(sanitized).replaceAll("[REDACTED_JWT]");
        sanitized = KNOWN_PREFIX_TOKENS.matcher(sanitized).replaceAll("[REDACTED_TOKEN]");
        sanitized = ENV_ASSIGNMENT.matcher(sanitized).replaceAll("$1$2$3[REDACTED]$3");
        if (sanitized.length() > properties.getMaxPromptChars()) {
            return sanitized.substring(0, properties.getMaxPromptChars()) + "\n[TRUNCATED]";
        }
        return sanitized;
    }
}
