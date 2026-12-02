package com.oliveconnect.dto;

import java.time.Instant;

/** Contrat prive M8, distinct de toute future projection publique. */
public record CarteVergerResponse(
        String id, String nom, Double superficieHa, String variete,
        Localisation localisation, String statut, Double maturite,
        String sourceMaturite, Instant dateMaturite, boolean estProprietaire,
        CarteVergerDonnees.Rendement rendement) {
    public record Localisation(Double longitude, Double latitude) {}
}
