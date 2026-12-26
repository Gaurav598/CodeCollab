package com.collabcode.room.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.room.domain.FileEntry;
import com.collabcode.room.domain.FileSnapshot;
import com.collabcode.room.repository.FileRepository;
import com.collabcode.room.repository.FileSnapshotRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class FileSnapshotService {

    private static final Logger log = LoggerFactory.getLogger(FileSnapshotService.class);
    private static final int MAX_SNAPSHOTS_PER_FILE = 30;
    private static final int MAX_SNAPSHOT_CHARS = 2 * 1024 * 1024;
    private static final Duration AUTO_SNAPSHOT_INTERVAL = Duration.ofMinutes(3);

    private final FileRepository fileRepository;
    private final FileSnapshotRepository snapshotRepository;
    private final RoomAccessService roomAccessService;

    public FileSnapshotService(
            FileRepository fileRepository,
            FileSnapshotRepository snapshotRepository,
            RoomAccessService roomAccessService) {
        this.fileRepository = fileRepository;
        this.snapshotRepository = snapshotRepository;
        this.roomAccessService = roomAccessService;
    }

    public List<Map<String, Object>> listSnapshots(UUID fileId, UUID userId) {
        FileEntry file = findFile(fileId);
        roomAccessService.requireMember(file.getRoomId(), userId);
        return snapshotRepository.findTop30ByFileIdOrderByCreatedAtDesc(fileId)
                .stream()
                .map(FileSnapshotService::summaryDto)
                .toList();
    }

    public Map<String, Object> getSnapshot(UUID fileId, UUID snapshotId, UUID userId) {
        FileEntry file = findFile(fileId);
        roomAccessService.requireMember(file.getRoomId(), userId);
        FileSnapshot snapshot = snapshotRepository.findById(snapshotId)
                .orElseThrow(() -> ApiException.notFound("SNAPSHOT_NOT_FOUND", "Snapshot not found"));
        if (!snapshot.getFileId().equals(fileId)) {
            throw ApiException.forbidden("SNAPSHOT_FILE_MISMATCH", "Snapshot does not belong to this file");
        }
        return detailDto(snapshot);
    }

    public Map<String, Object> createSnapshot(
            UUID fileId,
            UUID userId,
            String authorName,
            String label,
            String clientContent) {
        FileEntry file = findFile(fileId);
        roomAccessService.requireEditor(file.getRoomId(), userId);

        String content = clientContent != null ? clientContent : (file.getContent() != null ? file.getContent() : "");
        if (content.length() > MAX_SNAPSHOT_CHARS) {
            throw ApiException.badRequest("SNAPSHOT_TOO_LARGE", "Snapshot content exceeds 2 MiB limit");
        }
        String sanitizedLabel = label == null || label.isBlank()
                ? "Manual checkpoint"
                : label.trim().substring(0, Math.min(label.trim().length(), 80));

        FileSnapshot saved = snapshotRepository.save(FileSnapshot.create(
                file.getRoomId(),
                file.getId(),
                file.getPath(),
                file.getLanguage(),
                content,
                sanitizedLabel,
                userId,
                authorName
        ));
        pruneOldSnapshots(file.getId());
        return detailDto(saved);
    }

    /**
     * Best-effort periodic checkpoint during CRDT snapshot flushes so every file
     * naturally accumulates time-travel history without impacting write reliability.
     */
    public void captureAutoSnapshotIfDue(FileEntry file) {
        try {
            String content = file.getContent() == null ? "" : file.getContent();
            if (content.isBlank() || content.length() > MAX_SNAPSHOT_CHARS) return;

            var latestOpt = snapshotRepository.findTop1ByFileIdOrderByCreatedAtDesc(file.getId());
            if (latestOpt.isPresent()) {
                FileSnapshot latest = latestOpt.get();
                if (content.equals(latest.getContent())) return;
                if (Duration.between(latest.getCreatedAt(), Instant.now()).compareTo(AUTO_SNAPSHOT_INTERVAL) < 0) {
                    return;
                }
            }

            snapshotRepository.save(FileSnapshot.create(
                    file.getRoomId(),
                    file.getId(),
                    file.getPath(),
                    file.getLanguage(),
                    content,
                    "Auto snapshot",
                    null,
                    "Auto-save"
            ));
            pruneOldSnapshots(file.getId());
        } catch (Exception ex) {
            log.debug("Skipping auto snapshot for file {}: {}", file.getId(), ex.getMessage());
        }
    }

    public void deleteAllForFile(UUID fileId) {
        snapshotRepository.deleteAllByFileId(fileId);
    }

    private void pruneOldSnapshots(UUID fileId) {
        List<FileSnapshot> all = snapshotRepository.findAllByFileIdOrderByCreatedAtDesc(fileId);
        if (all.size() > MAX_SNAPSHOTS_PER_FILE) {
            snapshotRepository.deleteAll(all.subList(MAX_SNAPSHOTS_PER_FILE, all.size()));
        }
    }

    private FileEntry findFile(UUID fileId) {
        return fileRepository.findById(fileId)
                .orElseThrow(() -> ApiException.notFound("FILE_NOT_FOUND", "File not found"));
    }

    private static Map<String, Object> summaryDto(FileSnapshot s) {
        String content = s.getContent() == null ? "" : s.getContent();
        int lineCount = content.isEmpty() ? 0 : content.split("\r\n|\r|\n", -1).length;
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", s.getId().toString());
        dto.put("fileId", s.getFileId().toString());
        dto.put("path", s.getPath());
        dto.put("language", s.getLanguage());
        dto.put("label", s.getLabel());
        dto.put("authorName", s.getAuthorName());
        dto.put("lineCount", lineCount);
        dto.put("charCount", content.length());
        dto.put("createdAt", s.getCreatedAt().toString());
        return dto;
    }

    private static Map<String, Object> detailDto(FileSnapshot s) {
        Map<String, Object> dto = summaryDto(s);
        dto.put("content", s.getContent() == null ? "" : s.getContent());
        return dto;
    }
}
