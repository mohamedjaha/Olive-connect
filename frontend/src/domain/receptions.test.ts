import { describe, expect, it } from 'vitest';
import {
  estEnAttente,
  formaterDateReception,
  formaterOrigine,
  libellePoids,
} from './receptions';
import type { Reception } from '@/types/reception';

function reception(partiel: Partial<Reception> = {}): Reception {
  return {
    id: 'r-1',
    statut: 'EN_ATTENTE',
    pressoirId: 'p-1',
    ...partiel,
  };
}

describe('estEnAttente', () => {
  it('vrai pour une réception en attente', () => {
    expect(estEnAttente(reception())).toBe(true);
  });

  it('faux pour une réception confirmée', () => {
    expect(estEnAttente(reception({ statut: 'CONFIRMEE' }))).toBe(false);
  });
});

describe('libellePoids', () => {
  it('affiche le poids prévu tant que la réception est en attente', () => {
    expect(libellePoids(reception({ poidsPrevuKg: 3000 }))).toMatch(
      /^Prévu : 3\s000 kg$/u,
    );
  });

  it('affiche le poids réel après confirmation', () => {
    expect(
      libellePoids(reception({ statut: 'CONFIRMEE', poidsKg: 2850 })),
    ).toMatch(/^Reçu : 2\s850 kg$/u);
  });

  it('n’invente pas un poids manquant', () => {
    expect(libellePoids(reception())).toBe('Prévu : non renseignée');
    expect(libellePoids(reception({ statut: 'CONFIRMEE' }))).toBe(
      'Reçu : non renseignée',
    );
  });
});

describe('formaterDateReception', () => {
  it('formate une date ISO en date et heure françaises', () => {
    expect(formaterDateReception('2026-12-05T12:00:00Z')).toMatch(
      /^05\/12\/2026 \d{2}:\d{2}$/,
    );
  });

  it('affiche « non renseignée » si la date manque ou est invalide', () => {
    expect(formaterDateReception(undefined)).toBe('non renseignée');
    expect(formaterDateReception('')).toBe('non renseignée');
    expect(formaterDateReception('pas une date')).toBe('non renseignée');
  });
});

describe('formaterOrigine', () => {
  it('privilégie l’origine libre', () => {
    expect(
      formaterOrigine(reception({ origine: 'Apport direct', tourneeId: 'abc' })),
    ).toBe('Apport direct');
  });

  it('retombe sur la tournée rattachée, abrégée', () => {
    expect(
      formaterOrigine(
        reception({ origine: '   ', tourneeId: '64c1a2b3d4e5f60718293a01' }),
      ),
    ).toBe('Tournée 64c1a2b3…');
  });

  it('affiche « non renseignée » sans origine ni tournée', () => {
    expect(formaterOrigine(reception())).toBe('non renseignée');
  });
});
