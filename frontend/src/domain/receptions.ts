import { formaterKg } from './pressoirs';
import type { Reception } from '@/types/reception';

/**
 * Lecture d'une réception : poids affiché, date et origine.
 *
 * Une réception `EN_ATTENTE` porte un poids **prévu** (réservé sur la
 * capacité), une réception `CONFIRMEE` un poids **réel**. On n'affiche jamais
 * l'un à la place de l'autre : un poids manquant reste « non renseignée ».
 */

/** Vrai tant que la réception peut encore être modifiée ou confirmée. */
export function estEnAttente(reception: Reception): boolean {
  return reception.statut === 'EN_ATTENTE';
}

/**
 * Poids à afficher, avec son sens.
 * `EN_ATTENTE` → poids prévu ; `CONFIRMEE` → poids réellement reçu.
 */
export function libellePoids(reception: Reception): string {
  if (estEnAttente(reception)) {
    return `Prévu : ${formaterKg(reception.poidsPrevuKg)}`;
  }
  return `Reçu : ${formaterKg(reception.poidsKg)}`;
}

/**
 * Date de réception lisible (`JJ/MM/AAAA HH:mm`), ou « non renseignée ».
 * Une date invalide n'est jamais reformatée en date inventée.
 */
export function formaterDateReception(valeur?: string | null): string {
  if (!valeur) return 'non renseignée';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return 'non renseignée';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Origine de l'apport : texte libre, sinon tournée rattachée (identifiant
 * abrégé), sinon « non renseignée ».
 */
export function formaterOrigine(reception: Reception): string {
  const origine = reception.origine?.trim();
  if (origine) return origine;
  if (reception.tourneeId) {
    return `Tournée ${reception.tourneeId.slice(0, 8)}…`;
  }
  return 'non renseignée';
}
