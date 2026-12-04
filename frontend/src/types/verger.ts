import type { PaginatedResponse, ApiError, Coordonnees } from './common';

/**
 * Vocabulaire des vergers, aligné sur les enums du backend
 * (`StatutVerger`, `VergerRequest` / `VergerResponse`).
 *
 * - La maturité est un pourcentage (Double, facultatif) : `null` signifie
 *   « non renseignée » et doit être affiché tel quel, jamais inventé.
 * - La variété est une chaîne libre côté backend (`variete`).
 */
export type StatutVerger = 'DISPONIBLE' | 'COLLECTE_PLANIFIEE' | 'EN_COLLECTE' | 'RECOLTE';

export type TypeOlive = 'CHETOUI' | 'CHEMLELI' | 'PANCHU' | 'ARBEQUINE' | 'AUTRE';

/** Forme minimale d'un verger, telle que le référentiel la renvoie. */
export interface VergerReferentiel {
  id: string;
  nom: string;
}

/**
 * Verger tel que manipulé par le frontend.
 * Les champs sont alignés sur le vocabulaire métier (GLOSSARY.md).
 */
export interface Verger {
  id: string;
  agriculteurId: string;
  nom: string;
  superficie: number;
  typeOlive: TypeOlive;
  localisation: Coordonnees;
  maturite: number | null;
  statut: StatutVerger;
  rendementDisponible?: number;
  dateCreation: string;
  dateMaj: string;
}

export interface VergerCreate {
  nom: string;
  superficie: number;
  typeOlive: TypeOlive;
  localisation: Coordonnees;
  maturite?: number | null;
}

export interface VergerUpdate {
  nom?: string;
  superficie?: number;
  typeOlive?: TypeOlive;
  localisation?: Coordonnees;
  maturite?: number | null;
}

// Re-export common types
export type { PaginatedResponse, ApiError, Coordonnees };
