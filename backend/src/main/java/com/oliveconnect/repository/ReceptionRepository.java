package com.oliveconnect.repository;

import com.oliveconnect.model.Reception;
import com.oliveconnect.model.enums.StatutReception;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface ReceptionRepository extends MongoRepository<Reception, ObjectId> {
    List<Reception> findByPressoirId(ObjectId pressoirId);
    List<Reception> findByPressoirIdAndStatut(ObjectId pressoirId, StatutReception statut);
    boolean existsByPressoirId(ObjectId pressoirId);
    boolean existsByTourneeIdAndStatutNot(ObjectId tourneeId, StatutReception statut);
    List<Reception> findByTourneeIdInAndStatutNot(List<ObjectId> tournees, StatutReception statut);
}
