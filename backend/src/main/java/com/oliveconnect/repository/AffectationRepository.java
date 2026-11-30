package com.oliveconnect.repository;

import com.oliveconnect.model.Affectation;
import com.oliveconnect.model.enums.StatutAffectation;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

/**
 * Collection affectations (M6 Sof #1). L'index compose
 * {@code idx_affectations_ressource_creneau} sert la recherche par ressource
 * et la detection de chevauchement de creneaux.
 */
@Repository
public interface AffectationRepository extends MongoRepository<Affectation, ObjectId> {

    List<Affectation> findByRessourceId(ObjectId ressourceId);

    List<Affectation> findByRessourceIdAndStatutIn(
            ObjectId ressourceId, Collection<StatutAffectation> statuts);

    List<Affectation> findByTourneeId(ObjectId tourneeId);
}
