import { http, HttpResponse } from 'msw';
import type { ApiError } from '@/types/common';
import type { Pressoir } from '@/types/pressoir';
import { CLEFS, ecrire, lire } from './store';

/**
 * Mocks des pressoirs (M7).
 *
 * Contrat identique à `PressoirController` : la capacité disponible est
 * dérivée (totale - poids réservé) ; une suppression est refusée (409) quand
 * des réceptions en attente existent ; une capacité inférieure au poids réservé
 * est refusée (409).
 */
export const PRESSOIRS_MOCK: Pressoir[] = [
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d1',
    nom: 'Pressoir Central Sfax',
    localisation: { longitude: 10.76, latitude: 34.74 },
    capaciteTotaleKg: 15000,
    capaciteDisponibleKg: 4200,
    responsablesIds: ['64b7f0c2a1d3e4f5a6b7c8e1'],
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d2',
    nom: 'Pressoir El Amra',
    localisation: { longitude: 10.63, latitude: 34.53 },
    capaciteTotaleKg: 9000,
    capaciteDisponibleKg: 7200,
    responsablesIds: [],
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d3',
    nom: 'Pressoir Mahres',
    localisation: { longitude: 10.5, latitude: 34.53 },
    capaciteTotaleKg: 12000,
    capaciteDisponibleKg: 900,
    responsablesIds: ['64b7f0c2a1d3e4f5a6b7c8e3'],
  },
];

const OBJECT_ID = /^[0-9a-f]{24}$/i;

function erreur(status: number, message: string, chemin = '/api/pressoirs') {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status,
      error:
        status === 404
          ? 'Not Found'
          : status === 409
            ? 'Conflict'
            : status === 403
              ? 'Forbidden'
              : 'Bad Request',
      message,
      path: chemin,
    },
    { status },
  );
}

/** Poids déjà réservé : total - disponible, jamais négatif. */
function reserve(pressoir: Pressoir): number {
  return Math.max(0, pressoir.capaciteTotaleKg - pressoir.capaciteDisponibleKg);
}

function identifiant(): string {
  return Date.now().toString(16).padStart(24, '0').slice(-24);
}

interface CorpsPressoir {
  nom?: unknown;
  localisation?: { longitude?: unknown; latitude?: unknown };
  capaciteTotaleKg?: unknown;
  responsablesIds?: unknown;
}

function valider(corps: CorpsPressoir): string | null {
  const nom = typeof corps.nom === 'string' ? corps.nom.trim() : '';
  if (nom.length < 2) return 'Nom trop court (min 2 caractères)';

  const capacite = corps.capaciteTotaleKg;
  if (typeof capacite !== 'number' || !Number.isFinite(capacite) || capacite < 0) {
    return 'Capacité totale finie et positive ou nulle obligatoire';
  }

  const longitude = corps.localisation?.longitude;
  const latitude = corps.localisation?.latitude;
  if (
    typeof longitude !== 'number' ||
    typeof latitude !== 'number' ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    Math.abs(longitude) > 180 ||
    Math.abs(latitude) > 90
  ) {
    return 'Coordonnées invalides';
  }

  const responsables = corps.responsablesIds;
  if (
    !Array.isArray(responsables) ||
    responsables.some((id) => typeof id !== 'string' || !OBJECT_ID.test(id))
  ) {
    return 'Liste de responsables (identifiants Mongo) obligatoire';
  }
  if (new Set(responsables.map((id) => String(id).toLowerCase())).size !== responsables.length) {
    return 'Liste de responsables sans doublons obligatoire';
  }

  return null;
}

function corpsVersPressoir(corps: CorpsPressoir): Omit<Pressoir, 'id' | 'capaciteDisponibleKg'> {
  return {
    nom: String(corps.nom).trim(),
    localisation: {
      longitude: Number(corps.localisation!.longitude),
      latitude: Number(corps.localisation!.latitude),
    },
    capaciteTotaleKg: Number(corps.capaciteTotaleKg),
    responsablesIds: (corps.responsablesIds as string[]).map((id) => id.toLowerCase()),
  };
}

