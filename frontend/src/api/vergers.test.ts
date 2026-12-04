import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { vergersApi } from './vergers';

/**
 * Contrat `VergerController` / `VergerResponse` :
 *   - `GET /api/vergers` renvoie une `List<VergerResponse>` ;
 *   - `maturite` est un pourcentage facultatif (`null` = non renseignée) ;
 *   - `statut` suit `StatutVerger` (DISPONIBLE | COLLECTE_PLANIFIEE | EN_COLLECTE | RECOLTE) ;
 *   - il n'existe pas de `DELETE /api/vergers/{id}`.
 */

const VERGER = {
  id: 'v1',
  nom: 'Verger Nord',
  superficieHa: 12.5,
  variete: 'Chetoui',
  localisation: { longitude: 10.76, latitude: 34.74 },
  maturite: null,
  statut: 'DISPONIBLE',
  proprietaireId: 'agr1',
};

let dernierCorps: Record<string, unknown> | null = null;

const server = setupServer(
  http.get('/api/vergers', () => HttpResponse.json([VERGER])),
  http.get('/api/vergers/:id', () => HttpResponse.json(VERGER)),
  http.post('/api/vergers', async ({ request }) => {
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(VERGER, { status: 201 });
  }),
  http.put('/api/vergers/:id', async ({ request }) => {
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(VERGER);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
});
afterAll(() => server.close());

describe('vergersApi contrat', () => {
  it('lit une liste simple et conserve maturite = null', async () => {
    const page = await vergersApi.list();
    expect(page.content).toHaveLength(1);
    expect(page.content[0].maturite).toBeNull();
    expect(page.content[0].statut).toBe('DISPONIBLE');
  });

  it('transmet la maturité en pourcentage sans conversion inventée', async () => {
    await vergersApi.create({
      nom: 'Verger Sud',
      superficie: 8.2,
      typeOlive: 'CHEMLELI',
      localisation: { latitude: 34.71, longitude: 10.78 },
      maturite: 65,
    });
    expect(dernierCorps).toMatchObject({
      nom: 'Verger Sud',
      superficieHa: 8.2,
      variete: 'CHEMLELI',
      maturite: 65,
    });
  });

  it('ne propose pas de suppression (aucune route backend)', () => {
    expect('delete' in vergersApi).toBe(false);
  });
});
