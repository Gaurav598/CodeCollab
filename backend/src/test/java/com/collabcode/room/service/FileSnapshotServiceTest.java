package com.collabcode.room.service;

import com.collabcode.common.exception.ApiException;
import com.collabcode.room.domain.FileEntry;
import com.collabcode.room.domain.FileSnapshot;
import com.collabcode.room.repository.FileRepository;
import com.collabcode.room.repository.FileSnapshotRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class FileSnapshotServiceTest {

    private FileRepository fileRepository;
    private FileSnapshotRepository snapshotRepository;
    private RoomAccessService roomAccessService;
    private FileSnapshotService service;

    @BeforeEach
    void setUp() {
        fileRepository = mock(FileRepository.class);
        snapshotRepository = mock(FileSnapshotRepository.class);
        roomAccessService = mock(RoomAccessService.class);
        service = new FileSnapshotService(fileRepository, snapshotRepository, roomAccessService);
    }

    @Test
    void createsSnapshotAndEnforcesEditorAccess() {
        UUID roomId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        FileEntry file = FileEntry.create(roomId, "src/main.cpp", "cpp");
        file.setContent("int main() { return 0; }");

        when(fileRepository.findById(file.getId())).thenReturn(Optional.of(file));
        when(snapshotRepository.save(any(FileSnapshot.class))).thenAnswer(inv -> inv.getArgument(0));
        when(snapshotRepository.findAllByFileIdOrderByCreatedAtDesc(file.getId())).thenReturn(List.of());

        Map<String, Object> result = service.createSnapshot(
                file.getId(), userId, "alice", "Before refactor", "int main() { return 42; }");

        verify(roomAccessService).requireEditor(roomId, userId);
        assertEquals("Before refactor", result.get("label"));
        assertEquals("alice", result.get("authorName"));
        assertEquals("int main() { return 42; }", result.get("content"));
    }

    @Test
    void rejectsCrossFileSnapshotAccess() {
        UUID roomId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        FileEntry fileA = FileEntry.create(roomId, "a.py", "python");
        FileEntry fileB = FileEntry.create(roomId, "b.py", "python");
        FileSnapshot snapOfB = FileSnapshot.create(
                roomId, fileB.getId(), "b.py", "python", "print(1)", "snap", userId, "alice");

        when(fileRepository.findById(fileA.getId())).thenReturn(Optional.of(fileA));
        when(snapshotRepository.findById(snapOfB.getId())).thenReturn(Optional.of(snapOfB));

        ApiException ex = assertThrows(ApiException.class,
                () -> service.getSnapshot(fileA.getId(), snapOfB.getId(), userId));
        assertEquals("SNAPSHOT_FILE_MISMATCH", ex.getCode());
    }
}
