/**
 * Vocabulaire des notifications (M5).
 *
 * Aligné sur `TypeNotification` du backend. Chaque valeur désigne la collection
 * de l'objet concerné, exposée par `objetId` (voir `domain/notifications.ts`).
 */
export type TypeNotification =
  | 'COLLECTE_PLANIFIEE'
  | 'DEMANDE_CREEE'
  | 'ALERTE_CREEE'
  | 'TOURNEE_CREEE'
  | 'AVANCEMENT_RECOLTE'
  | 'TOURNEE_AFFECTEE'
  | 'RECEPTION_CONFIRMEE'
  | 'RECEPTION_A_TRAITER';

/** Notification telle que renvoyée par `NotificationResponse`. */
export interface Notification {
  id: string;
  type: TypeNotification;
  message: string;
  dateCreation: string;
  lu: boolean;
  /** Identifiant de l'objet concerné, dont la collection dépend du `type`. */
  objetId: string;
  destinataireId: string;
}
