import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { recoltesApi } from './recoltes';

/**
 * Contrat `DemandeRecolteController` (backend Spring) :
 *   - `GET /api/demandes` renvoie une `List<DemandeRecolteResponse>` ;
 *   - les transitions sont des `PUT /{id}/action`, sans corps ;
 *   - `StatutDemande` vaut NOUVELLE | PLANIFIEE | EN_COURS | TERMINEE | ANNULEE.
 */

const DEMANDE = {
  id: 'dem-1',
  type: 'PLANIFIEE',
  dateSouhaitee: '2026-12-10',
  dateCreation: '2026-12-01T08:00:00Z',
  statut: 'NOUVELLE',
  motif: null,
  vergerId: 'v1',
  agriculteurId: 'agr1',
};

let dernierCorps: Record<string, unknown> | null = null;
let derniereMethode: string | null = null;

const server = setupServer(
  // Liste simple, exactement comme le backend : pas d'enveloppe Page<T>.
  http.get('/api/demandes', () => HttpResponse.json([DEMANDE])),

  http.get('/api/demandes/:id', () => HttpResponse.json(DEMANDE)),

  http.post('/api/demandes', async ({ request }) => {
    derniereMethode = 'POST';
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(DEMANDE, { status: 201 });
  }),

  http.put('/api/demandes/:id', async ({ request }) => {
    derniereMethode = 'PUT';
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...DEMANDE, statut: 'PLANIFIEE' });
  }),

  http.put('/api/demandes/:id/:transition', async ({ request, params }) => {
    derniereMethode = 'PUT';
    dernierCorps = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const cibles: Record<string, string> = {
      annuler: 'ANNULEE',
      planifier: 'PLANIFIEE',
      demarrer: 'EN_COURS',
      terminer: 'TERMINEE',
    };
    return HttpResponse.json({ ...DEMANDE, statut: cibles[String(params.transition)] ?? DEMANDE.statut });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
  derniereMethode = null;
});
afterAll(() => server.close());

describe('recoltesApi.list', () => {
  it('accepte une liste simple et la pagine localement', async () => {
    const page = await recoltesApi.list();
    expect(page.content).toHaveLength(1);
    expect(page.totalElements).toBe(1);
    expect(page.content[0]).toMatchObject({
      id: 'dem-1',
      statut: 'NOUVELLE',
      type: 'PLANIFIEE',
      vergerId: 'v1',
      agriculteurId: 'agr1',
    });
  });

  it('filtre côté client sans envoyer de query string', async () => {
    const page = await recoltesApi.list({ vergerId: 'v1', statut: 'NOUVELLE' });
    expect(page.content).toHaveLength(1);

    const vide = await recoltesApi.list({ vergerId: 'inconnu' });
    expect(vide.content).toHaveLength(0);
  });
});

describe('recoltesApi.create', () => {
  it('envoie le DTO DemandeRecolteRequest (sans quantitePrevue)', async () => {
    await recoltesApi.create({
      vergerId: 'v1',
      type: 'URGENTE',
      dateSouhaitee: '2026-12-12',
      motif: 'Pluies annoncées',
    });
    expect(derniereMethode).toBe('POST');
    expect(dernierCorps).toEqual({
      vergerId: 'v1',
      type: 'URGENTE',
      dateSouhaitee: '2026-12-12',
      motif: 'Pluies annoncées',
    });
  });
});

describe('recoltesApi transitions', () => {
  it('annuler utilise PUT /{id}/annuler', async () => {
    const recolte = await recoltesApi.annuler('dem-1', 'motif ignoré');
    expect(derniereMethode).toBe('PUT');
    expect(recolte.statut).toBe('ANNULEE');
  });

  it('planifier utilise PUT /{id}/planifier (une demande à la fois)', async () => {
    const recolte = await recoltesApi.planifier({ recolteId: 'dem-1' });
    expect(derniereMethode).toBe('PUT');
    expect(recolte.statut).toBe('PLANIFIEE');
  });

  it('demarrer et terminer sont des PUT', async () => {
    const demarree = await recoltesApi.demarrer('dem-1');
    expect(demarree.statut).toBe('EN_COURS');

    const terminee = await recoltesApi.terminer('dem-1');
    expect(terminee.statut).toBe('TERMINEE');
  });
});
