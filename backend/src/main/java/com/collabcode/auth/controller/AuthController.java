package com.collabcode.auth.controller;

import com.collabcode.auth.dto.ChangePasswordRequest;
import com.collabcode.auth.dto.DeleteAccountRequest;
import com.collabcode.auth.dto.LoginRequest;
import com.collabcode.auth.dto.PasswordResetConfirmRequest;
import com.collabcode.auth.dto.PasswordResetRequest;
import com.collabcode.auth.dto.RegisterRequest;
import com.collabcode.auth.dto.UpdateProfileRequest;
import com.collabcode.auth.security.CollabUserDetails;
import com.collabcode.auth.service.AuthService;
import com.collabcode.auth.service.WsTicketService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final WsTicketService wsTicketService;

    public AuthController(AuthService authService, WsTicketService wsTicketService) {
        this.authService = authService;
        this.wsTicketService = wsTicketService;
    }

    /** POST /auth/register */
    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletResponse response) {
        Map<String, Object> body = authService.register(
                request.username(), request.email(), request.password(), response);
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    /** POST /auth/login */
    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse response) {
        Map<String, Object> body = authService.login(
                request.identifier(), request.password(), response);
        return ResponseEntity.ok(body);
    }

    /** POST /auth/refresh */
    @PostMapping("/refresh")
    public ResponseEntity<Map<String, Object>> refresh(
            HttpServletRequest request,
            HttpServletResponse response) {
        String accessToken = authService.refresh(request, response);
        return ResponseEntity.ok(Map.of("accessToken", accessToken));
    }

    /** POST /auth/logout */
    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(
            HttpServletRequest request,
            HttpServletResponse response) {
        authService.logout(request, response);
        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    /** POST /auth/password-reset-request */
    @PostMapping("/password-reset-request")
    public ResponseEntity<Map<String, Object>> requestPasswordReset(
            @Valid @RequestBody PasswordResetRequest request) {
        authService.requestPasswordReset(request.email());
        return ResponseEntity.ok(Map.of("message", "If an account with that email exists, a reset link has been sent."));
    }

    /** POST /auth/password-reset */
    @PostMapping("/password-reset")
    public ResponseEntity<Map<String, Object>> resetPassword(
            @Valid @RequestBody PasswordResetConfirmRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
        return ResponseEntity.ok(Map.of("message", "Password successfully reset."));
    }

    /** POST /auth/change-password */
    @PostMapping("/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal CollabUserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        authService.changePassword(userDetails.getId(), request.currentPassword(), request.newPassword());
        return ResponseEntity.ok(Map.of("message", "Password successfully updated."));
    }

    /** PATCH /auth/profile — update current user's display username */
    @PatchMapping("/profile")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            @AuthenticationPrincipal CollabUserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(authService.updateProfile(userDetails.getId(), request.username()));
    }

    /** DELETE /auth/account — permanently delete the authenticated account and its data */
    @DeleteMapping("/account")
    public ResponseEntity<Map<String, Object>> deleteAccount(
            @RequestBody(required = false) DeleteAccountRequest request,
            @AuthenticationPrincipal CollabUserDetails userDetails,
            HttpServletResponse response) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String currentPassword = request != null ? request.currentPassword() : null;
        String confirmation = request != null ? request.confirmation() : null;
        authService.deleteAccount(userDetails.getId(), currentPassword, confirmation, response);
        return ResponseEntity.ok(Map.of("message", "Account deleted successfully."));
    }

    /** GET /auth/me */
    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(
            HttpServletRequest request,
            HttpServletResponse response) {
        return ResponseEntity.ok(authService.me(request, response));
    }

    /** POST /auth/ws-ticket — issues a 30s single-use WebSocket upgrade ticket for /sync */
    @PostMapping("/ws-ticket")
    public ResponseEntity<Map<String, Object>> issueWsTicket(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal CollabUserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        UUID roomId;
        UUID fileId;
        try {
            roomId = UUID.fromString(String.valueOf(body.get("roomId")));
            fileId = UUID.fromString(String.valueOf(body.get("fileId")));
        } catch (RuntimeException ex) {
            throw com.collabcode.common.exception.ApiException.badRequest(
                    "INVALID_PAYLOAD", "Valid roomId and fileId UUIDs are required");
        }
        return ResponseEntity.ok(wsTicketService.issueTicket(userDetails.getId(), roomId, fileId));
    }
}
