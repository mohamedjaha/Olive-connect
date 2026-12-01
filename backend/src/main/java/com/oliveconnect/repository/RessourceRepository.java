package com.oliveconnect.repository;

import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/** Reproduit les requetes M6 Sof #1 : recherche par categorie et par etat. */
@Repository
public interface RessourceRepository extends MongoRepository<Ressource, ObjectId> {

    List<Ressource> findByCategorie(CategorieRessource categorie);

    List<Ressource> findByEtat(EtatRessource etat);

    List<Ressource> findByCategorieAndEtat(CategorieRessource categorie, EtatRessource etat);
}
