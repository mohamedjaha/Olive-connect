import type {
  CategorieRessource,
  EtatRessource,
} from '@/types/ressource';

export const LIBELLE_CATEGORIE_RESSOURCE: Record<CategorieRessource, string> = {
  OUVRIER: 'Ouvrier',
  TRACTEUR: 'Tracteur',
  BENNE: 'Benne',
  MATERIEL: 'Matériel',
};

export const LIBELLE_ETAT_RESSOURCE: Record<EtatRessource, string> = {
  OPERATIONNELLE: 'Opérationnelle',
  EN_MAINTENANCE: 'En maintenance',
  HORS_SERVICE: 'Hors service',
};
