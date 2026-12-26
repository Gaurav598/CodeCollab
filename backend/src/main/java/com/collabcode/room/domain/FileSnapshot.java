package com.collabcode.room.domain;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.Instant;
import java.util.UUID;

@Document(collection = "file_snapshots")
@CompoundIndex(name = "file_created_desc_idx", def = "{'file_id': 1, 'created_at': -1}")
public class FileSnapshot {

    @Id
    private UUID id;

    @Field("room_id")
    private UUID roomId;

    @Field("file_id")
    private UUID fileId;

    private String path;
    private String language;
    private String content;
    private String label;

    @Field("author_id")
    private UUID authorId;

    @Field("author_name")
    private String authorName;

    @Field("created_at")
    private Instant createdAt;

    public FileSnapshot() {}

    public static FileSnapshot create(
            UUID roomId,
            UUID fileId,
            String path,
            String language,
            String content,
            String label,
            UUID authorId,
            String authorName) {
        FileSnapshot s = new FileSnapshot();
        s.id = UUID.randomUUID();
        s.roomId = roomId;
        s.fileId = fileId;
        s.path = path;
        s.language = language;
        s.content = content == null ? "" : content;
        s.label = label == null || label.isBlank() ? "Checkpoint" : label.trim();
        s.authorId = authorId;
        s.authorName = authorName == null || authorName.isBlank() ? "Auto-save" : authorName;
        s.createdAt = Instant.now();
        return s;
    }

    public UUID getId() { return id; }
    public UUID getRoomId() { return roomId; }
    public UUID getFileId() { return fileId; }
    public String getPath() { return path; }
    public String getLanguage() { return language; }
    public String getContent() { return content; }
    public String getLabel() { return label; }
    public UUID getAuthorId() { return authorId; }
    public String getAuthorName() { return authorName; }
    public Instant getCreatedAt() { return createdAt; }
}
