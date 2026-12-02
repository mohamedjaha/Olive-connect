import { describe, expect, it } from 'vitest';
import { capaciteSchema, pressoirSchema, valeursVersRequete } from './schemas';

const VALIDE = {
  nom: 'Pressoir Central Sfax',
  capaciteTotaleKg: '15000',
  longitude: '10.76',
  latitude: '34.74',
  responsablesIds: [{ id: '64b7f0c2a1d3e4f5a6b7c8e1' }],
};

function messages(resultat: ReturnType<typeof pressoirSchema.safeParse>): string[] {
  if (resultat.success) return [];
  return resultat.error.issues.map((issue) => issue.message);
}

describe('pressoirSchema', () => {
  it('accepte un pressoir complet', () => {
    expect(pressoirSchema.safeParse(VALIDE).success).toBe(true);
  });

  it('accepte un pressoir sans responsable (liste vide)', () => {
    expect(
      pressoirSchema.safeParse({ ...VALIDE, responsablesIds: [] }).success,
    ).toBe(true);
  });

  it('refuse un nom trop court', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, nom: 'A' });
    expect(messages(resultat)).toContain('Nom trop court (min 2 caractères)');
  });

  it('refuse une capacité négative', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, capaciteTotaleKg: '-1' });
    expect(messages(resultat)).toContain('La capacité ne peut pas être négative');
  });

  it('refuse une capacité vide au lieu de la lire comme 0', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, capaciteTotaleKg: '' });
    expect(messages(resultat)).toContain('Capacité totale obligatoire');
  });

  it('refuse une valeur non numérique', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, capaciteTotaleKg: 'douze mille' });
    expect(messages(resultat)).toContain('Nombre attendu (ex. 12000)');
  });

  it('refuse une longitude hors bornes', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, longitude: '200' });
    expect(messages(resultat)).toContain('Longitude entre -180 et 180');
  });

  it('refuse une latitude hors bornes', () => {
    const resultat = pressoirSchema.safeParse({ ...VALIDE, latitude: '-91' });
    expect(messages(resultat)).toContain('Latitude entre -90 et 90');
  });

  it('refuse un identifiant de responsable qui n’est pas un ObjectId', () => {
    const resultat = pressoirSchema.safeParse({
      ...VALIDE,
      responsablesIds: [{ id: 'pres1' }],
    });
    expect(messages(resultat)).toContain(
      'Identifiant de 24 caractères hexadécimaux attendu',
    );
  });

  it('refuse un responsable en double', () => {
    const resultat = pressoirSchema.safeParse({
      ...VALIDE,
      responsablesIds: [{ id: '64b7f0c2a1d3e4f5a6b7c8e1' }, { id: '64B7F0C2A1D3E4F5A6B7C8E1' }],
    });
    expect(messages(resultat)).toContain('Ce responsable est déjà présent dans la liste');
  });
});

describe('valeursVersRequete', () => {
  it('convertit les nombres et accepte la virgule décimale', () => {
    const valeurs = pressoirSchema.parse({
      ...VALIDE,
      capaciteTotaleKg: '15 000'.replace(' ', ''),
      longitude: '10,5',
      latitude: '34,25',
      responsablesIds: [{ id: '64B7F0C2A1D3E4F5A6B7C8E1' }],
    });

    expect(valeursVersRequete(valeurs)).toEqual({
      nom: 'Pressoir Central Sfax',
      capaciteTotaleKg: 15000,
      localisation: { longitude: 10.5, latitude: 34.25 },
      responsablesIds: ['64B7F0C2A1D3E4F5A6B7C8E1'],
    });
  });
});

describe('capaciteSchema', () => {
  it('accepte une capacité positive', () => {
    expect(capaciteSchema.safeParse({ capaciteTotaleKg: '12000' }).success).toBe(true);
  });

  it('refuse une capacité vide ou négative', () => {
    expect(messages(capaciteSchema.safeParse({ capaciteTotaleKg: '' }))).toContain(
      'Capacité totale obligatoire',
    );
    expect(messages(capaciteSchema.safeParse({ capaciteTotaleKg: '-5' }))).toContain(
      'La capacité ne peut pas être négative',
    );
  });
});