export const pressoirsHandlers = [
  http.get('/api/pressoirs', () => {
    return HttpResponse.json<Pressoir[]>(lire(CLEFS.pressoirs, PRESSOIRS_MOCK));
  }),

  http.get('/api/pressoirs/:id/capacite', ({ params }) => {
    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const pressoir = pressoirs.find((candidat) => candidat.id === params.id);
    if (!pressoir) return erreur(404, 'Pressoir introuvable');
    return HttpResponse.json({
      pressoirId: pressoir.id,
      capaciteTotaleKg: pressoir.capaciteTotaleKg,
      capaciteDisponibleKg: pressoir.capaciteDisponibleKg,
    });
  }),

  http.get('/api/pressoirs/:id', ({ params }) => {
    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const pressoir = pressoirs.find((candidat) => candidat.id === params.id);
    if (!pressoir) return erreur(404, 'Pressoir introuvable');
    return HttpResponse.json(pressoir);
  }),

  http.post('/api/pressoirs', async ({ request }) => {
    const corps = (await request.json()) as CorpsPressoir;
    const invalide = valider(corps);
    if (invalide) return erreur(400, invalide);

    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const pressoir: Pressoir = {
      id: identifiant(),
      ...corpsVersPressoir(corps),
      capaciteDisponibleKg: Number(corps.capaciteTotaleKg),
    };
    ecrire(CLEFS.pressoirs, [...pressoirs, pressoir]);
    return HttpResponse.json(pressoir, { status: 201 });
  }),

  http.put('/api/pressoirs/:id', async ({ params, request }) => {
    const corps = (await request.json()) as CorpsPressoir;
    const invalide = valider(corps);
    if (invalide) return erreur(400, invalide);

    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const index = pressoirs.findIndex((candidat) => candidat.id === params.id);
    if (index === -1) return erreur(404, 'Pressoir introuvable');

    const actuel = pressoirs[index];
    const capacite = Number(corps.capaciteTotaleKg);
    if (capacite < reserve(actuel)) {
      return erreur(409, 'Capacite inferieure aux receptions en attente');
    }

    const misAJour: Pressoir = {
      ...actuel,
      ...corpsVersPressoir(corps),
      capaciteDisponibleKg: capacite - reserve(actuel),
    };
    const suivants = [...pressoirs];
    suivants[index] = misAJour;
    ecrire(CLEFS.pressoirs, suivants);
    return HttpResponse.json(misAJour);
  }),

  http.patch('/api/pressoirs/:id/capacite', async ({ params, request }) => {
    const corps = (await request.json()) as { capaciteTotaleKg?: unknown };
    const capacite = corps.capaciteTotaleKg;
    if (typeof capacite !== 'number' || !Number.isFinite(capacite) || capacite < 0) {
      return erreur(400, 'Capacite totale finie et positive ou nulle obligatoire');
    }

    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const index = pressoirs.findIndex((candidat) => candidat.id === params.id);
    if (index === -1) return erreur(404, 'Pressoir introuvable');

    const actuel = pressoirs[index];
    if (capacite < reserve(actuel)) {
      return erreur(409, 'Capacite inferieure aux receptions en attente');
    }

    const misAJour: Pressoir = {
      ...actuel,
      capaciteTotaleKg: capacite,
      capaciteDisponibleKg: capacite - reserve(actuel),
    };
    const suivants = [...pressoirs];
    suivants[index] = misAJour;
    ecrire(CLEFS.pressoirs, suivants);
    return HttpResponse.json(misAJour);
  }),

  http.delete('/api/pressoirs/:id', ({ params }) => {
    const pressoirs = lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
    const pressoir = pressoirs.find((candidat) => candidat.id === params.id);
    if (!pressoir) return erreur(404, 'Pressoir introuvable');
    if (reserve(pressoir) > 0) {
      return erreur(409, 'Pressoir reference : suppression interdite');
    }
    ecrire(
      CLEFS.pressoirs,
      pressoirs.filter((candidat) => candidat.id !== pressoir.id),
    );
    return new HttpResponse(null, { status: 204 });
  }),
];
