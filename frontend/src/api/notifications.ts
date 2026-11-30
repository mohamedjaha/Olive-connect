import { clientHttp } from './client';
import type { Notification } from '@/types/notification';

/**
 * Endpoints M5 (NotificationController, PR #16).
 * Le destinataire est déduit du jeton côté backend : aucun filtre à envoyer.
 */
export const notificationsApi = {
  /** Historique complet, trié par date décroissante côté backend. */
  list: () => clientHttp.get<Notification[]>('/notifications'),

  /** Seulement les non lues : c'est ce que la cloche affiche. */
  nonLues: () => clientHttp.get<Notification[]>('/notifications/non-lues'),

  /** `PUT /api/notifications/{id}/lue` répond 204 sans corps. */
  marquerLue: (id: string) => clientHttp.put<void>(`/notifications/${id}/lue`, {}),
};
