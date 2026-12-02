import type { PaginatedResponse } from './common';
import type { VergerReferentiel } from './verger';
import type { Ressource } from './ressource';

export type TypeRessource = 'OUVRIER' | 'TRACTEUR' | 'BENNE' | 'MATERIEL';

export type StatutRessource = 'DISPONIBLE' | 'OCCUPEE' | 'MAINTENANCE' | 'INDISPONIBLE';

export type StatutTournee = 'PLANIFIEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE';

export type StatutAffectation = 'PLANIFIEE' | 'CONFIRMEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE';

/** Une étape = un verger à collecter dans la tournée (EtapeRequest/EtapeResponse). */
export interface Etape {
  vergerId: string;
  ordre?: number;
  demandeId?: string;
  /** Lecture seule : renseigné par l'API. */
  avancement?: number;
  quantiteRecolteeKg?: number;
  ressourceId?: string;
  debut?: string;
  fin?: string;
  verger?: VergerReferentiel;
}

/** Corps de création d'une tournée (TourneeRequest). */
export interface TourneeCreate {
  dateDebut: string;
  dateFin: string;
  chefEquipeId: string;
  vergers: Etape[];
  ressources?: RessourcePlanning[];
}

/** Réservation d'une ressource sur un créneau (RessourcePlanningRequest). */
export interface RessourcePlanning {
  ressourceId: string;
  debut: string;
  fin: string;
}

/** Tournée renvoyée par l'API (TourneeResponse). */
export interface Tournee {
  id: string;
  dateDebut: string;
  dateFin: string;
  statut: StatutTournee;
  chefEquipeId: string;
  chefEquipeNom?: string;
  avancementGlobal?: number;
  version?: number;
  etapes: Etape[];
  pressoirId?: string;
  pressoirNom?: string;
  ressources?: RessourcePlanning[];
}

/** Mise à jour de l'avancement par le chef d'équipe (AvancementRequest). */
export interface AvancementRequest {
  vergerId: string;
  avancement: number;
  quantiteRecolteeKg?: number;
  version: number;
}

/** Chef d'équipe (référentiel). */
export interface ChefEquipe {
  id: string;
  nom: string;
  telephone?: string;
}

/** Pressoir (référentiel). */
export interface Pressoir {
  id: string;
  nom: string;
  capaciteDisponible: number;
}

/** Affectation d'une ressource à une tournée. */
export interface Affectation {
  id: string;
  tourneeId: string;
  ressourceId: string;
  ressource?: Ressource;
  dateDebut: string;
  dateFin: string;
  statut: StatutAffectation;
}

export type { PaginatedResponse };
