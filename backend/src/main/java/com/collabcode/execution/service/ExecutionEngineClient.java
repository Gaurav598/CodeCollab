package com.collabcode.execution.service;

import com.collabcode.config.ExecutionEngineProperties;
import com.collabcode.execution.dto.SandboxExecuteResult;
import com.collabcode.execution.dto.StartSessionResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

/**
 * HTTP client for the remote Execution Engine.
 */
@Service
public class ExecutionEngineClient {

    private static final Logger logger = LoggerFactory.getLogger(ExecutionEngineClient.class);

    private final RestTemplate restTemplate;
    private final ExecutionEngineProperties executionEngineProperties;
    private final HttpClient streamingClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public ExecutionEngineClient(RestTemplate restTemplate,
                                 ExecutionEngineProperties executionEngineProperties) {
        this.restTemplate = restTemplate;
        this.executionEngineProperties = executionEngineProperties;
    }

    public SandboxExecuteResult execute(String language, String sourceCode, String stdin, int timeoutMs) {
        if (executionEngineProperties.getEngineUrl() == null || executionEngineProperties.getEngineUrl().isBlank()) {
            return errorResult("Execution engine is not configured");
        }
        String baseUrl = executionEngineProperties.getEngineUrl().replaceAll("/+$", "");
        String url = baseUrl + "/execute";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        String apiKey = executionEngineProperties.getApiKey();
        if (apiKey != null && !apiKey.isBlank()) {
            headers.setBearerAuth(apiKey);
        }

        int safeTimeout = Math.min(Math.max(timeoutMs, 250), executionEngineProperties.getMaxTimeoutMs());
        int compileTimeout = Math.min(Math.max(safeTimeout, 12000), 15000);
        Map<String, Object> body = Map.of(
                "language", language,
                "version", "*",
                "files", java.util.List.of(Map.of("content", sourceCode)),
                "stdin", stdin != null ? stdin : "",
                "run_timeout", safeTimeout,
                "compile_timeout", compileTimeout
        );

        try {
            ResponseEntity<Map> response = restTemplate.postForEntity(
                    url,
                    new HttpEntity<>(body, headers),
                    Map.class
            );
            if (response.getBody() == null) {
                return errorResult("Empty response from execution engine");
            }

            Map<String, Object> respBody = response.getBody();
            if (respBody.containsKey("message")) {
                 return errorResult("Engine Error: " + respBody.get("message"));
            }

            // Native CollabCode execution-engine contract.
            if (respBody.containsKey("stdout") || respBody.containsKey("timedOut")) {
                String stdout = stringValue(respBody.get("stdout"));
                String stderr = stringValue(respBody.get("stderr"));
                int exitCode = respBody.get("exitCode") instanceof Number number ? number.intValue() : 1;
                long executionTime = respBody.get("executionTimeMs") instanceof Number number ? number.longValue() : 0L;
                boolean timedOut = Boolean.TRUE.equals(respBody.get("timedOut"));
                String error = respBody.get("error") == null ? null : respBody.get("error").toString();
                return new SandboxExecuteResult(stdout, stderr, exitCode, executionTime, timedOut, error);
            }

            String stdout = "";
            String stderr = "";
            int exitCode = 0;

            if (respBody.get("compile") instanceof Map<?, ?> compile) {
                if (compile.get("code") instanceof Number n && n.intValue() != 0) {
                    Object out = compile.get("output");
                    return new SandboxExecuteResult("", out != null ? out.toString() : "", n.intValue(), 0, false, null);
                }
            }

            boolean timedOut = false;
            if (respBody.get("run") instanceof Map<?, ?> run) {
                Object outObj = run.get("stdout");
                stdout = outObj != null ? outObj.toString() : "";
                
                Object errObj = run.get("stderr");
                stderr = errObj != null ? errObj.toString() : "";
                
                if (run.get("code") instanceof Number n) {
                    exitCode = n.intValue();
                } else if (run.get("signal") != null) {
                    exitCode = 1;
                    stderr += "\nTerminated by signal: " + run.get("signal");
                    timedOut = "SIGKILL".equalsIgnoreCase(run.get("signal").toString());
                }
            }

            return new SandboxExecuteResult(stdout, stderr, exitCode, 0, timedOut,
                    timedOut ? "EXECUTION_TIMEOUT" : null);
        } catch (RestClientException ex) {
            logger.warn("Remote execution engine call failed: {}", ex.getMessage());
            return errorResult("Execution engine is currently unavailable. Please try again later.");
        }
    }

