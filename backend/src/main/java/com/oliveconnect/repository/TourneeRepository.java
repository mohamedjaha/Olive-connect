package com.oliveconnect.repository;

import com.oliveconnect.model.Tournee;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import java.time.Instant;
import java.util.List;

public interface TourneeRepository extends MongoRepository<Tournee, ObjectId> {
    List<Tournee> findByChefEquipeId(ObjectId chefEquipeId);

    // Toutes les tournees qui intersectent la periode, meme commencees avant celle-ci.
    @Query(value = "{'dateDebut': {$lt: ?1}, 'dateFin': {$gt: ?0}}", sort = "{'dateDebut': 1}")
    List<Tournee> findByDate(Instant debut, Instant fin);

    @Query("{'etapes.vergerId': ?0}")
    List<Tournee> findByVergerId(ObjectId vergerId);
}
