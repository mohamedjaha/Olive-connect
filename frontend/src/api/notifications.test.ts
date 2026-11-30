import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { notificationsApi } from './notifications';
import { ErreurApi } from './client';

const NOTIFICATION = {
  id: 'n-1',
  type: 'ALERTE_CREEE',
  message: 'Nouvelle alerte sur le verger Nord',
  dateCreation: '2026-11-29T08:15:00Z',
  lu: false,
  objetId: 'a-1',
  destinataireId: 'resp-1',
};

let derniereUrl: URL | null = null;
let derniereMethode: string | null = null;

const server = setupServer(
  http.get('/api/notifications', ({ request }) => {
    derniereUrl = new URL(request.url);
    return HttpResponse.json([NOTIFICATION]);
  }),

  http.get('/api/notifications/non-lues', ({ request }) => {
    derniereUrl = new URL(request.url);
    return HttpResponse.json([NOTIFICATION]);
  }),

  http.put('/api/notifications/:id/lue', ({ params }) => {
    derniereMethode = `PUT ${params.id}`;
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  derniereUrl = null;
  derniereMethode = null;
});
afterAll(() => server.close());

describe('notificationsApi.list', () => {
  it("renvoie l'historique tel que le backend l'expose", async () => {
    const notifications = await notificationsApi.list();

    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({
      id: 'n-1',
      type: 'ALERTE_CREEE',
      lu: false,
      objetId: 'a-1',
    });
    expect(derniereUrl?.pathname).toBe('/api/notifications');
  });
});

describe('notificationsApi.nonLues', () => {
  it('interroge /notifications/non-lues', async () => {
    const notifications = await notificationsApi.nonLues();

    expect(notifications).toHaveLength(1);
    expect(derniereUrl?.pathname).toBe('/api/notifications/non-lues');
  });
});

describe('notificationsApi.marquerLue', () => {
  it('appelle PUT /notifications/{id}/lue et accepte le 204 sans corps', async () => {
    await expect(notificationsApi.marquerLue('n-1')).resolves.toBeUndefined();

    expect(derniereMethode).toBe('PUT n-1');
  });

  it('remonte un 404 sur une notification inconnue', async () => {
    server.use(
      http.put('/api/notifications/:id/lue', () =>
        HttpResponse.json({ message: 'Notification introuvable' }, { status: 404 }),
      ),
    );

    await expect(notificationsApi.marquerLue('inconnue')).rejects.toBeInstanceOf(ErreurApi);
  });
});
