/**
 * Client HTTP unique (Axios).
 *
 * Les fichiers de domaine (`api/vergers.ts`, etc.) ne décrivent plus que des
 * points d'entrée. Tout ce qui est transverse vit ici : URL de base, jeton,
 * sérialisation JSON, réponse 204, et lecture typée des erreurs.
 *
 * Deux intercepteurs :
 *  - requête  : ajoute `Authorization: Bearer <jeton>` quand un jeton existe
 *               (y compris au démarrage, avant la première mise à jour React),
 *               et refuse toute requête après expiration ou 401 ;
 *  - réponse  : mappe toute erreur en `ErreurApi` et signale les 401 pour que
 *               le provider de session déconnecte et redirige vers /login.
 */

import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

const BASE = '/api';

/** Cle du jeton Google dans sessionStorage (partagee avec le module auth). */
export const CLE_JETON_GOOGLE = 'oliveconnect_jeton_google';

export class ErreurApi extends Error {
  readonly statut: number;
  readonly chemin: string;
  readonly corps: unknown;

  constructor(statut: number, message: string, chemin: string, corps?: unknown) {
    super(message);
    this.name = 'ErreurApi';
    this.statut = statut;
    this.chemin = chemin;
    this.corps = corps;
  }
}

let jeton: string | null = null;
/** Vrai apres un 401 ou un jeton expire : arrete les polls et les retries. */
let sessionExpiree = false;

/**
 * Point d'injection du jeton OIDC. Un jeton non nul reinitialise l'etat
 * d'expiration (reconnexion). Sans jeton, aucun en-tete Authorization.
 */
export function definirJeton(valeur: string | null): void {
  jeton = valeur;
  // Reconnexion (jeton) ou deconnexion explicite (null) : nouvel etat, on
  // autorise de nouveau les requetes. Le garde-fou 401 reste actif jusqu'a
  // cet appel, le temps que le provider redirige vers /login.
  sessionExpiree = false;
}

/** Jeton courant (utile aux tests). */
export function lireJeton(): string | null {
  return jeton;
}

/** Vrai tant qu'aucun jeton valide n'est disponible (pour les hooks React). */
export function sessionEstExpiree(): boolean {
  return sessionExpiree;
}

/**
 * Construit une query string en ignorant les valeurs absentes ou vides.
 * `0` et `false` sont conservés : ce sont des valeurs légitimes.
 */
export function chaineDeRequete<T extends object>(parametres?: T): string {
  if (!parametres) return '';

  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur === undefined || valeur === null || valeur === '') continue;
    recherche.set(cle, String(valeur));
  }

  const requete = recherche.toString();
  return requete ? `?${requete}` : '';
}

type GestionnaireExpiration = () => void;

/**
 * Tous les abonnés à l'expiration de session (main.tsx vide le cache React
 * Query, SessionProvider déconnecte...). Un Set : plusieurs abonnements
 * coexistent, aucun n'écrase les autres (audit C2).
 */
const ABONNES_EXPIRATION = new Set<GestionnaireExpiration>();

/**
 * Branche la réaction à un 401 (déconnexion + redirection côté SessionProvider).
 * Retourne la fonction de désabonnement.
 */
export function surExpirationSession(gestionnaire: GestionnaireExpiration): () => void {
  ABONNES_EXPIRATION.add(gestionnaire);
  return () => {
    ABONNES_EXPIRATION.delete(gestionnaire);
  };
}

/**
 * Expiration locale d'un JWT Google (decodage sans verification : le backend
 * reste seul responsable de la signature). Retourne vrai si le jeton connu est
 * deja expire, faux s'il est lisible et encore valide ou non decodable.
 */
