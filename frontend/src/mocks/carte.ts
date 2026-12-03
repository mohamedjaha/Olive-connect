import { http, HttpResponse } from 'msw';
import type { CarteVergerPrive, CarteVergerPublic, RendementPrive } from '@/types/carte';
import { lire } from './store';

/**
 * Mocks de la carte interactive (M8) — version réaliste.
 *
 * Simule le comportement du vrai backend :
 * - Séparation public/privé
 * - Filtrage par rôle (agriculteur = ses vergers seulement)
 * - Filtrage par période (debut/fin) sur les rendements
 * - Données distinctes par rôle
 */

// --- Données de base ---

const RENDEMENT_2025: RendementPrive = {
  kgHa: 4200,
  quantiteRecolteeKg: 52500,
  source: 'RECOLTES_TERMINEES',
  debut: '2025-01-01T00:00:00Z',
  fin: '2025-12-31T23:59:59Z',
  conventionDate: 'ANNEE_CIVILE_UTC',
  indication: '2025',
};

// --- Vergers complets (3 vergers, 2 propriétaires différents) ---

const TOUS_VERGERS_PRIVES: CarteVergerPrive[] = [
  {
    id: 'v1',
    nom: 'Verger Nord',
    superficieHa: 12.5,
    variete: 'CHETOUI',
    localisation: { longitude: 10.76, latitude: 34.74 },
    statut: 'PLANIFIE',
    maturite: 85,
    sourceMaturite: 'SATELLITE',
    dateMaturite: '2026-11-15T00:00:00Z',
    estProprietaire: true,  // propriétaire : agriculteur (agri@test.tn)
    rendement: { ...RENDEMENT_2025, kgHa: 4200, quantiteRecolteeKg: 52500 },
  },
  {
    id: 'v2',
    nom: 'Verger Sud',
    superficieHa: 8.3,
    variete: 'CHEMLALI',
    localisation: { longitude: 10.78, latitude: 34.71 },
    statut: 'EN_COURS',
    maturite: 55,
    sourceMaturite: 'TERRAIN',
    dateMaturite: '2026-11-10T00:00:00Z',
    estProprietaire: true,  // propriétaire : agriculteur (agri@test.tn)
    rendement: { ...RENDEMENT_2025, kgHa: 3800, quantiteRecolteeKg: 31540, indication: '2025' },
  },
  {
    id: 'v3',
    nom: 'Verger Est',
    superficieHa: 15.0,
    variete: 'ARBEQUINE',
    localisation: { longitude: 10.72, latitude: 34.78 },
    statut: 'TERMINE',
    maturite: 95,
    sourceMaturite: 'SATELLITE',
    dateMaturite: '2026-11-20T00:00:00Z',
    estProprietaire: false, // propriétaire : autre agriculteur
    rendement: { ...RENDEMENT_2025, kgHa: 4500, quantiteRecolteeKg: 67500, indication: '2025' },
  },
];

const TOUS_VERGERS_PUBLICS: CarteVergerPublic[] = [
  {
    id: 'v1',
    nom: 'Verger Nord',
    variete: 'CHETOUI',
    localisation: { longitude: 10.76, latitude: 34.74 },
    statut: 'PLANIFIE',
    maturite: 85,
    rendement: { kgHa: 4200, indication: '2025', debut: '2025-01-01T00:00:00Z', fin: '2025-12-31T23:59:59Z' },
  },
  {
    id: 'v2',
    nom: 'Verger Sud',
    variete: 'CHEMLALI',
    localisation: { longitude: 10.78, latitude: 34.71 },
    statut: 'EN_COURS',
    maturite: 55,
    rendement: { kgHa: 3800, indication: '2025', debut: '2025-01-01T00:00:00Z', fin: '2025-12-31T23:59:59Z' },
  },
  {
    id: 'v3',
    nom: 'Verger Est',
    variete: 'ARBEQUINE',
    localisation: { longitude: 10.72, latitude: 34.78 },
    statut: 'TERMINE',
    maturite: 95,
    rendement: { kgHa: 4500, indication: '2025', debut: '2025-01-01T00:00:00Z', fin: '2025-12-31T23:59:59Z' },
  },
];

// --- Helpers ---

function erreur(status: number, message: string, chemin = '/api/carte/vergers') {
  return HttpResponse.json(
    {
      timestamp: new Date().toISOString(),
      status,
      error: status === 404 ? 'Not Found' : status === 403 ? 'Forbidden' : 'Bad Request',
      message,
      path: chemin,
    },
    { status },
  );
}

/**
 * Extrait le rôle "mock" depuis les headers.
 * En mode démo, le frontend peut envoyer `x-mock-user-email` ou `x-mock-role`.
 * Si absent, on considère que c'est un admin (tout voir).
 */
