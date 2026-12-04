import type { PaginatedResponse, ApiError } from './common';

export type TypeRecolte = 'PLANIFIEE' | 'URGENTE';

/** Aligné sur `StatutDemande` du backend : pas d'EN_ATTENTE ni de RECUE. */
export type StatutRecolte = 'NOUVELLE' | 'PLANIFIEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE';

/**
 * Demande de récolte, alignée sur `DemandeRecolteResponse` : la liste du
 * backend ne porte ni tournée, ni quantités, ni dates de cycle de vie.
 */
export interface Recolte {
  id: string;
  vergerId: string;
  agriculteurId: string;
  type: TypeRecolte;
  dateSouhaitee: string;
  motif?: string;
  statut: StatutRecolte;
  dateCreation: string;
}

export interface RecolteCreate {
  vergerId: string;
  type: TypeRecolte;
  dateSouhaitee: string;
  motif?: string;
  quantitePrevue?: number;
}

export interface RecolteUpdate {
  type?: TypeRecolte;
  dateSouhaitee?: string;
  motif?: string;
}

/** Transition backend `PUT /demandes/{id}/planifier` : une demande à la fois. */
export interface RecoltePlanification {
  recolteId: string;
}

export type { PaginatedResponse, ApiError };
