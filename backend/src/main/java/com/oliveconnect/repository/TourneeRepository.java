package com.oliveconnect.repository;

import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.enums.StatutTournee;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

/** Reproduit les requetes M6 Sof #2 : par chef d'equipe, date et statut. */
@Repository
public interface TourneeRepository extends MongoRepository<Tournee, ObjectId> {

    List<Tournee> findByChefEquipeId(ObjectId chefEquipeId);

    List<Tournee> findByStatut(StatutTournee statut);

    List<Tournee> findByDateDebutBetween(Instant debut, Instant fin);

    // Toutes les tournees qui intersectent la periode, meme commencees avant celle-ci.
    @Query(value = "{'dateDebut': {$lt: ?1}, 'dateFin': {$gt: ?0}}", sort = "{'dateDebut': 1}")
    List<Tournee> findByDate(Instant debut, Instant fin);

    @Query("{'etapes.vergerId': ?0}")
    List<Tournee> findByVergerId(ObjectId vergerId);
}