function estJetonExpire(token: string): boolean {
  const parties = token.split('.');
  if (parties.length !== 3) return false; // jeton de test ou non-JWT : laisse le backend trancher
  try {
    const base64 = parties[1].replace(/-/g, '+').replace(/_/g, '/');
    const charge = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as {
      exp?: number;
    };
    return typeof charge.exp === 'number' && charge.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

function declencherExpiration(): void {
  jeton = null;
  sessionExpiree = true;
  for (const abonne of ABONNES_EXPIRATION) abonne();
}

/** Délai maximal d'attente d'une réponse du backend (audit C2 : pas de requête suspendue à l'infini). */
const DELAI_ATTENTE_MS = 15_000;

const instance = axios.create({
  baseURL: BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: DELAI_ATTENTE_MS,
});

instance.interceptors.request.use((config) => {
  if (sessionExpiree) {
    return Promise.reject(new ErreurApi(401, 'Session expiree', config.url ?? ''));
  }

  // Source de verite : le module, puis sessionStorage au demarrage (avant le
  // premier effet React). Aucun jeton n'est ecrit ni logge ici.
  const token = jeton ?? lireJetonDepuisStockage();
  if (token) {
    if (estJetonExpire(token)) {
      declencherExpiration();
      return Promise.reject(new ErreurApi(401, 'Jeton Google expire', config.url ?? ''));
    }
    jeton = token;
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  // Mode mock (MSW) : on transmet l'email et le rôle pour que les handlers
  // puissent filtrer par rôle (ex. agriculteur = ses vergers seulement).
  // Ces headers ne sont lus que par les mocks, jamais par le vrai backend.
  const estModeMock = import.meta.env.VITE_ENABLE_MOCKS === 'true' && import.meta.env.VITE_AUTH_MODE === 'mock';
  if (estModeMock && typeof window !== 'undefined') {
    const email = window.sessionStorage.getItem('oliveconnect_mock_user_email');
    const role = window.sessionStorage.getItem('oliveconnect_mock_user_role');
    if (email) config.headers.set('x-mock-user-email', email);
    if (role) config.headers.set('x-mock-role', role);

    // Au premier rendu, l'effet du SessionProvider n'a pas encore rempli le
    // sessionStorage : on relit la session persistée pour éviter un 403
    // transitoire sur les routes d'administration.
    if (!email || !role) {
      try {
        const brut = window.localStorage.getItem('oliveconnect_session');
        const session = brut
          ? (JSON.parse(brut) as { user?: { email?: string; roles?: string[] } })
          : null;
        if (!email && session?.user?.email) {
          config.headers.set('x-mock-user-email', session.user.email);
        }
        if (!role && session?.user?.roles?.[0]) {
          config.headers.set('x-mock-role', session.user.roles[0].toUpperCase());
        }
      } catch {
        // Session illisible : les handlers répondront 403, comme le backend.
      }
    }
  }

  return config;
});

instance.interceptors.response.use(
  (reponse) => reponse,
  (erreur: AxiosError | ErreurApi) => {
    // Rejet synthetise par l'intercepteur de requete (jeton expire / session
    // terminee) : il ne doit pas etre re-encapsule avec un statut 0.
    if (erreur instanceof ErreurApi) return Promise.reject(erreur);

    const statut = erreur.response?.status ?? 0;
    const corps = erreur.response?.data ?? null;
    const message =
      messageDe(corps) ??
      (erreur.code === 'ECONNABORTED'
        ? 'Le serveur n\u2019a pas répondu dans le délai (15 s)'
        : erreur.message ?? `HTTP ${statut}`);

    if (statut === 401) {
      // Arrete immediatement polls/retries et vide le jeton cote client.
      declencherExpiration();
    }

    return Promise.reject(new ErreurApi(statut, message, erreur.config?.url ?? '', corps));
  },
);

function lireJetonDepuisStockage(): string | null {
  try {
    return sessionStorage.getItem(CLE_JETON_GOOGLE);
  } catch {
    return null;
  }
}

function messageDe(corps: unknown): string | null {
  if (corps && typeof corps === 'object') {
    const { message, detail } = corps as { message?: unknown; detail?: unknown };
    if (typeof message === 'string' && message.trim()) return message;
    if (typeof detail === 'string' && detail.trim()) return detail;
  }
  return null;
}

async function envoyer<T>(config: AxiosRequestConfig): Promise<T> {
  const reponse = await instance.request<T>(config);
  if (reponse.status === 204) return undefined as T;
  return reponse.data;
}

export const clientHttp = {
  get: <T>(chemin: string, parametres?: object, signal?: AbortSignal) =>
    envoyer<T>({ method: 'GET', url: `${chemin}${chaineDeRequete(parametres)}`, signal }),

  post: <T>(chemin: string, corps?: unknown) =>
    envoyer<T>({ method: 'POST', url: chemin, data: corps ?? {} }),

  put: <T>(chemin: string, corps: unknown) => envoyer<T>({ method: 'PUT', url: chemin, data: corps }),

  patch: <T>(chemin: string, corps: unknown) =>
    envoyer<T>({ method: 'PATCH', url: chemin, data: corps }),

  supprimer: <T = void>(chemin: string) => envoyer<T>({ method: 'DELETE', url: chemin }),
};
