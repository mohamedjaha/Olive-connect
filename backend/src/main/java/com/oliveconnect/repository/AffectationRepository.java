package com.oliveconnect.repository;

import com.oliveconnect.model.Affectation;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import java.time.Instant;
import java.util.List;

public interface AffectationRepository extends MongoRepository<Affectation, ObjectId> {
    List<Affectation> findByTourneeId(ObjectId tourneeId);
    List<Affectation> findByRessourceId(ObjectId ressourceId);

    // Intervalles semi-ouverts [debut, fin) ; seules les reservations actives bloquent.
    @Query("{'ressourceId': ?0, 'debut': {$lt: ?2}, 'fin': {$gt: ?1}, 'statut': {$in: ['RESERVEE', 'EN_COURS']}}")
    List<Affectation> findChevauchements(ObjectId ressourceId, Instant debut, Instant fin);

    @Query(value = "{'ressourceId': ?0, 'debut': {$lt: ?2}, 'fin': {$gt: ?1}, 'statut': {$in: ['RESERVEE', 'EN_COURS']}}", exists = true)
    boolean existeChevauchement(ObjectId ressourceId, Instant debut, Instant fin);

    // Pour modifier une affectation sans la compter comme son propre conflit.
    @Query(value = "{'ressourceId': ?0, 'debut': {$lt: ?2}, 'fin': {$gt: ?1}, 'statut': {$in: ['RESERVEE', 'EN_COURS']}, '_id': {$ne: ?3}}", exists = true)
    boolean existeChevauchementHorsAffectation(ObjectId ressourceId, Instant debut, Instant fin, ObjectId affectationId);
}
