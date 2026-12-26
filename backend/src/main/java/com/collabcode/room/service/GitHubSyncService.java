package com.collabcode.room.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.room.domain.FileEntry;
import com.collabcode.room.domain.Room;
import com.collabcode.room.repository.FileRepository;
import com.collabcode.room.repository.RoomRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Bounded, SSRF-safe GitHub repository import and workspace push service.
 * Personal access tokens are used only for the single outbound GitHub API call
 * and are never logged or persisted.
 */
@Service
public class GitHubSyncService {

    private static final String GITHUB_API = "https://api.github.com";
    private static final Pattern REPO_URL_PATTERN = Pattern.compile(
            "^(?:https?://github\\.com/)?([A-Za-z0-9_.-]{1,100})/([A-Za-z0-9_.-]{1,100}?)(?:\\.git)?(?:/.*)?$");
    private static final Pattern BRANCH_PATTERN = Pattern.compile("^[A-Za-z0-9._/-]{1,120}$");
    private static final int MAX_IMPORT_FILES = 25;
    private static final int MAX_PUSH_FILES = 30;
    private static final int MAX_FILE_BYTES = 100 * 1024;

    private static final Set<String> IGNORED_DIRS = Set.of(
            ".git", "node_modules", "dist", "build", ".next", "target", ".gradle",
            "__pycache__", ".venv", "venv", "vendor", ".idea", ".vscode", "coverage"
    );

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "c", "h", "cpp", "cc", "cxx", "hpp", "java", "py", "js", "jsx", "mjs", "cjs",
            "ts", "tsx", "go", "rs", "rb", "php", "cs", "kt", "swift", "sh", "bash",
            "html", "css", "scss", "json", "yml", "yaml", "toml", "xml", "sql",
            "md", "txt", "env", "gitignore", "dockerfile", "makefile", "gradle"
    );

    private static final Set<String> ALLOWED_EXACT_NAMES = Set.of(
            "dockerfile", "makefile", "readme", "license", ".gitignore", ".env.example"
    );

    private final RoomRepository roomRepository;
    private final FileRepository fileRepository;
    private final RoomAccessService roomAccessService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public GitHubSyncService(
            RoomRepository roomRepository,
            FileRepository fileRepository,
            RoomAccessService roomAccessService,
            SimpMessagingTemplate messagingTemplate,
            ObjectMapper objectMapper) {
        this.roomRepository = roomRepository;
        this.fileRepository = fileRepository;
        this.roomAccessService = roomAccessService;
        this.messagingTemplate = messagingTemplate;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public Map<String, Object> importRepository(
            String roomCode,
            UUID userId,
            String repoUrl,
            String requestedBranch,
            String subpath,
            String token) {
        Room room = findRoom(roomCode);
        roomAccessService.requireEditor(room.getId(), userId);

        RepoRef repo = parseRepoRef(repoUrl);
        String branch = sanitizeBranch(requestedBranch);
        String prefix = normalizeSubpath(subpath);

        if (branch == null) {
            JsonNode repoMeta = githubGetJson(
                    GITHUB_API + "/repos/" + repo.owner() + "/" + repo.name(),
                    token);
            branch = repoMeta.path("default_branch").asText("main");
        }

        String encodedBranch = URLEncoder.encode(branch, StandardCharsets.UTF_8);
        JsonNode treeRoot = githubGetJson(
                GITHUB_API + "/repos/" + repo.owner() + "/" + repo.name()
                        + "/git/trees/" + encodedBranch + "?recursive=1",
                token);
        JsonNode tree = treeRoot.path("tree");
        if (!tree.isArray()) {
            throw ApiException.badRequest("GITHUB_TREE_UNAVAILABLE", "Could not read repository file tree");
        }

        List<String> existingPaths = fileRepository.findAllByRoomId(room.getId())
                .stream()
                .map(FileEntry::getPath)
                .toList();
        Set<String> existingSet = new HashSet<>(existingPaths);

        List<Map<String, Object>> importedFiles = new ArrayList<>();
        int skipped = 0;

        for (JsonNode entry : tree) {
            if (importedFiles.size() >= MAX_IMPORT_FILES) {
                skipped++;
                continue;
            }
            if (!"blob".equals(entry.path("type").asText())) continue;

            String remotePath = entry.path("path").asText("");
            long size = entry.path("size").asLong(0);
            if (size <= 0 || size > MAX_FILE_BYTES) {
                skipped++;
                continue;
            }
            if (!prefix.isEmpty() && !remotePath.startsWith(prefix + "/") && !remotePath.equals(prefix)) {
                continue;
            }
            if (!isSafeImportPath(remotePath)) {
                skipped++;
                continue;
            }

            String targetPath = prefix.isEmpty()
                    ? remotePath
                    : (remotePath.startsWith(prefix + "/") ? remotePath.substring(prefix.length() + 1) : remotePath);
            if (targetPath.isBlank() || existingSet.contains(targetPath)) {
                skipped++;
                continue;
            }

            String blobSha = entry.path("sha").asText("");
            if (blobSha.isBlank()) {
                skipped++;
                continue;
            }

            String content = fetchRawBlob(repo.owner(), repo.name(), blobSha, token);
            if (content == null || content.contains("\u0000")) {
                skipped++;
                continue;
            }

            FileEntry file = FileEntry.create(room.getId(), targetPath, detectLanguage(targetPath));
            file.setContent(content);
            FileEntry saved = fileRepository.save(file);
            existingSet.add(targetPath);
            importedFiles.add(FileService.fileDto(saved));
        }

        if (!importedFiles.isEmpty()) {
            messagingTemplate.convertAndSend(
                    "/topic/room." + room.getId() + ".workspace",
                    Map.of("event", "file.changed", "roomId", room.getId().toString())
            );
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("repository", repo.owner() + "/" + repo.name());
        result.put("branch", branch);
        result.put("importedCount", importedFiles.size());
        result.put("skippedCount", skipped);
        result.put("files", importedFiles);
        return result;
    }

    public Map<String, Object> pushWorkspace(
            String roomCode,
            UUID userId,
            String repoUrl,
            String requestedBranch,
            String commitMessage,
            String token) {
        Room room = findRoom(roomCode);
        roomAccessService.requireEditor(room.getId(), userId);

        if (token == null || token.isBlank()) {
            throw ApiException.badRequest("GITHUB_TOKEN_REQUIRED", "A GitHub personal access token is required to push files");
        }

        RepoRef repo = parseRepoRef(repoUrl);
        String branch = sanitizeBranch(requestedBranch);
        if (branch == null) branch = "main";
        String message = (commitMessage == null || commitMessage.isBlank())
                ? "Sync workspace from CollabCode"
                : commitMessage.trim().substring(0, Math.min(commitMessage.trim().length(), 140));

        List<FileEntry> files = fileRepository.findAllByRoomId(room.getId())
                .stream()
                .filter(f -> f.getPath() != null && !f.getPath().endsWith(".gitkeep"))
                .sorted(Comparator.comparing(FileEntry::getPath))
                .limit(MAX_PUSH_FILES)
                .toList();

        if (files.isEmpty()) {
            throw ApiException.badRequest("NO_FILES_TO_PUSH", "Workspace has no files to push");
        }

        List<String> pushed = new ArrayList<>();
        List<String> failed = new ArrayList<>();

        for (FileEntry file : files) {
            try {
                String path = encodePathSegments(file.getPath());
                String contentsUrl = GITHUB_API + "/repos/" + repo.owner() + "/" + repo.name()
                        + "/contents/" + path;

                String existingSha = fetchExistingFileSha(contentsUrl + "?ref=" + URLEncoder.encode(branch, StandardCharsets.UTF_8), token);
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("message", message + " (" + file.getPath() + ")");
                payload.put("branch", branch);
                String rawContent = file.getContent() == null ? "" : file.getContent();
                payload.put("content", Base64.getEncoder().encodeToString(rawContent.getBytes(StandardCharsets.UTF_8)));
                if (existingSha != null) {
                    payload.put("sha", existingSha);
                }

                HttpRequest req = baseRequest(contentsUrl, token)
                        .header("Content-Type", "application/json")
                        .PUT(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    pushed.add(file.getPath());
                } else {
                    failed.add(file.getPath());
                }
            } catch (Exception ex) {
                failed.add(file.getPath());
            }
        }

        if (pushed.isEmpty() && !failed.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "GITHUB_PUSH_FAILED",
                    "Failed to push files to GitHub. Verify repo access, branch name, and PAT permissions (Contents: Read & Write)."
            );
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("repository", repo.owner() + "/" + repo.name());
        result.put("branch", branch);
        result.put("pushedCount", pushed.size());
        result.put("failedCount", failed.size());
        result.put("pushed", pushed);
        result.put("failed", failed);
        return result;
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    static RepoRef parseRepoRef(String repoUrl) {
        if (repoUrl == null || repoUrl.isBlank()) {
            throw ApiException.badRequest("INVALID_REPO_URL", "Repository URL or owner/repo is required");
        }
        Matcher m = REPO_URL_PATTERN.matcher(repoUrl.trim());
        if (!m.matches()) {
            throw ApiException.badRequest("INVALID_REPO_URL", "Use https://github.com/owner/repo or owner/repo format");
        }
        String owner = m.group(1);
        String name = m.group(2);
        if ("..".equals(owner) || "..".equals(name) || ".".equals(owner) || ".".equals(name)) {
            throw ApiException.badRequest("INVALID_REPO_URL", "Invalid GitHub owner or repository name");
        }
        return new RepoRef(owner, name);
    }

    static boolean isSafeImportPath(String path) {
        if (path == null || path.isBlank() || path.startsWith("/") || path.contains("..")) return false;
        String[] segments = path.split("/");
        for (int i = 0; i < segments.length - 1; i++) {
            if (IGNORED_DIRS.contains(segments[i].toLowerCase(Locale.ROOT))) return false;
        }
        String fileName = segments[segments.length - 1].toLowerCase(Locale.ROOT);
        if (ALLOWED_EXACT_NAMES.contains(fileName)) return true;
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0 || dot == fileName.length() - 1) return false;
        String ext = fileName.substring(dot + 1);
        return ALLOWED_EXTENSIONS.contains(ext);
    }

    static String detectLanguage(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        int dot = lower.lastIndexOf('.');
        if (dot < 0) return "plaintext";
        return switch (lower.substring(dot + 1)) {
            case "c", "h" -> "c";
            case "cpp", "cc", "cxx", "hpp" -> "cpp";
            case "java" -> "java";
            case "py" -> "python";
            case "js", "jsx", "mjs", "cjs" -> "javascript";
            case "ts", "tsx" -> "typescript";
            case "go" -> "go";
            case "json" -> "json";
            case "html" -> "html";
            case "css", "scss" -> "css";
            case "md" -> "markdown";
            case "yml", "yaml" -> "yaml";
            case "sql" -> "sql";
            case "sh", "bash" -> "shell";
            default -> "plaintext";
        };
    }

    private String sanitizeBranch(String branch) {
        if (branch == null || branch.isBlank()) return null;
        String trimmed = branch.trim();
        if (!BRANCH_PATTERN.matcher(trimmed).matches() || trimmed.contains("..")) {
            throw ApiException.badRequest("INVALID_BRANCH", "Invalid branch name");
        }
        return trimmed;
    }

    private String normalizeSubpath(String subpath) {
        if (subpath == null || subpath.isBlank()) return "";
        String cleaned = subpath.trim().replace('\\', '/').replaceAll("^/+|/+$", "");
        if (cleaned.contains("..")) {
            throw ApiException.badRequest("INVALID_SUBPATH", "Subpath cannot contain '..'");
        }
        return cleaned;
    }

    private String encodePathSegments(String path) {
        String[] parts = path.split("/");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append('/');
            sb.append(URLEncoder.encode(parts[i], StandardCharsets.UTF_8).replace("+", "%20"));
        }
        return sb.toString();
    }

    private HttpRequest.Builder baseRequest(String url, String token) {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(12))
                .header("User-Agent", "CollabCode-GitHub-Sync")
                .header("X-GitHub-Api-Version", "2022-11-28");
        if (token != null && !token.isBlank()) {
            builder.header("Authorization", "Bearer " + token.trim());
        }
        return builder;
    }

    private JsonNode githubGetJson(String url, String token) {
        try {
            HttpRequest req = baseRequest(url, token)
                    .header("Accept", "application/vnd.github+json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 404) {
                throw ApiException.notFound("GITHUB_NOT_FOUND", "GitHub repository or branch not found (check privacy/token)");
            }
            if (resp.statusCode() == 401 || resp.statusCode() == 403) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "GITHUB_AUTH_OR_LIMIT",
                        "GitHub rejected the request (rate limit or token permission)");
            }
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "GITHUB_API_ERROR",
                        "GitHub API returned HTTP " + resp.statusCode());
            }
            return objectMapper.readTree(resp.body());
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "GITHUB_UNREACHABLE", "Failed to reach GitHub API");
        }
    }

    private String fetchRawBlob(String owner, String repo, String sha, String token) {
        try {
            HttpRequest req = baseRequest(GITHUB_API + "/repos/" + owner + "/" + repo + "/git/blobs/" + sha, token)
                    .header("Accept", "application/vnd.github.raw+json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body().length() <= MAX_FILE_BYTES) {
                return resp.body();
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    private String fetchExistingFileSha(String url, String token) {
        try {
            HttpRequest req = baseRequest(url, token)
                    .header("Accept", "application/vnd.github+json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200) {
                JsonNode node = objectMapper.readTree(resp.body());
                String sha = node.path("sha").asText("");
                return sha.isBlank() ? null : sha;
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    private Room findRoom(String roomCode) {
        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> ApiException.notFound("ROOM_NOT_FOUND", "Room not found"));
    }

    public record RepoRef(String owner, String name) {}
}
