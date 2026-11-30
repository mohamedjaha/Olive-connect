package com.oliveconnect.repository;

import com.oliveconnect.model.Notification;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Acces a la collection notifications (M5 - Sof #1).
 * <p>
 * Interface minimale requise par NotificationListener (M5 Jahha #3) et
 * le controller de consultation : les recherches par destinataire et par
 * etat de lecture. La methode markAsRead (update atomique) et les tris
 * sont completes par Sof dans le cadre de NotificationRepository (M5).
 */
@Repository
public interface NotificationRepository extends MongoRepository<Notification, ObjectId> {

    List<Notification> findByDestinataireIdAndLuFalse(ObjectId destinataireId);

    List<Notification> findByDestinataireId(ObjectId destinataireId);
}