import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NotificationDropdown } from './NotificationDropdown';

const NON_LUES = [
  {
    id: 'n-1',
    type: 'ALERTE_CREEE',
    message: 'Nouvelle alerte sur le verger Nord',
    dateCreation: '2026-11-29T08:15:00Z',
    lu: false,
    objetId: 'a-1',
    destinataireId: 'resp-1',
  },
  {
    id: 'n-2',
    type: 'COLLECTE_PLANIFIEE',
    message: 'Collecte planifiée le 03/12',
    dateCreation: '2026-11-28T16:40:00Z',
    lu: false,
    objetId: 'r-1',
    destinataireId: 'agr-1',
  },
];

let marquees: string[] = [];

const server = setupServer(
  http.get('/api/notifications/non-lues', () => HttpResponse.json(NON_LUES)),
  http.put('/api/notifications/:id/lue', ({ params }) => {
    marquees.push(String(params.id));
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  marquees = [];
});
afterAll(() => server.close());

function monter() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationDropdown />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('NotificationDropdown', () => {
  it('affiche le nombre de notifications non lues sur la cloche', async () => {
    monter();

    const bouton = await screen.findByRole('button', { name: /2 non lues/i }, { timeout: 5000 });
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
  });

  it('liste les notifications non lues à l’ouverture', async () => {
    monter();

    fireEvent.click(await screen.findByRole('button', { name: /2 non lues/i }));

    expect(await screen.findByText('Nouvelle alerte sur le verger Nord')).toBeInTheDocument();
    expect(screen.getByText('Collecte planifiée le 03/12')).toBeInTheDocument();
  });

  it('marque la notification comme lue et ouvre l’écran concerné', async () => {
    monter();

    fireEvent.click(await screen.findByRole('button', { name: /2 non lues/i }));
    fireEvent.click(await screen.findByText('Nouvelle alerte sur le verger Nord'));

    await waitFor(() => expect(marquees).toContain('n-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('annonce l’absence de notification non lue', async () => {
    server.use(http.get('/api/notifications/non-lues', () => HttpResponse.json([])));
    monter();

    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    expect(await screen.findByText('Aucune notification non lue')).toBeInTheDocument();
  });

  it('reste silencieux quand le backend répond en erreur', async () => {
    server.use(
      http.get('/api/notifications/non-lues', () =>
        HttpResponse.json({ message: 'Indisponible' }, { status: 503 }),
      ),
    );
    monter();

    const bouton = await screen.findByRole('button', { name: 'Notifications' });
    fireEvent.click(bouton);
    expect(await screen.findByText('Aucune notification non lue')).toBeInTheDocument();
  });
});
