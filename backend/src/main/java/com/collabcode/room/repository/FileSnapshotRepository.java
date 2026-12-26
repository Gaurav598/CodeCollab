package com.collabcode.room.repository;

import com.collabcode.room.domain.FileSnapshot;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FileSnapshotRepository extends MongoRepository<FileSnapshot, UUID> {
    List<FileSnapshot> findTop30ByFileIdOrderByCreatedAtDesc(UUID fileId);
    Optional<FileSnapshot> findTop1ByFileIdOrderByCreatedAtDesc(UUID fileId);
    List<FileSnapshot> findAllByFileIdOrderByCreatedAtDesc(UUID fileId);
    void deleteAllByFileId(UUID fileId);
    void deleteAllByRoomId(UUID roomId);
}
