import type { PaginatedResponse } from '@/types/common';

/** Clés de persistance des mocks. Vider le localStorage rejoue le jeu de démonstration. */
export const CLEFS = {
  vergers: 'oliveconnect_vergers',
  recoltes: 'oliveconnect_recoltes',
  alertes: 'oliveconnect_alertes',
  tournees: 'oliveconnect_tournees',
  ressources: 'oliveconnect_ressources',
  affectations: 'oliveconnect_affectations',
  pressoirs: 'oliveconnect_pressoirs',
  receptions: 'oliveconnect_receptions',
  cartePrive: 'oliveconnect_carte_prive',
  cartePublic: 'oliveconnect_carte_public',
  notifications: 'oliveconnect_notifications',
  utilisateurs: 'oliveconnect_utilisateurs',
  importStatut: 'oliveconnect_import_statut_mock',
} as const;

/**
 * Version du jeu de démonstration.
 *
 * Les mocks sont persistés dans le localStorage : quand la forme des objets
 * change d'un jalon à l'autre, les données d'une version précédente doivent
 * être jetées, sinon les pages lisent des champs qui n'existent plus
 * (ex. `ressource.indisponibilites`, `tournee.etapes`).
 */
const CLE_VERSION = 'oliveconnect_mocks_version';
const VERSION_MOCKS = 'M9';

let versionVerifiee = false;

/** Jette les données de démonstration d'une version antérieure. */
export function verifierVersionMocks(): void {
  if (versionVerifiee) return;
  versionVerifiee = true;

  try {
    if (localStorage.getItem(CLE_VERSION) === VERSION_MOCKS) return;
    Object.values(CLEFS).forEach((cle) => localStorage.removeItem(cle));
    localStorage.setItem(CLE_VERSION, VERSION_MOCKS);
  } catch {
    // Stockage indisponible (navigation privée stricte) : rien à purger.
  }
}

export function lire<T>(cle: string, defaut: readonly T[]): T[] {
  verifierVersionMocks();

  const brut = localStorage.getItem(cle);
  if (brut) {
    try {
      const donnees = JSON.parse(brut) as T[];
      if (Array.isArray(donnees)) return donnees;
    } catch {
      // Contenu corrompu : on réécrit le jeu de démonstration.
    }
  }

  const graine = structuredClone(defaut) as T[];
  ecrire(cle, graine);
  return graine;
}

export function ecrire<T>(cle: string, donnees: readonly T[]): void {
  localStorage.setItem(cle, JSON.stringify(donnees));
}

export function paginer<T>(
  donnees: readonly T[],
  page: number,
  taille: number,
): PaginatedResponse<T> {
  const debut = page * taille;
  return {
    content: donnees.slice(debut, debut + taille),
    totalElements: donnees.length,
    totalPages: Math.ceil(donnees.length / taille),
    number: page,
    size: taille,
  };
}

export function lirePagination(request: Request): { page: number; taille: number } {
  const url = new URL(request.url);
  return {
    page: parseInt(url.searchParams.get('page') ?? '0', 10),
    taille: parseInt(url.searchParams.get('size') ?? '10', 10),
  };
}
