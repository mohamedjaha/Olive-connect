import { describe, it, expect } from 'vitest';
import {
  creneauValide,
  chevauche,
  ressourceDisponible,
  ressourcesAffectables,
  vergersDisponibles,
} from '@/domain/planification';
import type { Affectation, Ressource, Tournee } from '@/types/tournee';
import type { Verger as VergerType } from '@/types/verger';

describe('domain/planification', () => {
  describe('creneauValide', () => {
    it('retourne true pour un crÃ©neau valide (fin > dÃ©but)', () => {
      expect(creneauValide({ dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' })).toBe(true);
    });

    it('retourne false si fin === dÃ©but', () => {
      expect(creneauValide({ dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T08:00:00Z' })).toBe(false);
    });

    it('retourne false si fin < dÃ©but', () => {
      expect(creneauValide({ dateDebut: '2025-11-20T16:00:00Z', dateFin: '2025-11-20T08:00:00Z' })).toBe(false);
    });

    it('retourne false pour des dates invalides', () => {
      expect(creneauValide({ dateDebut: 'invalid', dateFin: '2025-11-20T16:00:00Z' })).toBe(false);
      expect(creneauValide({ dateDebut: '2025-11-20T08:00:00Z', dateFin: 'invalid' })).toBe(false);
    });
  });

  describe('chevauche', () => {
    it('retourne true si les crÃ©neaux se chevauchent', () => {
      expect(
        chevauche(
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' },
          { dateDebut: '2025-11-20T12:00:00Z', dateFin: '2025-11-20T20:00:00Z' },
        ),
      ).toBe(true);
    });

    it('retourne true si un crÃ©neau contient l\'autre', () => {
      expect(
        chevauche(
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T20:00:00Z' },
          { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
        ),
      ).toBe(true);
    });

    it('retourne false si les crÃ©neaux se touchent seulement (finA === dÃ©butB)', () => {
      expect(
        chevauche(
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' },
          { dateDebut: '2025-11-20T16:00:00Z', dateFin: '2025-11-21T00:00:00Z' },
        ),
      ).toBe(false);
    });

    it('retourne false si les crÃ©neaux sont disjoints', () => {
      expect(
        chevauche(
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T12:00:00Z' },
          { dateDebut: '2025-11-20T14:00:00Z', dateFin: '2025-11-20T18:00:00Z' },
        ),
      ).toBe(false);
    });

    it('retourne false pour des dates invalides', () => {
      expect(
        chevauche(
          { dateDebut: 'invalid', dateFin: '2025-11-20T16:00:00Z' },
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T12:00:00Z' },
        ),
      ).toBe(false);
    });
  });

  describe('ressourceDisponible', () => {
    const ressource: Ressource = {
      id: 'r1',
      nom: 'Tracteur 1',
      categorie: 'TRACTEUR',
      etat: 'OPERATIONNELLE',
      disponible: true,
      version: 1,
      indisponibilites: [],
    };

    const affectationActive: Affectation = {
      id: 'af1',
      tourneeId: 't1',
      ressourceId: 'r1',
      dateDebut: '2025-11-20T08:00:00Z',
      dateFin: '2025-11-20T16:00:00Z',
      statut: 'PLANIFIEE',
    };

    const affectationTerminee: Affectation = {
      ...affectationActive,
      id: 'af2',
      statut: 'TERMINEE',
    };

    it('retourne false si etat HORS_SERVICE', () => {
      expect(
        ressourceDisponible(
          { ...ressource, etat: 'HORS_SERVICE' },
          [],
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' },
        ),
      ).toBe(false);
    });

    it('retourne false si etat EN_MAINTENANCE', () => {
      expect(
        ressourceDisponible(
          { ...ressource, etat: 'EN_MAINTENANCE' },
          [],
          { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' },
        ),
      ).toBe(false);
    });

    it('retourne true si aucune affectation', () => {
      expect(
        ressourceDisponible(ressource, [], { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' }),
      ).toBe(true);
    });

    it('retourne false si affectation active chevauche', () => {
      expect(
        ressourceDisponible(
          ressource,
          [affectationActive],
          { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
        ),
      ).toBe(false);
    });

    it('retourne true si affectation ne chevauche pas', () => {
      expect(
        ressourceDisponible(
          ressource,
          [affectationActive],
          { dateDebut: '2025-11-21T08:00:00Z', dateFin: '2025-11-21T16:00:00Z' },
        ),
      ).toBe(true);
    });

    it('retourne true si affectation TERMINEE (non active)', () => {
      expect(
        ressourceDisponible(
          ressource,
          [affectationTerminee],
          { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
        ),
      ).toBe(true);
    });

    it('retourne true si affectation ANNULEE (non active)', () => {
      expect(
        ressourceDisponible(
          ressource,
          [{ ...affectationActive, statut: 'ANNULEE' }],
          { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
        ),
      ).toBe(true);
    });

    it('ignore la tournÃ©e exclue via options.ignorerTourneeId', () => {
      expect(
        ressourceDisponible(
          ressource,
          [affectationActive],
          { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
          { ignorerTourneeId: 't1' },
        ),
      ).toBe(true);
    });
  });

  describe('ressourcesAffectables', () => {
    const ressources: Ressource[] = [
      { id: 'r1', nom: 'T1', categorie: 'TRACTEUR', etat: 'OPERATIONNELLE', disponible: true, version: 1, indisponibilites: [] },
      { id: 'r2', nom: 'B1', categorie: 'BENNE', etat: 'OPERATIONNELLE', disponible: true, version: 1, indisponibilites: [] },
      { id: 'r3', nom: 'O1', categorie: 'OUVRIER', etat: 'HORS_SERVICE', disponible: false, version: 1, indisponibilites: [] },
    ];

    const affectations: Affectation[] = [
      {
        id: 'af1',
        tourneeId: 't1',
        ressourceId: 'r1',
        dateDebut: '2025-11-20T08:00:00Z',
        dateFin: '2025-11-20T16:00:00Z',
        statut: 'PLANIFIEE',
      },
    ];

    it('retourne les ressources libres sur le crÃ©neau', () => {
      const libres = ressourcesAffectables(
        ressources,
        affectations,
        { dateDebut: '2025-11-21T08:00:00Z', dateFin: '2025-11-21T16:00:00Z' },
      );
      expect(libres.map((r) => r.id).sort()).toEqual(['r1', 'r2']);
    });

    it('exclut les ressources en HORS_SERVICE', () => {
      const libres = ressourcesAffectables(
        ressources,
        [],
        { dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z' },
      );
      expect(libres.find((r) => r.id === 'r3')).toBeUndefined();
    });

    it('retourne [] si crÃ©neau invalide', () => {
      expect(
        ressourcesAffectables(
          ressources,
          [],
          { dateDebut: '2025-11-20T16:00:00Z', dateFin: '2025-11-20T08:00:00Z' },
        ),
      ).toEqual([]);
    });
  });

  describe('vergersDisponibles', () => {
    const vergers: VergerType[] = [
      {
        id: 'v1',
        agriculteurId: 'agr1',
        nom: 'Verger 1',
        superficie: 10,
        typeOlive: 'CHETOUI',
        localisation: { latitude: 0, longitude: 0 },
        maturite: 'MATURE',
        statut: 'PLANIFIE',
        dateCreation: '',
        dateMaj: '',
      },
      {
        id: 'v2',
        agriculteurId: 'agr1',
        nom: 'Verger 2',
        superficie: 5,
        typeOlive: 'CHEMLELI',
        localisation: { latitude: 0, longitude: 0 },
        maturite: 'MATURE',
        statut: 'PLANIFIE',
        dateCreation: '',
        dateMaj: '',
      },
    ];

    const tournees: Tournee[] = [
      {
        id: 't1',
        dateDebut: '2025-11-20T08:00:00Z',
        dateFin: '2025-11-20T16:00:00Z',
        chefEquipeId: 'ce1',
        statut: 'PLANIFIEE',
        etapes: [{ vergerId: 'v1', ordre: 1 }],
      },
    ];

    it('retourne les vergers non affectÃ©s sur le crÃ©neau', () => {
      const libres = vergersDisponibles(
        vergers,
        tournees,
        { dateDebut: '2025-11-21T08:00:00Z', dateFin: '2025-11-21T16:00:00Z' },
      );
      expect(libres.map((v) => v.id).sort()).toEqual(['v1', 'v2']);
    });

    it('exclut le verger dÃ©jÃ  dans une tournÃ©e chevauchante', () => {
      const libres = vergersDisponibles(
        vergers,
        tournees,
        { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
      );
      expect(libres.map((v) => v.id)).toEqual(['v2']);
    });

    it('n\'exclut pas si la tournÃ©e est ANNULEE', () => {
      const libres = vergersDisponibles(
        vergers,
        [{ ...tournees[0], statut: 'ANNULEE' }],
        { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
      );
      expect(libres.map((v) => v.id).sort()).toEqual(['v1', 'v2']);
    });

    it('ignore la tournÃ©e exclue via options.ignorerTourneeId', () => {
      const libres = vergersDisponibles(
        vergers,
        tournees,
        { dateDebut: '2025-11-20T10:00:00Z', dateFin: '2025-11-20T14:00:00Z' },
        { ignorerTourneeId: 't1' },
      );
      expect(libres.map((v) => v.id).sort()).toEqual(['v1', 'v2']);
    });

    it('retourne [] si crÃ©neau invalide', () => {
      expect(
        vergersDisponibles(
          vergers,
          tournees,
          { dateDebut: '2025-11-20T16:00:00Z', dateFin: '2025-11-20T08:00:00Z' },
        ),
      ).toEqual([]);
    });
  });
});
