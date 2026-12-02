import { describe, expect, it } from 'vitest';
import {
  confirmationSchema,
  confirmationVersRequete,
  declarationVersRequete,
  receptionSchema,
} from './schemas';

const DECLARATION = {
  pressoirId: '64b7f0c2a1d3e4f5a6b7c8d1',
  poidsPrevuKg: '3000',
  tourneeId: '',
  origine: 'Apport direct',
};

function messages(
  resultat: ReturnType<typeof receptionSchema.safeParse>,
): string[] {
  if (resultat.success) return [];
  return resultat.error.issues.map((issue) => issue.message);
}

describe('receptionSchema', () => {
  it('accepte une déclaration avec origine libre', () => {
    expect(receptionSchema.safeParse(DECLARATION).success).toBe(true);
  });

  it('accepte une déclaration rattachée à une tournée', () => {
    expect(
      receptionSchema.safeParse({
        ...DECLARATION,
        origine: '',
        tourneeId: 'tournee-1',
      }).success,
    ).toBe(true);
  });

  it('refuse une déclaration sans tournée ni origine', () => {
    const resultat = receptionSchema.safeParse({
      ...DECLARATION,
      origine: '   ',
      tourneeId: '',
    });
    expect(messages(resultat)).toContain(
      'Rattachez la réception à une tournée ou saisissez une origine',
    );
  });

  it('refuse un pressoir vide', () => {
    const resultat = receptionSchema.safeParse({ ...DECLARATION, pressoirId: '' });
    expect(messages(resultat)).toContain('Pressoir requis');
  });

  it('refuse un poids vide au lieu de le lire comme 0', () => {
    const resultat = receptionSchema.safeParse({ ...DECLARATION, poidsPrevuKg: '' });
    expect(messages(resultat)).toContain('Poids prévu obligatoire');
  });

  it('refuse un poids nul ou négatif', () => {
    expect(
      messages(receptionSchema.safeParse({ ...DECLARATION, poidsPrevuKg: '0' })),
    ).toContain('Le poids doit être supérieur à 0');
    expect(
      messages(receptionSchema.safeParse({ ...DECLARATION, poidsPrevuKg: '-500' })),
    ).toContain('Le poids doit être supérieur à 0');
  });

  it('refuse une valeur non numérique', () => {
    const resultat = receptionSchema.safeParse({
      ...DECLARATION,
      poidsPrevuKg: 'trois tonnes',
    });
    expect(messages(resultat)).toContain('Nombre attendu (ex. 3000)');
  });
});

describe('declarationVersRequete', () => {
  it('convertit les nombres et omet les champs vides', () => {
    const valeurs = receptionSchema.parse({
      ...DECLARATION,
      poidsPrevuKg: '3,5',
    });

    expect(declarationVersRequete(valeurs)).toEqual({
      pressoirId: DECLARATION.pressoirId,
      poidsPrevuKg: 3.5,
      tourneeId: undefined,
      origine: 'Apport direct',
    });
  });
});

describe('confirmationSchema', () => {
  it('accepte un poids réel et une qualité', () => {
    expect(
      confirmationSchema.safeParse({ poidsKg: '2850', qualite: 'BONNE' }).success,
    ).toBe(true);
  });

  it('refuse un poids nul', () => {
    const resultat = confirmationSchema.safeParse({ poidsKg: '0', qualite: 'BONNE' });
    expect(resultat.success).toBe(false);
  });

  it('refuse une qualité absente', () => {
    const resultat = confirmationSchema.safeParse({ poidsKg: '2850', qualite: '' });
    expect(resultat.success).toBe(false);
  });
});

describe('confirmationVersRequete', () => {
  it('convertit la date locale en ISO-8601 UTC', () => {
    const valeurs = confirmationSchema.parse({
      poidsKg: '2850',
      qualite: 'BONNE',
      dateReception: '2026-12-05T14:30',
    });

    const requete = confirmationVersRequete(valeurs);
    expect(requete.poidsKg).toBe(2850);
    expect(requete.qualite).toBe('BONNE');
    expect(requete.dateReception).toBe(new Date('2026-12-05T14:30').toISOString());
    expect(requete.dateReception).toMatch(/Z$/);
  });

  it('omet la date vide pour laisser le backend retenir l’instant présent', () => {
    const valeurs = confirmationSchema.parse({
      poidsKg: '2850',
      qualite: 'MOYENNE',
      dateReception: '',
    });

    expect(confirmationVersRequete(valeurs).dateReception).toBeUndefined();
  });
});
