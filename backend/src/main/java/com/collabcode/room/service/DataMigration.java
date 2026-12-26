package com.collabcode.room.service;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Legacy one-time migration from project_id to room_id on files.
 * Disabled by default so startup does not scan the files collection on every boot.
 * Enable explicitly via collabcode.migration.enabled=true when needed.
 */
@Component
@ConditionalOnProperty(name = "collabcode.migration.enabled", havingValue = "true")
public class DataMigration implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(DataMigration.class);
    private final MongoTemplate mongoTemplate;

    public DataMigration(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public void run(String... args) {
        logger.info("Running legacy file room_id migration");
        Query missingRoomQuery = new Query(new Criteria().orOperator(
                Criteria.where("room_id").exists(false),
                Criteria.where("room_id").is(null)));
        missingRoomQuery.fields().exclude("yjs_state").exclude("content");

        List<Document> files = mongoTemplate.find(missingRoomQuery, Document.class, "files");
        for (Document file : files) {
            Object fileId = file.get("_id");
            Object projectId = file.get("project_id");
            if (projectId != null) {
                Document project = mongoTemplate.findById(projectId, Document.class, "projects");
                if (project != null && project.get("room_id") != null) {
                    Object roomId = project.get("room_id");
                    mongoTemplate.updateFirst(
                            Query.query(Criteria.where("_id").is(fileId)),
                            new Update().set("room_id", roomId),
                            "files");
                    logger.info("Migrated file {} to room {}", fileId, roomId);
                    continue;
                }
            }
            logger.warn("Removing orphaned file {} without valid room_id/project_id", fileId);
            mongoTemplate.remove(Query.query(Criteria.where("_id").is(fileId)), "files");
        }
        logger.info("Legacy file migration complete ({} inspected)", files.size());
    }
}
