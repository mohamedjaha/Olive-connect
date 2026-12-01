package com.oliveconnect.repository;

import com.oliveconnect.model.Notification;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.data.mongodb.repository.Update;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NotificationRepository extends MongoRepository<Notification, ObjectId> {

    @Query(value = "{ 'destinataireId': ?0, 'lu': false }",
            sort = "{ 'dateCreation': -1, '_id': -1 }")
    List<Notification> findByDestinataireIdAndLuFalse(ObjectId destinataireId);

    @Query(value = "{ 'destinataireId': ?0 }",
            sort = "{ 'dateCreation': -1, '_id': -1 }")
    List<Notification> findByDestinataireId(ObjectId destinataireId);

    boolean existsByIdAndDestinataireId(ObjectId id, ObjectId destinataireId);

    // Modification atomique limitee au destinataire et aux notifications non lues.
    @Query("{ '_id': ?0, 'destinataireId': ?1, 'lu': false }")
    @Update("{ '$set': { 'lu': true } }")
    long markAsRead(ObjectId id, ObjectId destinataireId);
}
