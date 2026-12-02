package com.oliveconnect.dto;

import java.time.Instant;

/** Projection interne M8.1. Ne pas exposer directement sur la carte publique. */
public record CarteVergerDonnees(
        String id, String nom, Double superficieHa, String variete,
        Double longitude, Double latitude, String statut,
        Double maturite, String sourceMaturite, Instant dateMaturite,
        Rendement rendement) {

    public record Rendement(Double kgHa, Double quantiteRecolteeKg,
                            String source, Instant debut, Instant fin,
                            String conventionDate, String indication) {}
}
