import { isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import { router } from './index';

describe('Accès aux sections de l’administration', () => {
  it('permet à un administrateur de consulter tous les modules demandés', () => {
    const routes = router.routes.find(({ path }) => path === '/')?.children ?? [];
    for (const path of ['carte', 'vergers', 'vergers/:id', 'alertes', 'tournees', 'ressources',
      'pressoirs', 'receptions', 'intranet', 'admin']) {
      const element = routes.find((route) => route.path === path)?.element;
      expect(isValidElement(element), path).toBe(true);
      if (isValidElement<{ allowedRoles?: string[] }>(element) && path !== 'carte') {
        expect(element.props.allowedRoles, path).toContain('ADMIN');
      }
    }
  });
});
