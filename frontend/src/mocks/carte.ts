import { http, HttpResponse } from 'msw';
import type { CarteVergerPrive, CarteVergerPublic, RendementPrive } from '@/types/carte';
import { lire } from './store';

/**
 * Mocks de la carte interactive (M8).
 *
 * Deux jeux de données distincts :
 * - VERGERS_PRIVES : projection complète (rendement détaillé, surface, propriétaire)
 * - VERGERS_PUBLICS : projection non sensible (pas de surface, pas de propriétaire, rendement simplifié)
 *
 * La séparation public/privé est le cœur de la sécurité M8.
 */

const RENDEMENT_EXEMPLE: RendementPrive = {
  kgHa: 4200,
  quantiteRecolteeKg: 52500,
  source: 'RECOLTES_TERMINEES',
  debut: '2025-01-01T00:00:00Z',
  fin: '2025-12-31T23:59:59Z',
  conventionDate: 'ANNEE_CIVILE_UTC',
  indication: '2025',
};

const VERGERS_PRIVES: CarteVergerPrive[] = [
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
    estProprietaire: true,
    rendement: { ...RENDEMENT_EXEMPLE, kgHa: 4200, quantiteRecolteeKg: 52500 },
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
    estProprietaire: true,
    rendement: { ...RENDEMENT_EXEMPLE, kgHa: 3800, quantiteRecolteeKg: 31540, indication: '2025' },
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
    estProprietaire: false,
    rendement: { ...RENDEMENT_EXEMPLE, kgHa: 4500, quantiteRecolteeKg: 67500, indication: '2025' },
  },
];

const VERGERS_PUBLICS: CarteVergerPublic[] = [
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

export const carteHandlers = [
  // GET /api/carte/vergers (privé) — filtres debut/fin optionnels
  http.get('/api/carte/vergers', () => {
    return HttpResponse.json<CarteVergerPrive[]>(lire('oliveconnect_carte_prive', VERGERS_PRIVES));
  }),

  // GET /api/carte/vergers/{id}/rendement (privé)
  http.get('/api/carte/vergers/:id/rendement', ({ params }) => {
    const vergers = lire('oliveconnect_carte_prive', VERGERS_PRIVES);
    const v = vergers.find((x) => x.id === params.id);
    if (!v) return erreur(404, 'Verger introuvable');
    if (!v.rendement) return erreur(404, 'Rendement non disponible');
    return HttpResponse.json(v.rendement);
  }),

  // GET /api/public/carte/vergers (public, permitAll)
  http.get('/api/public/carte/vergers', () => {
    return HttpResponse.json<CarteVergerPublic[]>(lire('oliveconnect_carte_public', VERGERS_PUBLICS));
  }),
];

/** Clés de persistance pour les mocks carte (ajoutées dans store.ts). */
export const CLEFS_CARTE = {
  prive: 'oliveconnect_carte_prive',
  public: 'oliveconnect_carte_public',
} as const;