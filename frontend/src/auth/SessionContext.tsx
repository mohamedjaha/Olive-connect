import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  createSessionAdapter,
  type IdentifiantsConnexion,
  type ModeAuth,
  type Session,
  type SessionAdapter,
  type User,
} from './session';
import { normaliserRole, type Role } from './roles';
import { definirJeton, surExpirationSession } from '@/api/client';

interface SessionContextValue {
  session: Session | null;
  user: User | null;
  /** Rôle normalisé de l'utilisateur (`VISITEUR` par défaut). */
  role: Role;
  /** `false` tant que le profil n'existe pas dans la collection `users`. */
  profilComplet: boolean;
  /** Mode d'authentification actif, pour choisir le formulaire affiché. */
  mode: ModeAuth;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifiants?: IdentifiantsConnexion) => Promise<void>;
  /** Mode Google : consomme le jeton d'identité renvoyé par le bouton. */
  connecterAvecJeton: (jeton: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Recharge le profil et le rôle depuis l'API. */
  rafraichirProfil: () => Promise<void>;
  hasRole: (role: string) => boolean;
  canAccessVerger: (vergerId: string) => boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

let adapterInstance: SessionAdapter | null = null;

function getAdapter(): SessionAdapter {
  if (!adapterInstance) {
    adapterInstance = createSessionAdapter();
  }
  return adapterInstance;
}

interface SessionProviderProps {
  children: ReactNode;
  /** Adapter imposé (tests) : évite de dépendre de la configuration Vite. */
  adapter?: SessionAdapter;
}

export function SessionProvider({ children, adapter: adapterImpose }: SessionProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const adapter = adapterImpose ?? getAdapter();
  const queryClient = useQueryClient();

  // Audit C2 : le cache React Query ne doit jamais survivre à un changement
  // d'identité. On vide dès que l'email connecté change (connexion, changement
  // de compte Google, déconnexion -> null).
  const emailPrecedent = useRef<string | null>(null);
  useEffect(() => {
    const email = session?.user?.email ?? null;
    if (email !== emailPrecedent.current) {
      emailPrecedent.current = email;
      queryClient.clear();
    }
  }, [session?.user?.email, queryClient]);

  useEffect(() => {
    let mounted = true;

    adapter.init().then(() => {
      if (!mounted) return;
      setSession(adapter.getSession());
      setIsLoading(false);
    });

    const unsubscribe = adapter.onChange((nouvelleSession) => {
      if (mounted) {
        setSession(nouvelleSession);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [adapter]);

  // Le jeton de session alimente l'intercepteur Axios (Authorization: Bearer).
  useEffect(() => {
    definirJeton(session?.accessToken ?? null);

    // En mode mock, on stocke l'email et le rôle pour les headers MSW (x-mock-user-email, x-mock-role)
    if (adapter.mode === 'mock' && typeof window !== 'undefined') {
      if (session?.user) {
        window.sessionStorage.setItem('oliveconnect_mock_user_email', session.user.email);
        const role = normaliserRole(session.user.roles[0]);
        window.sessionStorage.setItem('oliveconnect_mock_user_role', role);
      } else {
        window.sessionStorage.removeItem('oliveconnect_mock_user_email');
        window.sessionStorage.removeItem('oliveconnect_mock_user_role');
      }
    }
  }, [session?.accessToken, session?.user?.email, session?.user?.roles, adapter.mode]);

  // Un 401 côté API : deconnecte puis redirige vers la connexion. Le cache
  // React Query est vide par le branchement de main.tsx (401) et par les
  // effets ci-dessus (changement d'identité, logout).
  useEffect(
    () =>
      surExpirationSession(() => {
        // Mode démonstration : le jeton « mock » n'est pas valide pour le
        // backend. Un 401 vient forcément d'une route non mockée relayée au
        // serveur : on ne déconnecte pas, sinon la page se vide toute seule.
        if (adapter.mode === 'mock') return;

        void adapter.logout();
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.assign('/login');
        }
      }),
    [adapter],
  );

  const login = async (identifiants?: IdentifiantsConnexion) => {
    await adapter.login(identifiants);
  };

  const connecterAvecJeton = async (jeton: string) => {
    if (!adapter.connecterAvecJeton) {
      throw new Error("La connexion Google n'est pas disponible dans ce mode");
    }
    await adapter.connecterAvecJeton(jeton);
  };

  const logout = async () => {
    await adapter.logout();
    // Le cache ne doit jamais contenir de données d'un compte déconnecté.
    queryClient.clear();
  };

  const rafraichirProfil = async () => {
    await adapter.refresh();
  };

  const hasRole = (role: string): boolean => {
    return adapter.hasRole(role);
  };

  const canAccessVerger = (vergerId: string): boolean => {
    return adapter.canAccessVerger(vergerId);
  };

  const role = normaliserRole(session?.user?.roles[0]);

  const value: SessionContextValue = {
    session,
    user: session?.user ?? null,
    role,
    profilComplet: session?.profilComplet ?? false,
    mode: adapter.mode,
    isLoading,
    isAuthenticated: !!session?.user,
    login,
    connecterAvecJeton,
    logout,
    rafraichirProfil,
    hasRole,
    canAccessVerger,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}

/**
 * Autorise les requetes authentifiees : ni chargement initial, ni absence de
 * session, ni profil incomplet. Sans provider (tests unitaires, storybooks),
 * on conserve le comportement historique pour ne pas casser les rendus isolés.
 * Toutes les queries backend doivent passer par ce garde-fou.
 */
export function useApiPrete(): boolean {
  const context = useContext(SessionContext);
  if (!context) return true;
  return !context.isLoading && context.isAuthenticated && context.profilComplet;
}

/**
 * Hook pour vérifier l'accès à une route selon les rôles.
 * Retourne true si l'utilisateur a au moins un des rôles requis.
 */
export function useRoleAccess(allowedRoles: string[]): boolean {
  const { user, isLoading } = useSession();
  if (isLoading) return false;
  if (!user) return false;
  const roles = user.roles.map((role) => normaliserRole(role));
  return allowedRoles.some((role) => roles.includes(normaliserRole(role)));
}

/**
 * Hook pour l'accès à un verger spécifique.
 */
export function useVergerAccess(vergerId: string): boolean {
  const { canAccessVerger, isLoading } = useSession();
  if (isLoading) return false;
  return canAccessVerger(vergerId);
}
