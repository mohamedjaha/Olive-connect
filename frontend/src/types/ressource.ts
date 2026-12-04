/**
 * Vocabulaire des ressources (M6 F3).
 *
 * Aligné sur `RessourceRequest` / `RessourceResponse` du backend.
 * CategorieRessource et EtatRessource sont des enums backend : toute
 * nouvelle valeur casse la compilation ici, ce qui est le but.
 */

export type CategorieRessource = 'OUVRIER' | 'TRACTEUR' | 'BENNE' | 'MATERIEL';

/** Aligné sur `EtatRessource` du backend. */
export type EtatRessource = 'OPERATIONNELLE' | 'EN_MAINTENANCE' | 'HORS_SERVICE';

export interface Creneau {
  debut: string;
  fin: string;
}

/** Ressource telle que renvoyée par le backend (RessourceResponse). */
export interface Ressource {
  id: string;
  nom: string;
  categorie: CategorieRessource;
  etat: EtatRessource;
  disponible: boolean;
  version: number;
  indisponibilites: Creneau[];
}

/** Formulaire d'ajout d'une ressource (RessourceRequest). */
export interface RessourceCreate {
  nom: string;
  categorie: CategorieRessource;
  etat: EtatRessource;
  indisponibilites?: Creneau[];
}

/** Formulaire de modification d'une ressource. */
export interface RessourceUpdate {
  nom?: string;
  categorie?: CategorieRessource;
  etat?: EtatRessource;
  indisponibilites?: Creneau[];
}
