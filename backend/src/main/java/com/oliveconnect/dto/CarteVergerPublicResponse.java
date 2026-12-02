package com.oliveconnect.dto;

import java.time.Instant;

/**
 * Projection PUBLIQUE de la carte (M8 Jahha #1), deliberement distincte du
 * contrat prive {@link CarteVergerResponse} : aucun identifiant de proprietaire,
 * aucun indicateur de propriete, aucune date de maturite, aucune quantite
 * recoltee brute. Cette projection est la seule que les visiteurs peuvent voir.
 */
public record CarteVergerPublicResponse(
        String id, String nom, String variete,
        Localisation localisation, String statut, Double maturite,
        RendementPublic rendement) {

    public record Localisation(Double longitude, Double latitude) {}

    public record RendementPublic(Double kgHa, String indication, Instant debut, Instant fin) {}
}
