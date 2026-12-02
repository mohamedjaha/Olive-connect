import { describe, expect, it } from 'vitest';
import {
  formaterKg,
  formaterLocalisation,
  niveauOccupation,
  poidsReserveKg,
  tauxOccupation,
} from './pressoirs';
import type { Pressoir } from '@/types/pressoir';

function pressoir(partiel: Partial<Pressoir> = {}): Pressoir {
  return {
    id: 'p-1',
    nom: 'Pressoir Central',
    localisation: { longitude: 10.76, latitude: 34.74 },
    capaciteTotaleKg: 10000,
    capaciteDisponibleKg: 4000,
    responsablesIds: [],
    ...partiel,
  };
}

describe('poidsReserveKg', () => {
  it('déduit le poids réservé de la capacité totale et disponible', () => {
    expect(poidsReserveKg(pressoir())).toBe(6000);
  });

  it('ne renvoie jamais un poids négatif (capacité disponible supérieure)', () => {
    expect(poidsReserveKg(pressoir({ capaciteDisponibleKg: 12000 }))).toBe(0);
  });
});

describe('tauxOccupation', () => {
  it('calcule un pourcentage arrondi', () => {
    expect(tauxOccupation(pressoir())).toBe(60);
  });

  it('borne à 100 % même si la capacité disponible est négative', () => {
    expect(tauxOccupation(pressoir({ capaciteDisponibleKg: -500 }))).toBe(100);
  });

  it('vaut 0 % quand la capacité totale est nulle', () => {
    expect(
      tauxOccupation(pressoir({ capaciteTotaleKg: 0, capaciteDisponibleKg: 0 })),
    ).toBe(0);
  });

  it('ignore une capacité totale absente au lieu de diviser par zéro', () => {
    expect(
      tauxOccupation(
        pressoir({ capaciteTotaleKg: Number.NaN, capaciteDisponibleKg: 0 }),
      ),
    ).toBe(0);
  });
});

describe('niveauOccupation', () => {
  it('reste disponible sous le seuil de charge', () => {
    expect(niveauOccupation(pressoir({ capaciteDisponibleKg: 5000 }))).toBe('LIBRE');
  });

  it('passe en chargé à partir de 60 %', () => {
    expect(niveauOccupation(pressoir({ capaciteDisponibleKg: 4000 }))).toBe('CHARGE');
  });

  it('passe en saturation à partir de 90 %', () => {
    expect(niveauOccupation(pressoir({ capaciteDisponibleKg: 1000 }))).toBe('SATURATION');
  });
});

describe('formaterKg', () => {
  it('affiche des kilogrammes avec séparateur de milliers', () => {
    expect(formaterKg(15000)).toMatch(/15\s000 kg/u);
  });

  it('affiche « non renseignée » quand la valeur manque', () => {
    expect(formaterKg(null)).toBe('non renseignée');
    expect(formaterKg(undefined)).toBe('non renseignée');
    expect(formaterKg(Number.NaN)).toBe('non renseignée');
  });
});

describe('formaterLocalisation', () => {
  it('affiche latitude puis longitude', () => {
    expect(formaterLocalisation(pressoir())).toBe('34.7400, 10.7600');
  });

  it('affiche « non renseignée » si les coordonnées manquent', () => {
    const sansCoordonnees = pressoir();
    sansCoordonnees.localisation = undefined as unknown as Pressoir['localisation'];
    expect(formaterLocalisation(sansCoordonnees)).toBe('non renseignée');
  });
});
