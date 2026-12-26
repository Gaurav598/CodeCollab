package com.collabcode.room.controller;

import com.collabcode.auth.security.CollabUserDetails;
import com.collabcode.room.dto.CreateFileRequest;
import com.collabcode.room.dto.PatchFileRequest;
import com.collabcode.room.service.FileService;
import com.collabcode.room.service.FileSnapshotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/files")
public class FileController {

    private final FileService fileService;
    private final FileSnapshotService fileSnapshotService;

    public FileController(FileService fileService, FileSnapshotService fileSnapshotService) {
        this.fileService = fileService;
        this.fileSnapshotService = fileSnapshotService;
    }

    /** POST /files */
    @PostMapping
    public ResponseEntity<Map<String, Object>> createFile(
            @Valid @RequestBody CreateFileRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(fileService.createFile(request.roomId(), request.path(), request.languageOrDefault(), userId(principal)));
    }

    /** GET /files/:fileId */
    @GetMapping("/{fileId}")
    public ResponseEntity<Map<String, Object>> getFile(
            @PathVariable UUID fileId,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(fileService.getFile(fileId, userId(principal)));
    }

    /** PATCH /files/:fileId */
    @PatchMapping("/{fileId}")
    public ResponseEntity<Map<String, Object>> patchFile(
            @PathVariable UUID fileId,
            @Valid @RequestBody PatchFileRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(fileService.patchFile(fileId, request.path(), request.language(), request.content(), userId(principal)));
    }

    /** DELETE /files/:fileId */
    @DeleteMapping("/{fileId}")
    public ResponseEntity<Map<String, Object>> deleteFile(
            @PathVariable UUID fileId,
            @AuthenticationPrincipal UserDetails principal) {
        fileService.deleteFile(fileId, userId(principal));
        return ResponseEntity.ok(Map.of("message", "File deleted"));
    }

    /** GET /files/:fileId/snapshots — list time-travel snapshots for a file */
    @GetMapping("/{fileId}/snapshots")
    public ResponseEntity<List<Map<String, Object>>> listSnapshots(
            @PathVariable UUID fileId,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(fileSnapshotService.listSnapshots(fileId, userId(principal)));
    }

    /** POST /files/:fileId/snapshots — create a named checkpoint snapshot */
    @PostMapping("/{fileId}/snapshots")
    public ResponseEntity<Map<String, Object>> createSnapshot(
            @PathVariable UUID fileId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserDetails principal) {
        CollabUserDetails user = (CollabUserDetails) principal;
        String label = body != null ? body.get("label") : null;
        String content = body != null ? body.get("content") : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(fileSnapshotService.createSnapshot(fileId, user.getId(), user.getUsername(), label, content));
    }

    /** GET /files/:fileId/snapshots/:snapshotId — load full snapshot content for diff/restore */
    @GetMapping("/{fileId}/snapshots/{snapshotId}")
    public ResponseEntity<Map<String, Object>> getSnapshot(
            @PathVariable UUID fileId,
            @PathVariable UUID snapshotId,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(fileSnapshotService.getSnapshot(fileId, snapshotId, userId(principal)));
    }

    private UUID userId(UserDetails principal) {
        return ((CollabUserDetails) principal).getId();
    }
}
