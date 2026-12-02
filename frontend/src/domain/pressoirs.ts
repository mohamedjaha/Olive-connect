import type { Pressoir } from '@/types/pressoir';

/** Seuils d'occupation, exprimés en pourcentage de la capacité totale. */
export const SEUIL_CHARGE = 60;
export const SEUIL_SATURE = 90;

export type NiveauOccupation = 'LIBRE' | 'CHARGE' | 'SATURATION';

export const LIBELLE_NIVEAU: Record<NiveauOccupation, string> = {
  LIBRE: 'Disponible',
  CHARGE: 'Chargé',
  SATURATION: 'Saturé',
};

/**
 * Poids déjà réservé par des réceptions en attente.
 * Le backend ne l'expose pas directement : il se déduit de la capacité.
 */
export function poidsReserveKg(pressoir: Pressoir): number {
  const reserve = pressoir.capaciteTotaleKg - pressoir.capaciteDisponibleKg;
  return Number.isFinite(reserve) && reserve > 0 ? reserve : 0;
}

/**
 * Taux d'occupation en pourcentage, borné à [0, 100].
 * Une capacité totale nulle ou absente donne 0 % (aucune division).
 */
export function tauxOccupation(pressoir: Pressoir): number {
  const total = pressoir.capaciteTotaleKg;
  if (!Number.isFinite(total) || total <= 0) return 0;
  const taux = (poidsReserveKg(pressoir) / total) * 100;
  return Math.min(100, Math.max(0, Math.round(taux)));
}

/** Niveau lisible de saturation, pour la pastille et le libellé. */
export function niveauOccupation(pressoir: Pressoir): NiveauOccupation {
  const taux = tauxOccupation(pressoir);
  if (taux >= SEUIL_SATURE) return 'SATURATION';
  if (taux >= SEUIL_CHARGE) return 'CHARGE';
  return 'LIBRE';
}

/**
 * Formate un poids en kilogrammes, sans décimale inutile.
 * Une valeur absente ou invalide affiche « non renseignée » : on n'invente
 * jamais une quantité.
 */
export function formaterKg(valeur?: number | null): string {
  if (valeur === null || valeur === undefined || !Number.isFinite(valeur)) {
    return 'non renseignée';
  }
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(valeur)} kg`;
}

/** Coordonnées lisibles, ou « non renseignée » si elles manquent. */
export function formaterLocalisation(pressoir: Pressoir): string {
  const { longitude, latitude } = pressoir.localisation ?? {};
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return 'non renseignée';
  }
  return `${latitude!.toFixed(4)}, ${longitude!.toFixed(4)}`;
}
