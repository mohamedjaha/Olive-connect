package com.oliveconnect.service;

import com.oliveconnect.dto.ImportResult;
import org.springframework.stereotype.Service;
import java.util.Optional;

/** Point d'entree commun pour planification et futur declenchement manuel admin. */
@Service
public class ImportOrchestrationService {
    private final ImportService lecture;
    private final ImportValidationService validation;
    private final ImportPersistenceService persistance;
    private volatile ImportResult dernier;

    public ImportOrchestrationService(ImportService lecture, ImportValidationService validation,
                                      ImportPersistenceService persistance) {
        this.lecture = lecture;
        this.validation = validation;
        this.persistance = persistance;
    }
    // Serialise les imports dans une instance du backend.
    public synchronized ImportResult importer() {
        dernier = persistance.persister(validation.valider(lecture.lireSources()));
        return dernier;
    }
    public Optional<ImportResult> dernierResultat() { return Optional.ofNullable(dernier); }
}
