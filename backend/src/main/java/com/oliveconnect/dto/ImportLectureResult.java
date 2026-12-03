package com.oliveconnect.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Bilan de lecture structurelle, sans ecriture MongoDB. */
public record ImportLectureResult(Instant dateLecture, List<FichierLu> fichiers) {
    public ImportLectureResult {
        fichiers = List.copyOf(fichiers);
    }

    public int totalDocuments() {
        return fichiers.stream().mapToInt(FichierLu::nombreDocuments).sum();
    }

    public boolean reussi() {
        return fichiers.stream().allMatch(FichierLu::reussi);
    }

    public record FichierLu(String nom, Map<String, List<JsonNode>> collections, String erreur) {
        public FichierLu {
            collections = Map.copyOf(collections);
        }
        public boolean reussi() { return erreur == null; }
        public int nombreDocuments() {
            return collections.values().stream().mapToInt(List::size).sum();
        }
    }
}
