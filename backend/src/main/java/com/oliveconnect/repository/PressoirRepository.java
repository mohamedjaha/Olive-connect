package com.oliveconnect.repository;

import com.oliveconnect.model.Pressoir;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import java.util.List;

public interface PressoirRepository extends MongoRepository<Pressoir, ObjectId> {
    @Query("{ 'responsablesIds': ?0 }")
    List<Pressoir> findByResponsablesIdsContaining(ObjectId responsableId);
}
