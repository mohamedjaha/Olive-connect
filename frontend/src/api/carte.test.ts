import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { carteApi } from './carte';
import { ErreurApi } from './client';
import type { ApiError } from '@/types/common';

const VERGER_PRIVE = {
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
  rendement: {
    kgHa: 4200,
    quantiteRecolteeKg: 52500,
    source: 'RECOLTES_TERMINEES',
    debut: '2025-01-01T00:00:00Z',
    fin: '2025-12-31T23:59:59Z',
    conventionDate: 'ANNEE_CIVILE_UTC',
    indication: '2025',
  },
};

const VERGER_PUBLIC = {
  id: 'v1',
  nom: 'Verger Nord',
  variete: 'CHETOUI',
  localisation: { longitude: 10.76, latitude: 34.74 },
  statut: 'PLANIFIE',
  maturite: 85,
  rendement: { kgHa: 4200, indication: '2025', debut: '2025-01-01T00:00:00Z', fin: '2025-12-31T23:59:59Z' },
};

let derniereRequete: string | null = null;

function erreur(status: number, message: string): HttpResponse {
  return HttpResponse.json<ApiError>(
    { timestamp: new Date().toISOString(), status, error: status === 404 ? 'Not Found' : 'Forbidden', message, path: '/api/carte/vergers' },
    { status },
  );
}

const server = setupServer(
  http.get('/api/carte/vergers', ({ request }) => {
    derniereRequete = new URL(request.url).search;
    return HttpResponse.json([VERGER_PRIVE]);
  }),
  http.get('/api/carte/vergers/:id/rendement', ({ params }) => {
    if (params.id === 'v1') return HttpResponse.json(VERGER_PRIVE.rendement);
    return erreur(404, 'Verger introuvable');
  }),
  http.get('/api/public/carte/vergers', () => HttpResponse.json([VERGER_PUBLIC])),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); derniereRequete = null; });
afterAll(() => server.close());

describe('carteApi', () => {
  it('liste les vergers privés', async () => {
    const res = await carteApi.lister();
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('v1');
    expect(res[0].superficieHa).toBe(12.5);
    expect(res[0].estProprietaire).toBe(true);
  });

  it('transmet les filtres debut/fin en query string', async () => {
    await carteApi.lister({ debut: '2025-01-01T00:00:00.000Z', fin: '2025-12-31T23:59:59.000Z' });
    expect(derniereRequete).toContain('debut=2025-01-01T00%3A00%3A00.000Z');
    expect(derniereRequete).toContain('fin=2025-12-31T23%3A59%3A59.000Z');
  });

  it('n\'envoie pas de filtre vide', async () => {
    await carteApi.lister({ debut: undefined, fin: undefined });
    expect(derniereRequete).toBe('');
  });

  it('récupère le rendement détaillé d\'un verger', async () => {
    const rendement = await carteApi.rendement('v1');
    expect(rendement).toEqual(VERGER_PRIVE.rendement);
  });

  it('liste les vergers publics (permitAll)', async () => {
    const res = await carteApi.listerPublic();
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('v1');
    expect(res[0].superficieHa).toBeUndefined();
    expect(res[0].estProprietaire).toBeUndefined();
    expect(res[0].rendement?.kgHa).toBe(4200);
  });
});

describe('carteApi — erreurs backend', () => {
  it('remonte un 403 sur endpoint privé sans rôle', async () => {
    server.use(http.get('/api/carte/vergers', () => erreur(403, 'Role non autorise')));
    await expect(carteApi.lister()).rejects.toMatchObject({ name: 'ErreurApi', statut: 403 });
  });

  it('remonte un 404 sur rendement inexistant', async () => {
    await expect(carteApi.rendement('inconnu')).rejects.toMatchObject({ name: 'ErreurApi', statut: 404 });
  });
});