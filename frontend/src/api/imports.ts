/**
 * Administration des imports (M9).
 *
 * Contrat du backend (`AdminImportController`) :
 *  - `GET  /api/admin/imports/statut`  : bilan du dernier import, `null` si
 *    aucun import n'a encore été exécuté ;
 *  - `POST /api/admin/imports/executer` : déclenche un import manuel et renvoie
 *    son bilan.
 *
 * Le bilan ne contient aucune donnée brute : uniquement des compteurs et la
 * liste des erreurs de validation.
 */

import { clientHttp } from './client';

export interface ErreurImport {
  fichier: string;
  collection: string;
  /** Index de ligne dans le fichier, à partir de 1. */
  ligne: number;
  message: string;
}

export interface ImportResult {
  debut: string;
  fin: string;
  lus: number;
  valides: number;
  inseres: number;
  ignores: number;
  rejetes: number;
  erreurs: ErreurImport[];
}

/** `OK` quand aucune erreur n'a été relevée, `ERREURS` sinon. */
export function statutImport(resultat: ImportResult): 'OK' | 'ERREURS' {
  return resultat.erreurs.length === 0 ? 'OK' : 'ERREURS';
}

export const importsApi = {
  /** Dernier bilan connu (en mémoire côté backend, perdu au redémarrage). */
  statut: () => clientHttp.get<ImportResult | null>('/admin/imports/statut'),

  /** Déclenche un import manuel (réservé à `ADMIN`). */
  executer: () => clientHttp.post<ImportResult>('/admin/imports/executer'),
};
