/**
 * Types pour la carte interactive (M8).
 *
 * Alignés sur les DTOs backend `CarteController` (PR #27) :
 * - CarteVergerResponse (privé) : données complètes + rendement détaillé
 * - CarteVergerPublicResponse (public) : projection non sensible
 * - CarteVergerDonnees.Rendement (interne) : agrégation complète
 */

/** Coordonnées GeoJSON (longitude, latitude) — ordre backend. */
export interface Localisation {
  longitude: number;
  latitude: number;
}

/** Rendement privé (CarteVergerDonnees.Rendement). */
export interface RendementPrive {
  kgHa: number;
  quantiteRecolteeKg: number;
  source: string;
  debut: string;      // ISO-8601 UTC
  fin: string;
  conventionDate: string;
  indication: string; // ex. "2025", "2024-2025", "non renseignée"
}

/** Rendement public (CarteVergerPublicResponse.RendementPublic). */
export interface RendementPublic {
  kgHa: number | null;
  indication: string;
  debut: string | null;
  fin: string | null;
}

/** Verger carte privé (ADMIN, RESPONSABLE_COLLECTE, AGRICULTEUR). */
export interface CarteVergerPrive {
  id: string;
  nom: string;
  superficieHa: number | null;
  variete: string;
  localisation: Localisation;
  statut: string;
  maturite: number | null;        // % (0-100)
  sourceMaturite: string | null;
  dateMaturite: string | null;    // ISO-8601
  estProprietaire: boolean;
  rendement: RendementPrive | null;
}

/** Verger carte public (visiteurs, sans auth). */
export interface CarteVergerPublic {
  id: string;
  nom: string;
  variete: string;
  localisation: Localisation;
  statut: string;
  maturite: number | null;
  rendement: RendementPublic | null;
}

/** Filtres query privés (période UTC). */
export interface CarteFiltres {
  debut?: string; // ISO-8601 UTC
  fin?: string;
}