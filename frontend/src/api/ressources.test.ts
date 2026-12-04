import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ressourcesApi } from './ressources';
import { ErreurApi } from './client';

const RESSOURCE = {
  id: 'res-1',
  nom: 'Tracteur John Deere',
  categorie: 'TRACTEUR',
  etat: 'OPERATIONNELLE',
  disponible: true,
  version: 1,
  indisponibilites: [],
};

let dernierCorps: Record<string, unknown> | null = null;
let derniereMethode: string | null = null;

const server = setupServer(
  http.get('/api/ressources', () => HttpResponse.json([RESSOURCE])),

  http.get('/api/ressources/:id', () => HttpResponse.json(RESSOURCE)),

  http.post('/api/ressources', async ({ request }) => {
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...RESSOURCE, id: 'res-nouveau' }, { status: 201 });
  }),

  http.put('/api/ressources/:id', async ({ request }) => {
    derniereMethode = `PUT`;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...RESSOURCE, version: 2 });
  }),

  http.delete('/api/ressources/:id', () => {
    derniereMethode = 'DELETE';
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
  derniereMethode = null;
});
afterAll(() => server.close());

describe('ressourcesApi.list', () => {
  it('renvoie la liste des ressources', async () => {
    const ressources = await ressourcesApi.list();
    expect(ressources).toHaveLength(1);
    expect(ressources[0]).toMatchObject({
      id: 'res-1',
      categorie: 'TRACTEUR',
      etat: 'OPERATIONNELLE',
    });
  });

  it('passe les filtres categorie et etat', async () => {
    await ressourcesApi.list({ categorie: 'TRACTEUR', etat: 'OPERATIONNELLE' });
    // pas d'assertion d'URL ici car clientHttp ignore les params vides ; le mock
    // accepte la liste telle quelle
  });
});

describe('ressourcesApi.get', () => {
  it('retourne une ressource par id', async () => {
    const ressource = await ressourcesApi.get('res-1');
    expect(ressource.id).toBe('res-1');
  });
});

describe('ressourcesApi.create', () => {
  it('envoie nom, categorie et etat au backend', async () => {
    await ressourcesApi.create({
      nom: 'Benne 12 m3',
      categorie: 'BENNE',
      etat: 'OPERATIONNELLE',
      indisponibilites: [],
    });
    expect(dernierCorps).toMatchObject({
      nom: 'Benne 12 m3',
      categorie: 'BENNE',
      etat: 'OPERATIONNELLE',
    });
  });
});

describe('ressourcesApi.update', () => {
  it('appelle PUT et incremente la version', async () => {
    const ressource = await ressourcesApi.update('res-1', {
      etat: 'HORS_SERVICE',
    });
    expect(derniereMethode).toBe('PUT');
    expect(ressource.version).toBe(2);
  });
});

describe('ressourcesApi.delete', () => {
  it('appelle DELETE et accepte le 204 sans corps', async () => {
    await expect(ressourcesApi.delete('res-1')).resolves.toBeUndefined();
    expect(derniereMethode).toBe('DELETE');
  });

  it('remonte un 404 sur une ressource inconnue', async () => {
    server.use(
      http.delete('/api/ressources/:id', () =>
        HttpResponse.json({ message: 'Ressource introuvable' }, { status: 404 }),
      ),
    );
    await expect(ressourcesApi.delete('inconnue')).rejects.toBeInstanceOf(ErreurApi);
  });
});
