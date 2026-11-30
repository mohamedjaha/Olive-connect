package com.oliveconnect.repository;

import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface RessourceRepository extends MongoRepository<Ressource, ObjectId> {
    List<Ressource> findByCategorie(CategorieRessource categorie);
}
