import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { alertesApi } from './alertes';
import { ErreurApi } from './client';

/** Réponse telle que le backend `AlerteResponse` la renvoie. */
const ALERTE_BRUTE = {
  id: 'a-1',
  type: 'PROBLEME',
  description: 'Mouche de l\u2019olive sur la parcelle nord',
  dateCreation: '2026-11-20T08:00:00Z',
  localisation: { longitude: 10.7603, latitude: 34.7406 },
  statut: 'TRAITEE',
  vergerId: 'v-1',
  auteurId: 'agr-1',
  historique: [
    {
      auteurId: 'resp-1',
      date: '2026-11-20T09:00:00Z',
      ancienStatut: 'NOUVELLE',
      nouveauStatut: 'EN_COURS',
      commentaire: 'Equipe envoyee',
    },
    {
      auteurId: 'resp-1',
      date: '2026-11-20T11:00:00Z',
      ancienStatut: 'EN_COURS',
      nouveauStatut: 'TRAITEE',
      commentaire: 'Traitement effectue',
    },
  ],
};

let dernierCorps: Record<string, unknown> | null = null;
let derniereUrl: URL | null = null;
let derniereMethode: string | null = null;

const server = setupServer(
  http.get('/api/alertes', ({ request }) => {
    derniereUrl = new URL(request.url);
    return HttpResponse.json([ALERTE_BRUTE]);
  }),

  http.post('/api/alertes', async ({ request }) => {
    derniereMethode = 'POST';
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...ALERTE_BRUTE, statut: 'NOUVELLE', historique: [] }, { status: 201 });
  }),

  http.put('/api/alertes/:id/statut', async ({ request, params }) => {
    derniereMethode = 'PUT';
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...ALERTE_BRUTE, id: String(params.id) });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
  derniereUrl = null;
  derniereMethode = null;
});
afterAll(() => server.close());

describe('alertesApi.list', () => {
  it('convertit le DTO backend en type frontend', async () => {
    const page = await alertesApi.list();

    expect(page.content).toHaveLength(1);
    const [alerte] = page.content;
    expect(alerte).toMatchObject({
      id: 'a-1',
      vergerId: 'v-1',
      agriculteurId: 'agr-1',
      categorie: 'PROBLEME',
      statut: 'TRAITEE',
      localisation: { latitude: 34.7406, longitude: 10.7603 },
    });
  });

  it('déduit le traitement du dernier historique', async () => {
    const [alerte] = (await alertesApi.list()).content;

    expect(alerte.dateTraitement).toBe('2026-11-20T11:00:00Z');
    expect(alerte.traitePar).toBe('resp-1');
    expect(alerte.commentaireTraitement).toBe('Traitement effectue');
    expect(alerte.dateMaj).toBe('2026-11-20T11:00:00Z');
  });

  it("n'envoie au backend que les filtres qu'il accepte", async () => {
    await alertesApi.list({ statut: 'NOUVELLE', vergerId: 'v-1', categorie: 'MATURITE' });

    expect(derniereUrl?.searchParams.get('statut')).toBe('NOUVELLE');
    expect(derniereUrl?.searchParams.get('vergerId')).toBe('v-1');
    expect(derniereUrl?.searchParams.has('categorie')).toBe(false);
  });

  it('filtre la catégorie et pagine côté client', async () => {
    server.use(
      http.get('/api/alertes', () =>
        HttpResponse.json([
          ALERTE_BRUTE,
          { ...ALERTE_BRUTE, id: 'a-2', type: 'MATURITE' },
          { ...ALERTE_BRUTE, id: 'a-3', type: 'PROBLEME' },
        ]),
      ),
    );

    const page = await alertesApi.list({ categorie: 'PROBLEME', page: 0, size: 1 });

    expect(page.totalElements).toBe(2);
    expect(page.totalPages).toBe(2);
    expect(page.content.map((a) => a.id)).toEqual(['a-1']);
  });
});

describe('alertesApi.create', () => {
  it('traduit categorie en type et renverse l’ordre des coordonnées', async () => {
    await alertesApi.create({
      vergerId: 'v-1',
      categorie: 'MATURITE',
      description: 'Maturite atteinte sur la partie nord',
      localisation: { latitude: 34.74, longitude: 10.76 },
    });

    expect(dernierCorps).toEqual({
      type: 'MATURITE',
      description: 'Maturite atteinte sur la partie nord',
      vergerId: 'v-1',
      localisation: { longitude: 10.76, latitude: 34.74 },
    });
  });

  it('envoie localisation null quand elle est absente', async () => {
    await alertesApi.create({
      vergerId: 'v-1',
      categorie: 'PROBLEME',
      description: 'Ravageurs sur les jeunes arbres',
    });

    expect(dernierCorps?.localisation).toBeNull();
  });
});

describe('alertesApi.traiter', () => {
  it('appelle PUT /alertes/{id}/statut', async () => {
    await alertesApi.traiter('a-1', { statut: 'EN_COURS', commentaire: 'Prise en charge' });

    expect(derniereMethode).toBe('PUT');
    expect(dernierCorps).toEqual({ statut: 'EN_COURS', commentaire: 'Prise en charge' });
  });

  it('remonte un 409 sur une transition interdite', async () => {
    server.use(
      http.put('/api/alertes/:id/statut', () =>
        HttpResponse.json({ message: 'Transition de statut interdite' }, { status: 409 }),
      ),
    );

    await expect(alertesApi.traiter('a-1', { statut: 'TRAITEE' })).rejects.toMatchObject({
      name: 'ErreurApi',
      statut: 409,
      message: 'Transition de statut interdite',
    });
  });

  it('signale une alerte inconnue', async () => {
    server.use(
      http.put('/api/alertes/:id/statut', () =>
        HttpResponse.json({ message: 'Alerte introuvable' }, { status: 404 }),
      ),
    );

    await expect(alertesApi.traiter('inconnue', { statut: 'EN_COURS' })).rejects.toBeInstanceOf(ErreurApi);
  });
});
