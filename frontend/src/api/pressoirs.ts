import { clientHttp } from './client';
import type {
  CapacitePressoir,
  Pressoir,
  PressoirRequest,
} from '@/types/pressoir';

/**
 * Points d'entrée des pressoirs (M7).
 *
 * Droits côté serveur : lecture pour ADMIN / RESPONSABLE_COLLECTE /
 * RESPONSABLE_PRESSOIR, création et suppression réservées à ADMIN, ajustement
 * de capacité pour ADMIN / RESPONSABLE_PRESSOIR.
 */
export const pressoirsApi = {
  /** Liste des pressoirs accessibles à l'utilisateur connecté. */
  list: () => clientHttp.get<Pressoir[]>('/pressoirs'),

  /** Un pressoir par id. */
  get: (id: string) => clientHttp.get<Pressoir>(`/pressoirs/${id}`),

  /** Capacité totale et disponible (vue courte pour la planification). */
  capacite: (id: string) =>
    clientHttp.get<CapacitePressoir>(`/pressoirs/${id}/capacite`),

  /** Création (ADMIN). */
  create: (data: PressoirRequest) =>
    clientHttp.post<Pressoir>('/pressoirs', data),

  /** Modification complète (ADMIN). */
  update: (id: string, data: PressoirRequest) =>
    clientHttp.put<Pressoir>(`/pressoirs/${id}`, data),

  /**
   * Ajustement de la capacité totale (ADMIN, RESPONSABLE_PRESSOIR).
   * Réponse 409 si la nouvelle capacité est inférieure aux réceptions en
   * attente : la mutation remonte l'`ErreurApi` pour l'afficher.
   */
  modifierCapacite: (id: string, capaciteTotaleKg: number) =>
    clientHttp.patch<Pressoir>(`/pressoirs/${id}/capacite`, {
      capaciteTotaleKg,
    }),

  /** Suppression (ADMIN). Réponse 409 si le pressoir est référencé. */
  supprimer: (id: string) => clientHttp.supprimer(`/pressoirs/${id}`),
};
