import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from './LoginPage';
import { SessionProvider } from '@/auth/SessionContext';
import { MockAdapter, clientIdGoogle } from '@/auth/session';
import { FauxAdapter, sessionAvecRole } from '@/test/adapters';

/**
 * Ce test vérifie l'affichage du message « configuration manquante » quand
 * `VITE_GOOGLE_CLIENT_ID` n'est pas défini. On force `clientIdGoogle()` à
 * `undefined` pour qu'il soit indépendant du fichier `.env.local` présent en
 * local.
 */
vi.mock('@/auth/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/auth/session')>();
  return {
    ...actual,
    clientIdGoogle: vi.fn(() => 'faux-client-id.apps.googleusercontent.com'),
  };
});

function monter(adapter: MockAdapter | FauxAdapter) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionProvider adapter={adapter}>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>,
  );
}

describe('LoginPage en mode démonstration', () => {
  it('affiche le formulaire email / mot de passe et les comptes démo', async () => {
    monter(new MockAdapter());

    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Mot de passe')).toBeInTheDocument();
    expect(screen.getByText(/Comptes de démonstration/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resp. logistique' })).toBeInTheDocument();
    expect(screen.queryByText(/compte Google/i)).not.toBeInTheDocument();
  });

  it('connecte en un clic sur un compte de démonstration', async () => {
    monter(new MockAdapter());

    fireEvent.click(await screen.findByRole('button', { name: "Chef d'équipe" }));

    // La session change : la page publique redirigerait vers /tournees dans
    // l'application ; ici on vérifie simplement qu'aucune erreur n'est affichée.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('signale des identifiants invalides', async () => {
    monter(new MockAdapter());

    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'agri@test.tn' },
    });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'faux' } });
    fireEvent.click(screen.getByRole('button', { name: /Se connecter/i }));

    expect(await screen.findByText('Email ou mot de passe invalide')).toBeInTheDocument();
  });

  it('valide le format de l\'email avant envoi', async () => {
    monter(new MockAdapter());

    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'pas-un-email' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'agri' } });
    fireEvent.click(screen.getByRole('button', { name: /Se connecter/i }));

    expect(await screen.findByText('Email invalide')).toBeInTheDocument();
  });
});

describe('LoginPage en mode Google', () => {
  it('remplace le formulaire par la connexion Google', async () => {
    monter(new FauxAdapter(sessionAvecRole('AGRICULTEUR')));

    expect(await screen.findByText(/utilise votre compte Google/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Mot de passe')).not.toBeInTheDocument();
    expect(screen.queryByText('Comptes de démonstration')).not.toBeInTheDocument();
  });

  it('propose la création de compte', async () => {
    monter(new FauxAdapter(null));

    const lien = await screen.findByRole('link', { name: 'Créer un compte' });
    expect(lien).toHaveAttribute('href', '/inscription');
  });

  it('explique la configuration manquante sans client Google', async () => {
    vi.mocked(clientIdGoogle).mockReturnValue(undefined);

    monter(new FauxAdapter(null));

    expect(await screen.findByText(/VITE_GOOGLE_CLIENT_ID/)).toBeInTheDocument();
  });
});