    public StartSessionResponse startSession(String language, String sourceCode) {
        if (executionEngineProperties.getEngineUrl() == null || executionEngineProperties.getEngineUrl().isBlank()) {
            return new StartSessionResponse(null, true, "", "Execution engine is not configured", 1, 0, "ENGINE_UNAVAILABLE");
        }
        String baseUrl = executionEngineProperties.getEngineUrl().replaceAll("/+$", "");
        String url = baseUrl + "/sessions";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String apiKey = executionEngineProperties.getApiKey();
        if (apiKey != null && !apiKey.isBlank()) {
            headers.setBearerAuth(apiKey);
        }

        int compileTimeout = Math.min(Math.max(executionEngineProperties.getDefaultTimeoutMs(), 12000), 15000);
        Map<String, Object> body = Map.of(
                "language", language,
                "sourceCode", sourceCode,
                "compile_timeout", compileTimeout
        );

        try {
            @SuppressWarnings("rawtypes")
            ResponseEntity<Map> response = restTemplate.postForEntity(url, new HttpEntity<>(body, headers), Map.class);
            if (response.getBody() == null) {
                return new StartSessionResponse(null, true, "", "Empty response from execution engine", 1, 0, "ENGINE_UNAVAILABLE");
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> resp = response.getBody();
            boolean compileError = Boolean.TRUE.equals(resp.get("compileError"));
            String sessionId = resp.get("sessionId") == null ? null : resp.get("sessionId").toString();
            String stdout = stringValue(resp.get("stdout"));
            String stderr = stringValue(resp.get("stderr"));
            int exitCode = resp.get("exitCode") instanceof Number n ? n.intValue() : (compileError ? 1 : 0);
            long execTime = resp.get("executionTimeMs") instanceof Number n ? n.longValue() : 0L;
            String error = resp.get("error") == null ? null : resp.get("error").toString();
            return new StartSessionResponse(sessionId, compileError, stdout, stderr, exitCode, execTime, error);
        } catch (HttpStatusCodeException ex) {
            return new StartSessionResponse(null, true, "", "Execution engine rejected session: " + ex.getStatusCode().value(), 1, 0, "ENGINE_ERROR");
        } catch (RestClientException ex) {
            logger.warn("Execution engine session start failed: {}", ex.getMessage());
            return new StartSessionResponse(null, true, "", "Execution engine is currently unavailable.", 1, 0, "ENGINE_UNAVAILABLE");
        }
    }

    public InputStream openSessionEvents(String sessionId) throws IOException, InterruptedException {
        String baseUrl = executionEngineProperties.getEngineUrl().replaceAll("/+$", "");
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/sessions/" + sessionId + "/events"))
                .timeout(Duration.ofSeconds(70))
                .header("Accept", "text/event-stream")
                .GET();
        String apiKey = executionEngineProperties.getApiKey();
        if (apiKey != null && !apiKey.isBlank()) {
            reqBuilder.header("Authorization", "Bearer " + apiKey);
        }
        HttpResponse<InputStream> resp = streamingClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofInputStream());
        if (resp.statusCode() != 200) {
            resp.body().close();
            throw new IOException("Execution session stream returned HTTP " + resp.statusCode());
        }
        return resp.body();
    }

    public boolean sendSessionInput(String sessionId, String data) {
        String baseUrl = executionEngineProperties.getEngineUrl().replaceAll("/+$", "");
        String url = baseUrl + "/sessions/" + sessionId + "/input";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String apiKey = executionEngineProperties.getApiKey();
        if (apiKey != null && !apiKey.isBlank()) {
            headers.setBearerAuth(apiKey);
        }
        try {
            restTemplate.postForEntity(url, new HttpEntity<>(Map.of("data", data), headers), Map.class);
            return true;
        } catch (RestClientException ex) {
            logger.debug("Session input forward failed for {}: {}", sessionId, ex.getMessage());
            return false;
        }
    }

    public void killSession(String sessionId) {
        String baseUrl = executionEngineProperties.getEngineUrl().replaceAll("/+$", "");
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/sessions/" + sessionId))
                .timeout(Duration.ofSeconds(5))
                .DELETE();
        String apiKey = executionEngineProperties.getApiKey();
        if (apiKey != null && !apiKey.isBlank()) {
            reqBuilder.header("Authorization", "Bearer " + apiKey);
        }
        try {
            streamingClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.discarding());
        } catch (Exception ex) {
            logger.debug("Session kill failed for {}: {}", sessionId, ex.getMessage());
        }
    }

    private SandboxExecuteResult errorResult(String message) {
        return new SandboxExecuteResult("", message, 1, 0, false, "ENGINE_UNAVAILABLE");
    }

    private String stringValue(Object value) {
        return value == null ? "" : value.toString();
    }
}
