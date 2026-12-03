package com.oliveconnect.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;

/** Bilan de validation, sans persistance. Index de ligne a partir de 1. */
public record ImportValidationResult(Instant dateLecture, int documentsLus,
        List<DocumentValide> valides, List<Erreur> erreurs) {
    public ImportValidationResult {
        valides = List.copyOf(valides);
        erreurs = List.copyOf(erreurs);
    }
    public record DocumentValide(String fichier, String collection, int ligne, JsonNode document) {}
    public record Erreur(String fichier, String collection, int ligne, String message) {}
    public long documentsRejetes() { return erreurs.stream().filter(e -> e.ligne() > 0).count(); }
    public boolean reussi() { return erreurs.isEmpty(); }
}
