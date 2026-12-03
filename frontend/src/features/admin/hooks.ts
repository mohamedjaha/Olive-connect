import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { utilisateursApi } from '@/api/utilisateurs';
import { importsApi } from '@/api/imports';
import type { Role } from '@/auth/roles';

/** Liste des comptes (réservée à l'administrateur). */
export function useUtilisateurs() {
  return useQuery({
    queryKey: ['utilisateurs'],
    queryFn: () => utilisateursApi.lister(),
    placeholderData: (precedent) => precedent,
  });
}

export function useChangerRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      utilisateursApi.attribuerRole(id, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['utilisateurs'] }),
  });
}

export function useChangerActif() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, actif }: { id: string; actif: boolean }) =>
      utilisateursApi.changerActif(id, actif),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['utilisateurs'] }),
  });
}

/** Dernier bilan d'import ; `null` si aucun import n'a encore tourné. */
export function useStatutImport() {
  return useQuery({
    queryKey: ['imports', 'statut'],
    queryFn: () => importsApi.statut(),
  });
}

export function useExecuterImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => importsApi.executer(),
    onSuccess: (resultat) => qc.setQueryData(['imports', 'statut'], resultat),
  });
}