function getMockRole(request: Request): { role: string; email?: string } {
  const email = request.headers.get('x-mock-user-email')?.toLowerCase();
  const roleHeader = request.headers.get('x-mock-role')?.toUpperCase();

  if (roleHeader) return { role: roleHeader };
  if (email) {
    // Mapping emails démo → rôles
    const roleMap: Record<string, string> = {
      'agri@test.tn': 'AGRICULTEUR',
      'collecte@test.tn': 'RESPONSABLE_COLLECTE',
      'pressoir@test.tn': 'RESPONSABLE_PRESSOIR',
      'admin@test.tn': 'ADMIN',
      'chef@test.tn': 'CHEF_EQUIPE',
      'logistique@test.tn': 'RESPONSABLE_LOGISTIQUE',
    };
    return { role: roleMap[email] ?? 'ADMIN', email };
  }
  // Par défaut (pas de header) = admin pour compatibilité
  return { role: 'ADMIN' };
}

/**
 * Filtre les vergers selon le rôle.
 * - AGRICULTEUR : seulement ses vergers (estProprietaire = true)
 * - ADMIN, RESPONSABLE_COLLECTE, RESPONSABLE_LOGISTIQUE, CHEF_EQUIPE : tous
 * - RESPONSABLE_PRESSOIR : aucun (pas d'accès carte)
 */
function filtrerParRole(vergers: CarteVergerPrive[], role: string): CarteVergerPrive[] {
  if (role === 'AGRICULTEUR') {
    return vergers.filter((v) => v.estProprietaire);
  }
  if (['ADMIN', 'RESPONSABLE_COLLECTE', 'RESPONSABLE_LOGISTIQUE', 'CHEF_EQUIPE'].includes(role)) {
    return vergers;
  }
  // RESPONSABLE_PRESSOIR et autres : liste vide (403 géré par le backend, ici on renvoie vide)
  return [];
}

/**
 * Filtre les rendements selon la période demandée.
 * Simule : le backend ne renvoie que les rendements dont la période chevauche [debut, fin[.
 */
function filtrerRendementParPeriode(
  rendement: RendementPrive | null,
  debut?: string,
  fin?: string
): RendementPrive | null {
  if (!rendement) return null;
  if (!debut && !fin) return rendement;

  const rDebut = rendement.debut ? new Date(rendement.debut) : null;
  const rFin = rendement.fin ? new Date(rendement.fin) : null;
  const qDebut = debut ? new Date(debut) : null;
  const qFin = fin ? new Date(fin) : null;

  // Pas de dates sur le rendement → on le renvoie
  if (!rDebut || !rFin) return rendement;

  // Chevauchement : rDebut < qFin ET qDebut < rFin
  const debutOk = !qFin || rDebut < qFin;
  const finOk = !qDebut || qDebut < rFin;

  if (!debutOk || !finOk) return null;

  // Pour la démo, on adapte l'indication selon la période demandée
  const adapted = { ...rendement };
  if (qDebut && qFin) {
    const d = qDebut.getFullYear();
    const f = qFin.getFullYear();
    adapted.indication = d === f ? String(d) : `${d}-${f}`;
  }
  return adapted;
}

/**
 * Applique le filtrage de période à un verger (copie superficielle avec rendement adapté).
 */
function adapterVergerPeriode(v: CarteVergerPrive, debut?: string, fin?: string): CarteVergerPrive {
  return {
    ...v,
    rendement: filtrerRendementParPeriode(v.rendement, debut, fin),
  };
}

// --- Handlers ---

export const carteHandlers = [
  // GET /api/carte/vergers (privé) — avec filtres rôle + période
  http.get('/api/carte/vergers', ({ request }) => {
    const url = new URL(request.url);
    const debut = url.searchParams.get('debut') ?? undefined;
    const fin = url.searchParams.get('fin') ?? undefined;

    const { role } = getMockRole(request);
    let vergers = lire('oliveconnect_carte_prive', TOUS_VERGERS_PRIVES);

    // Filtre par rôle
    vergers = filtrerParRole(vergers, role);

    // Filtre par période (adapte le rendement)
    vergers = vergers.map((v) => adapterVergerPeriode(v, debut, fin));

    return HttpResponse.json<CarteVergerPrive[]>(vergers);
  }),

  // GET /api/carte/vergers/{id}/rendement (privé) — avec filtre période
  http.get('/api/carte/vergers/:id/rendement', ({ request, params }) => {
    const url = new URL(request.url);
    const debut = url.searchParams.get('debut') ?? undefined;
    const fin = url.searchParams.get('fin') ?? undefined;

    const vergers = lire('oliveconnect_carte_prive', TOUS_VERGERS_PRIVES);
    const v = vergers.find((x) => x.id === params.id);
    if (!v) return erreur(404, 'Verger introuvable');
    if (!v.rendement) return erreur(404, 'Rendement non disponible');

    const rendement = filtrerRendementParPeriode(v.rendement, debut, fin);
    if (!rendement) return erreur(404, 'Aucun rendement pour cette période');

    return HttpResponse.json(rendement);
  }),

  // GET /api/public/carte/vergers (public, permitAll) — pas de filtre rôle, pas de période
  http.get('/api/public/carte/vergers', () => {
    return HttpResponse.json<CarteVergerPublic[]>(lire('oliveconnect_carte_public', TOUS_VERGERS_PUBLICS));
  }),
];

/** Clés de persistance pour les mocks carte (ajoutées dans store.ts). */
export const CLEFS_CARTE = {
  prive: 'oliveconnect_carte_prive',
  public: 'oliveconnect_carte_public',
} as const;