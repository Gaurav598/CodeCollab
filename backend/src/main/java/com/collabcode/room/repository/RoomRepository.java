package com.collabcode.room.repository;

import com.collabcode.room.domain.Room;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface RoomRepository extends MongoRepository<Room, UUID> {
    Optional<Room> findByRoomCode(String roomCode);
    boolean existsByRoomCode(String roomCode);
    java.util.List<Room> findAllByOwnerId(UUID ownerId);
    java.util.List<Room> findByLastActiveAtBefore(java.time.Instant time);
}
