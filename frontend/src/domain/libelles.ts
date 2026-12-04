import type { StatutVerger, TypeOlive } from '@/types/verger';
import type { StatutRecolte, TypeRecolte } from '@/types/recolte';
import type { CategorieAlerte, StatutAlerte } from '@/types/alerte';
import type {
  StatutAffectation,
  StatutRessource,
  StatutTournee,
  TypeRessource,
} from '@/types/tournee';
import type { QualiteOlive, StatutReception } from '@/types/reception';

/**
 * Libellés affichés pour chaque vocabulaire contrôlé.
 * Les tables sont exhaustives : ajouter une valeur au type casse la compilation ici.
 */

export const LIBELLE_STATUT_VERGER: Record<StatutVerger, string> = {
  DISPONIBLE: 'Disponible',
  COLLECTE_PLANIFIEE: 'Collecte planifiée',
  EN_COLLECTE: 'En collecte',
  RECOLTE: 'Récolté',
};

/** Variétés proposées dans les formulaires (chaîne libre côté backend). */
export const VARIETES_OLIVE: TypeOlive[] = ['CHETOUI', 'CHEMLELI', 'PANCHU', 'ARBEQUINE', 'AUTRE'];

export const LIBELLE_TYPE_OLIVE: Record<TypeOlive, string> = {
  CHETOUI: 'Chétoui',
  CHEMLELI: 'Chemléli',
  PANCHU: 'Picholine',
  ARBEQUINE: 'Arbequine',
  AUTRE: 'Autre',
};

/** Affiche la maturité en pourcentage ; `null` = non renseignée. */
export function libelleMaturite(maturite: number | null | undefined): string {
  if (maturite === null || maturite === undefined) return 'Non renseignée';
  return `${Math.round(maturite)} %`;
}

export const LIBELLE_STATUT_RECOLTE: Record<StatutRecolte, string> = {
  NOUVELLE: 'Nouvelle',
  PLANIFIEE: 'Planifiée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_TYPE_RECOLTE: Record<TypeRecolte, string> = {
  PLANIFIEE: 'Planifiée',
  URGENTE: 'Urgente',
};

export const LIBELLE_STATUT_ALERTE: Record<StatutAlerte, string> = {
  NOUVELLE: 'Nouvelle',
  EN_COURS: 'En cours',
  TRAITEE: 'Traitée',
};

export const LIBELLE_CATEGORIE_ALERTE: Record<CategorieAlerte, string> = {
  MATURITE: 'Maturité',
  PROBLEME: 'Problème',
};

export const LIBELLE_STATUT_TOURNEE: Record<StatutTournee, string> = {
  PLANIFIEE: 'Planifiée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_STATUT_AFFECTATION: Record<StatutAffectation, string> = {
  PLANIFIEE: 'Planifiée',
  CONFIRMEE: 'Confirmée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_TYPE_RESSOURCE: Record<TypeRessource, string> = {
  OUVRIER: 'Ouvrier',
  TRACTEUR: 'Tracteur',
  BENNE: 'Benne',
  MATERIEL: 'Matériel',
};

export const LIBELLE_STATUT_RESSOURCE: Record<StatutRessource, string> = {
  DISPONIBLE: 'Disponible',
  OCCUPEE: 'Occupée',
  MAINTENANCE: 'Maintenance',
  INDISPONIBLE: 'Indisponible',
};

export const LIBELLE_STATUT_RECEPTION: Record<StatutReception, string> = {
  EN_ATTENTE: 'En attente',
  CONFIRMEE: 'Confirmée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_QUALITE_OLIVE: Record<QualiteOlive, string> = {
  BONNE: 'Bonne',
  MOYENNE: 'Moyenne',
  MAUVAISE: 'Mauvaise',
};
