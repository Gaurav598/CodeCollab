package com.collabcode.room.controller;

import com.collabcode.room.dto.CreateRoomRequest;
import com.collabcode.room.dto.PatchMemberRequest;
import com.collabcode.room.service.GitHubSyncService;
import com.collabcode.room.service.RoomService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/rooms")
public class RoomController {

    private final RoomService roomService;
    private final GitHubSyncService gitHubSyncService;

    public RoomController(RoomService roomService, GitHubSyncService gitHubSyncService) {
        this.roomService = roomService;
        this.gitHubSyncService = gitHubSyncService;
    }

    /** POST /rooms — body is optional, room code is the identifier */
    @PostMapping
    public ResponseEntity<Map<String, Object>> createRoom(
            @RequestBody(required = false) CreateRoomRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        String name = (request != null && request.name() != null) ? request.name() : "";
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(roomService.createRoom(userId(principal), name));
    }

    /** GET /rooms */
    @GetMapping
    public ResponseEntity<java.util.List<Map<String, Object>>> getUserRooms(
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.getUserRooms(userId(principal)));
    }

    /** GET /rooms/:roomCode */
    @GetMapping("/{roomCode}")
    public ResponseEntity<Map<String, Object>> getRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.getRoom(roomCode, userId(principal)));
    }

    /** GET /rooms/:roomCode/members */
    @GetMapping("/{roomCode}/members")
    public ResponseEntity<java.util.List<Map<String, Object>>> getRoomMembers(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.getRoomMembers(roomCode, userId(principal)));
    }

    /** POST /rooms/:roomCode/join */
    @PostMapping("/{roomCode}/join")
    public ResponseEntity<Map<String, Object>> joinRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.joinRoom(roomCode, userId(principal)));
    }

    /** POST /rooms/:roomCode/leave */
    @PostMapping("/{roomCode}/leave")
    public ResponseEntity<Map<String, Object>> leaveRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        roomService.leaveRoom(roomCode, userId(principal));
        return ResponseEntity.ok(Map.of("message", "Left room"));
    }

    /** PATCH /rooms/:roomCode/members/:userId */
    @PatchMapping("/{roomCode}/members/{targetUserId}")
    public ResponseEntity<Map<String, Object>> patchMember(
            @PathVariable String roomCode,
            @PathVariable UUID targetUserId,
            @Valid @RequestBody PatchMemberRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.patchMember(roomCode, targetUserId, request.role(), userId(principal)));
    }

    /** DELETE /rooms/:roomCode/members/:userId */
    @DeleteMapping("/{roomCode}/members/{targetUserId}")
    public ResponseEntity<Map<String, Object>> removeMember(
            @PathVariable String roomCode,
            @PathVariable UUID targetUserId,
            @AuthenticationPrincipal UserDetails principal) {
        roomService.removeMember(roomCode, targetUserId, userId(principal));
        return ResponseEntity.ok(Map.of("message", "Member removed"));
    }

    /** DELETE /rooms/:roomCode */
    @DeleteMapping("/{roomCode}")
    public ResponseEntity<Map<String, Object>> deleteRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        roomService.deleteRoom(roomCode, userId(principal));
        return ResponseEntity.ok(Map.of("message", "Room deleted"));
    }

    /** GET /rooms/:roomCode/files */
    @GetMapping("/{roomCode}/files")
    public ResponseEntity<java.util.List<Map<String, Object>>> getRoomFiles(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.getRoomFiles(roomCode, userId(principal)));
    }

    /** PATCH /rooms/:roomCode/members/:targetUserId/approve */
    @PatchMapping("/{roomCode}/members/{targetUserId}/approve")
    public ResponseEntity<Map<String, Object>> approveMember(
            @PathVariable String roomCode,
            @PathVariable UUID targetUserId,
            @Valid @RequestBody PatchMemberRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(roomService.approveMember(roomCode, targetUserId, request.role(), userId(principal)));
    }

    /** POST /rooms/:roomCode/github/import — import files from a GitHub repo into the room */
    @PostMapping("/{roomCode}/github/import")
    public ResponseEntity<Map<String, Object>> importGitHubRepo(
            @PathVariable String roomCode,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(gitHubSyncService.importRepository(
                roomCode,
                userId(principal),
                body.get("repoUrl"),
                body.get("branch"),
                body.get("subpath"),
                body.get("token")));
    }

    /** POST /rooms/:roomCode/github/push — push room files to a GitHub repository */
    @PostMapping("/{roomCode}/github/push")
    public ResponseEntity<Map<String, Object>> pushGitHubRepo(
            @PathVariable String roomCode,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(gitHubSyncService.pushWorkspace(
                roomCode,
                userId(principal),
                body.get("repoUrl"),
                body.get("branch"),
                body.get("commitMessage"),
                body.get("token")));
    }

    private UUID userId(UserDetails principal) {
        return ((com.collabcode.auth.security.CollabUserDetails) principal).getId();
    }
}
