package com.collabcode.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestTemplate;
import org.springframework.boot.web.client.RestTemplateBuilder;
import java.time.Duration;

@Configuration
public class RestTemplateConfig {

    @Bean
    public RestTemplate restTemplate(RestTemplateBuilder builder, AiProperties ai, ExecutionEngineProperties execution) {
        // Keep per-request read timeout below the total AI gateway budget so fallback
        // providers still get attempted if the primary provider stalls.
        int aiPerRequestTimeoutMs = Math.max(3000, Math.min(8000, ai.getTimeoutMs() / 2));
        int readTimeoutMs = Math.max(aiPerRequestTimeoutMs, execution.getMaxTimeoutMs() + 2000);
        return builder
                .connectTimeout(Duration.ofSeconds(3))
                .readTimeout(Duration.ofMillis(readTimeoutMs))
                .build();
    }
}
