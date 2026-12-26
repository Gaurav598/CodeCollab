package com.collabcode.room.service;

import com.collabcode.common.exception.ApiException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GitHubSyncServiceTest {

    @Test
    void parsesValidGitHubUrlsAndRejectsSsrfInputs() {
        GitHubSyncService.RepoRef r1 = GitHubSyncService.parseRepoRef("https://github.com/Gaurav598/CodeCollab");
        assertEquals("Gaurav598", r1.owner());
        assertEquals("CodeCollab", r1.name());

        GitHubSyncService.RepoRef r2 = GitHubSyncService.parseRepoRef("octocat/hello-world.git");
        assertEquals("octocat", r2.owner());
        assertEquals("hello-world", r2.name());

        assertThrows(ApiException.class, () -> GitHubSyncService.parseRepoRef("http://169.254.169.254/latest/meta-data"));
        assertThrows(ApiException.class, () -> GitHubSyncService.parseRepoRef("../etc/passwd"));
        assertThrows(ApiException.class, () -> GitHubSyncService.parseRepoRef(""));
    }

    @Test
    void filtersSafeImportPathsAndDetectsLanguages() {
        assertTrue(GitHubSyncService.isSafeImportPath("src/main.cpp"));
        assertTrue(GitHubSyncService.isSafeImportPath("Dockerfile"));
        assertFalse(GitHubSyncService.isSafeImportPath("node_modules/pkg/index.js"));
        assertFalse(GitHubSyncService.isSafeImportPath(".git/config"));
        assertFalse(GitHubSyncService.isSafeImportPath("assets/logo.png"));
        assertFalse(GitHubSyncService.isSafeImportPath("../secret.env"));

        assertEquals("cpp", GitHubSyncService.detectLanguage("src/solution.cpp"));
        assertEquals("typescript", GitHubSyncService.detectLanguage("app/page.tsx"));
        assertEquals("go", GitHubSyncService.detectLanguage("cmd/server.go"));
        assertEquals("c", GitHubSyncService.detectLanguage("lib/unbuf.c"));
    }
}
