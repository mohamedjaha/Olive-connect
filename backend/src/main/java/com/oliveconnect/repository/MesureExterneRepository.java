package com.oliveconnect.repository;

import com.oliveconnect.model.MesureExterne;
import com.oliveconnect.model.enums.TypeMesure;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface MesureExterneRepository extends MongoRepository<MesureExterne, ObjectId> {
    Optional<MesureExterne> findFirstByVergerIdAndTypeOrderByDateMesureDescIdDesc(ObjectId vergerId, TypeMesure type);
}
