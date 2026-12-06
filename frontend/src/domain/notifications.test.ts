import { describe, expect, it } from 'vitest';
import {
  LIBELLE_TYPE_NOTIFICATION,
  ROUTE_TYPE_NOTIFICATION,
  libelleNotification,
  routeNotification,
} from './notifications';
import type { TypeNotification } from '@/types/notification';

const TYPES: TypeNotification[] = [
  'COLLECTE_PLANIFIEE',
  'DEMANDE_CREEE',
  'ALERTE_CREEE',
  'TOURNEE_CREEE',
  'AVANCEMENT_RECOLTE',
  'TOURNEE_AFFECTEE',
  'RECEPTION_CONFIRMEE',
  'RECEPTION_A_TRAITER',
];

describe('routeNotification', () => {
  it('couvre chaque type de notification', () => {
    for (const type of TYPES) {
      expect(ROUTE_TYPE_NOTIFICATION[type]).toMatch(/^\//);
      expect(routeNotification(type)).toBe(ROUTE_TYPE_NOTIFICATION[type]);
    }
  });

  it("ouvre l'écran du module concerné", () => {
    expect(routeNotification('COLLECTE_PLANIFIEE')).toBe('/recoltes');
    expect(routeNotification('ALERTE_CREEE')).toBe('/alertes');
    expect(routeNotification('TOURNEE_AFFECTEE')).toBe('/tournees');
    expect(routeNotification('RECEPTION_CONFIRMEE')).toBe('/pressoirs');
    expect(routeNotification('RECEPTION_CONFIRMEE', 'abc', 'AGRICULTEUR')).toBe('/tournees');
    expect(routeNotification('RECEPTION_A_TRAITER')).toBe('/receptions');
    expect(routeNotification('RECEPTION_A_TRAITER', 'abc')).toBe('/receptions?reception=abc');
  });
});

describe('libelleNotification', () => {
  it('donne un libellé à chaque type', () => {
    for (const type of TYPES) {
      expect(LIBELLE_TYPE_NOTIFICATION[type]).toBeTruthy();
      expect(libelleNotification(type)).toBe(LIBELLE_TYPE_NOTIFICATION[type]);
    }
  });
});
