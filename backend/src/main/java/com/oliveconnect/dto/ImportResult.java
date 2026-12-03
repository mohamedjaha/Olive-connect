package com.oliveconnect.dto;

import java.time.Instant;
import java.util.List;
import com.oliveconnect.dto.ImportValidationResult.Erreur;

/** Bilan sans donnees brutes, utilisable par une future API admin. */
public record ImportResult(Instant debut, Instant fin, int lus, int valides,
        int inseres, int ignores, int rejetes, List<Erreur> erreurs) {
    public ImportResult { erreurs = List.copyOf(erreurs); }
    public String statut() { return erreurs.isEmpty() ? "OK" : "ERREURS"; }
}
