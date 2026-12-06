import { http, HttpResponse } from 'msw';
import type { Notification } from '@/types/notification';
import { CLEFS, ecrire, lire } from './store';
import { UTILISATEURS_MOCK } from './utilisateurs';

/**
 * Jeu de démonstration aligné sur `NotificationResponse`.
 * `objetId` reste fictif : la notification ouvre l'écran de liste du module,
 * pas une fiche par identifiant.
 */
export const NOTIFICATIONS: Notification[] = [
  {
    id: 'n1',
    type: 'ALERTE_CREEE',
    message: "Nouvelle alerte sur le verger Nord : maturité atteinte.",
    dateCreation: '2026-11-29T08:15:00Z',
    lu: false,
    objetId: 'a1',
    destinataireId: 'resp1',
  },
  {
    id: 'n2',
    type: 'COLLECTE_PLANIFIEE',
    message: 'La demande de récolte du 03/12 est planifiée sur la tournée T1.',
    dateCreation: '2026-11-28T16:40:00Z',
    lu: false,
    objetId: 'r1',
    destinataireId: 'agr1',
  },
  {
    id: 'n3',
    type: 'TOURNEE_AFFECTEE',
    message: 'Vous êtes affecté à la tournée T1 le 03/12 à 07:00.',
    dateCreation: '2026-11-28T09:00:00Z',
    lu: true,
    objetId: 't1',
    destinataireId: 'chef-1',
  },
];

function parDateDecroissante(a: Notification, b: Notification): number {
  return new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime();
}

function visible(notification: Notification, request: Request): boolean {
  if (notification.type !== 'RECEPTION_A_TRAITER' && notification.type !== 'RECEPTION_CONFIRMEE') return true;
  const email = request.headers.get('x-mock-user-email');
  return lire(CLEFS.utilisateurs, UTILISATEURS_MOCK)
    .some((u) => u.email === email && u.id === notification.destinataireId);
}

export const notificationsHandlers = [
  // Déclaré avant la route paramétrée : « non-lues » n'est pas un identifiant.
  http.get('/api/notifications/non-lues', ({ request }) => {
    const nonLues = lire(CLEFS.notifications, NOTIFICATIONS)
      .filter((notification) => !notification.lu && visible(notification, request))
      .sort(parDateDecroissante);
    return HttpResponse.json(nonLues);
  }),

  http.get('/api/notifications', ({ request }) => {
    const historique = lire(CLEFS.notifications, NOTIFICATIONS)
      .filter((notification) => visible(notification, request)).sort(parDateDecroissante);
    return HttpResponse.json(historique);
  }),

  // PUT /api/notifications/{id}/lue : 204 sans corps, idempotent.
  http.put('/api/notifications/:id/lue', ({ params, request }) => {
    const notifications = lire(CLEFS.notifications, NOTIFICATIONS);
    const index = notifications.findIndex((notification) =>
      notification.id === params.id && visible(notification, request));
    if (index === -1) return new HttpResponse(null, { status: 404 });

    notifications[index] = { ...notifications[index], lu: true };
    ecrire(CLEFS.notifications, notifications);
    return new HttpResponse(null, { status: 204 });
  }),
];
