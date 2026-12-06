import { describe, expect, it } from 'vitest';
import { ressourceSchema, ressourceVersRequete } from './schemas';

const ressource = { nom: 'Ouvrier 22', categorie: 'OUVRIER', etat: 'OPERATIONNELLE' };

describe("Créneaux d'indisponibilité", () => {
  it('distingue le format de date invalide', () => {
    const resultat = ressourceSchema.safeParse({
      ...ressource,
      indisponibilites: [{ debut: '2026-12-7T12:00', fin: '2026-12-09T15:00' }],
    });
    expect(resultat.error?.issues.map(({ message }) => message)).toEqual(['Date de début invalide']);
  });

  it('convertit les dates locales vers le format de l’API', () => {
    const debut = '2026-12-07T12:00';
    const fin = '2026-12-09T15:00';
    const valeurs = ressourceSchema.parse({ ...ressource, indisponibilites: [{ debut, fin }] });
    expect(ressourceVersRequete(valeurs).indisponibilites).toEqual([
      { debut: new Date(debut).toISOString(), fin: new Date(fin).toISOString() },
    ]);
  });
});
