import type { TypeNotification } from '@/types/notification';
import type { Role } from '@/auth/roles';

/** Libellé court affiché en tête d'une entrée de notification. */
export const LIBELLE_TYPE_NOTIFICATION: Record<TypeNotification, string> = {
  COLLECTE_PLANIFIEE: 'Collecte planifiée',
  DEMANDE_CREEE: 'Nouvelle demande',
  ALERTE_CREEE: 'Alerte terrain',
  TOURNEE_CREEE: 'Collecte sur votre verger',
  AVANCEMENT_RECOLTE: 'Avancement de récolte',
  TOURNEE_AFFECTEE: 'Tournée affectée',
  RECEPTION_CONFIRMEE: 'Réception confirmée',
  RECEPTION_A_TRAITER: 'Réception à traiter',
};

/**
 * Route de l'objet concerné (`Notification.objetId`).
 *
 * Le backend stocke l'objet dans une collection différente selon le type :
 * COLLECTE_PLANIFIEE → demandes, ALERTE_CREEE → alertes,
 * TOURNEE_AFFECTEE → tournées, RECEPTION_CONFIRMEE → réceptions.
 * On renvoie donc l'écran de la liste correspondante, pas la fiche par
 * identifiant : les modules concernés n'ont pas tous une route de détail.
 */
export const ROUTE_TYPE_NOTIFICATION: Record<TypeNotification, string> = {
  COLLECTE_PLANIFIEE: '/recoltes',
  DEMANDE_CREEE: '/recoltes',
  ALERTE_CREEE: '/alertes',
  TOURNEE_CREEE: '/tournees',
  AVANCEMENT_RECOLTE: '/tournees',
  TOURNEE_AFFECTEE: '/tournees',
  RECEPTION_CONFIRMEE: '/pressoirs',
  RECEPTION_A_TRAITER: '/receptions',
};

export function routeNotification(type: TypeNotification, objetId?: string, role?: Role): string {
  if (type === 'RECEPTION_CONFIRMEE' && role === 'AGRICULTEUR') return '/tournees';
  if (type === 'RECEPTION_A_TRAITER' && objetId) {
    return `/receptions?reception=${encodeURIComponent(objetId)}`;
  }
  return ROUTE_TYPE_NOTIFICATION[type] ?? '/';
}

export function libelleNotification(type: TypeNotification): string {
  return LIBELLE_TYPE_NOTIFICATION[type] ?? 'Notification';
}
