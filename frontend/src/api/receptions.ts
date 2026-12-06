import { clientHttp } from './client';
import type {
  Reception,
  ReceptionConfirmation,
  ReceptionModification,
  ReceptionRequest,
  DestinationReception,
  TransfertReception,
} from '@/types/reception';

/**
 * Points d'entrée des réceptions au pressoir (M7).
 *
 * Droits côté serveur : lecture pour RESPONSABLE_PRESSOIR (limité à ses
 * pressoirs), RESPONSABLE_COLLECTE et ADMIN ; déclaration, modification et
 * confirmation pour RESPONSABLE_PRESSOIR et ADMIN.
 */
export const receptionsApi = {
  /** Réceptions visibles, filtrables par pressoir et par statut. */
  list: (filtres?: { pressoirId?: string; statut?: string }) =>
    clientHttp.get<Reception[]>('/receptions', {
      pressoirId: filtres?.pressoirId || undefined,
      statut: filtres?.statut || undefined,
    }),

  /** Une réception par identifiant. */
  get: (id: string) => clientHttp.get<Reception>(`/receptions/${id}`),

  destinations: () => clientHttp.get<DestinationReception[]>('/receptions/destinations'),

  transmettre: (tourneeId: string, data: TransfertReception) =>
    clientHttp.post<Reception>(`/receptions/transferts/${tourneeId}`, data),

  /** Déclare une réception EN_ATTENTE (réserve la capacité du pressoir). */
  creer: (data: ReceptionRequest) =>
    clientHttp.post<Reception>('/receptions', data),

  /** Modifie une réception encore EN_ATTENTE. */
  modifier: (id: string, data: ReceptionModification) =>
    clientHttp.put<Reception>(`/receptions/${id}`, data),

  /**
   * Confirme la réception : poids réel, qualité, date. Libère la réservation,
   * met à jour la capacité disponible et notifie le responsable.
   * Réponse 409 si la réception est déjà confirmée.
   */
  confirmer: (id: string, data: ReceptionConfirmation) =>
    clientHttp.put<Reception>(`/receptions/${id}/confirmer`, data),
};
