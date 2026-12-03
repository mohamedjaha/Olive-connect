import { useQuery } from '@tanstack/react-query';
import { carteApi } from '@/api/carte';
import { filtresVersApi } from '@/domain/carte';
import { useRoleAccess } from '@/auth/SessionContext';
import type { CarteFiltres } from '@/types/carte';

/**
 * Hooks React Query pour la carte (M8).
 *
 * - `useCarteVergeres` : données privées (rôles requis), filtres date optionnels
 * - `useCartePublic` : données publiques, cache plus long
 * - `useRendement` : détail rendement d'un verger (privé)
 */

/** Vergers carte privée (ADMIN, RESPONSABLE_COLLECTE, AGRICULTEUR). */
export function useCarteVergeres(filtres?: CarteFiltres) {
  const peutLirePrive = useRoleAccess(['ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR']);
  const params = filtresVersApi(filtres?.debut as any, filtres?.fin as any);

  return useQuery({
    queryKey: ['carte', 'prive', params.debut ?? '', params.fin ?? ''],
    queryFn: () => carteApi.lister(params),
    enabled: peutLirePrive,
    placeholderData: (prev) => prev,
  });
}

/** Vergers carte publique (tout le monde, permitAll). */
export function useCartePublic() {
  return useQuery({
    queryKey: ['carte', 'public'],
    queryFn: () => carteApi.listerPublic(),
    staleTime: 5 * 60_000, // 5 min cache public
    gcTime: 10 * 60_000,
  });
}

/** Rendement détaillé d'un verger (privé). */
export function useRendement(id: string, filtres?: CarteFiltres) {
  const peutLirePrive = useRoleAccess(['ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR']);
  const params = filtresVersApi(filtres?.debut as any, filtres?.fin as any);

  return useQuery({
    queryKey: ['carte', 'rendement', id, params.debut ?? '', params.fin ?? ''],
    queryFn: () => carteApi.rendement(id, params),
    enabled: !!id && peutLirePrive,
    placeholderData: (prev) => prev,
  });
}