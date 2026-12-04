import { describe, expect, it } from 'vitest';
import {
  formaterKgHa,
  formaterIndication,
  filtresVersApi,
  periodeCarte,
  apiVersDateLocale,
  popupPrive,
  popupPublic,
} from './carte';
import type { CarteVergerPrive, CarteVergerPublic, RendementPrive, RendementPublic } from '@/types/carte';

function rendementPrive(partiel: Partial<RendementPrive> = {}): RendementPrive {
  return {
    kgHa: 4200,
    quantiteRecolteeKg: 52500,
    source: 'RECOLTES_TERMINEES',
    debut: '2025-01-01T00:00:00Z',
    fin: '2025-12-31T23:59:59Z',
    conventionDate: 'ANNEE_CIVILE_UTC',
    indication: '2025',
    ...partiel,
  };
}

function rendementPublic(partiel: Partial<RendementPublic> = {}): RendementPublic {
  return {
    kgHa: 4200,
    indication: '2025',
    debut: '2025-01-01T00:00:00Z',
    fin: '2025-12-31T23:59:59Z',
    ...partiel,
  };
}

function vergerPrive(partiel: Partial<CarteVergerPrive> = {}): CarteVergerPrive {
  return {
    id: 'v1',
    nom: 'Verger Nord',
    superficieHa: 12.5,
    variete: 'CHETOUI',
    localisation: { longitude: 10.76, latitude: 34.74 },
    statut: 'PLANIFIE',
    maturite: 85,
    sourceMaturite: 'SATELLITE',
    dateMaturite: '2026-11-15T00:00:00Z',
    estProprietaire: true,
    rendement: rendementPrive(),
    ...partiel,
  };
}

function vergerPublic(partiel: Partial<CarteVergerPublic> = {}): CarteVergerPublic {
  return {
    id: 'v1',
    nom: 'Verger Nord',
    variete: 'CHETOUI',
    localisation: { longitude: 10.76, latitude: 34.74 },
    statut: 'PLANIFIE',
    maturite: 85,
    rendement: rendementPublic(),
    ...partiel,
  };
}

describe('formaterKgHa', () => {
  it('formate avec séparateur de milliers', () => {
    // Intl.NumberFormat('fr-FR') utilise un espace insécable étroit (U+202F)
    expect(formaterKgHa(4200)).toBe('4\u202F200 kg/ha');
    expect(formaterKgHa(12500)).toBe('12\u202F500 kg/ha');
  });

  it('affiche « non renseignée » pour valeur manquante', () => {
    expect(formaterKgHa(null)).toBe('non renseignée');
    expect(formaterKgHa(undefined)).toBe('non renseignée');
    expect(formaterKgHa(NaN)).toBe('non renseignée');
  });
});

describe('formaterIndication', () => {
  it('retourne l\'indication fournie', () => {
    expect(formaterIndication(rendementPrive({ indication: 'Campagne 2025' }))).toBe('Campagne 2025');
  });

  it('construit années depuis debut/fin', () => {
    // Utiliser des dates qui ne traversent pas la frontière d'année en heure locale
    expect(formaterIndication(rendementPrive({ debut: '2025-06-01T00:00:00Z', fin: '2025-06-30T23:59:59Z', indication: 'non renseignée' }))).toBe('2025');
    expect(formaterIndication(rendementPrive({ debut: '2024-06-01T00:00:00Z', fin: '2025-06-30T23:59:59Z', indication: 'non renseignée' }))).toBe('2024-2025');
  });

  it('retourne — si null', () => {
    expect(formaterIndication(null)).toBe('—');
  });
});

describe('filtresVersApi', () => {
  it('convertit Date locale en ISO UTC', () => {
    const d = new Date('2025-06-15T00:00:00');
    const f = new Date('2025-12-31T23:59:59');
    const res = filtresVersApi(d, f);
    expect(res.debut).toBe(d.toISOString());
    expect(res.fin).toBe(f.toISOString());
  });

  it('gère valeurs manquantes', () => {
    expect(filtresVersApi(undefined, undefined)).toEqual({});
    expect(filtresVersApi(new Date('2025-01-01'), undefined)).toEqual({ debut: '2025-01-01T00:00:00.000Z' });
  });
});

describe('periodeCarte (contrat CarteService.periode)', () => {
  it('aucune date : pas de filtre', () => {
    expect(periodeCarte()).toEqual({});
  });

  it('une seule date : erreur, jamais de 400 du backend', () => {
    expect(periodeCarte('2025-06-15', undefined)).toHaveProperty('erreur');
    expect(periodeCarte(undefined, '2025-06-15')).toHaveProperty('erreur');
  });

  it('meme jour : valide (fin etendue a la fin de journee)', () => {
    const res = periodeCarte('2025-06-15', '2025-06-15');
    expect(res.erreur).toBeUndefined();
    expect(res.debut).toBe('2025-06-15T00:00:00.000Z');
    expect(res.fin).toBe('2025-06-15T23:59:59.999Z');
  });

  it('debut apres fin : erreur', () => {
    expect(periodeCarte('2025-07-01', '2025-06-15')).toHaveProperty('erreur');
  });

  it('periode valide : ISO UTC complet', () => {
    const res = periodeCarte('2025-06-01', '2025-06-30');
    expect(res.erreur).toBeUndefined();
    expect(res.debut).toBe('2025-06-01T00:00:00.000Z');
    expect(res.fin).toBe('2025-06-30T23:59:59.999Z');
  });
});

describe('apiVersDateLocale', () => {
  it('convertit ISO UTC en YYYY-MM-DD local', () => {
    expect(apiVersDateLocale('2025-06-15T12:00:00Z')).toBe('2025-06-15');
  });

  it('retourne chaîne vide si invalide', () => {
    expect(apiVersDateLocale('')).toBe('');
    expect(apiVersDateLocale(null)).toBe('');
    expect(apiVersDateLocale('invalide')).toBe('');
  });
});

describe('popupPrive', () => {
  it('contient les champs privés (surface, propriétaire via estProprietaire non affiché mais rendement complet)', () => {
    const html = popupPrive(vergerPrive());
    expect(html).toContain('Verger Nord');
    expect(html).toContain('CHETOUI');
    expect(html).toContain('12.5 ha');
    expect(html).toContain('4\u202F200 kg/ha');
  });

  it('affiche « non renseignée » si surface manquante', () => {
    const html = popupPrive(vergerPrive({ superficieHa: null }));
    expect(html).toContain('non renseignée');
  });
});

describe('popupPublic', () => {
  it('ne contient PAS la surface', () => {
    const html = popupPublic(vergerPublic());
    // Le popup public ne doit pas afficher le champ "Surface : X ha"
    expect(html).not.toContain('Surface');
  });

  it('contient les champs publics', () => {
    const html = popupPublic(vergerPublic());
    expect(html).toContain('Verger Nord');
    expect(html).toContain('CHETOUI');
    expect(html).toContain('4\u202F200 kg/ha');
  });
});