import { describe, expect, it } from 'vitest';
import { versIsoUtc } from './dates';

describe('versIsoUtc (contrat Instant.parse du backend)', () => {
  it('convertit une valeur datetime-local en ISO-8601 UTC', () => {
    // Fuseau de la machine de test : la conversion passe par Date, donc
    // le resultat doit TOUJOURS finir par Z.
    const iso = versIsoUtc('2026-12-10T08:30');
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('convertit une valeur avec secondes', () => {
    const iso = versIsoUtc('2026-12-10T08:30:15');
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('rejette une valeur non convertible', () => {
    expect(() => versIsoUtc('pas-une-date')).toThrow('Date invalide');
  });
});
