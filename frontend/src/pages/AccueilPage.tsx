import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Factory,
  HeartPulse,
  MapPin,
  TreePine,
  Truck,
  UploadCloud,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useSession } from '@/auth/SessionContext';
import { libelleRole, normaliserRole } from '@/auth/roles';
import { clientHttp, ErreurApi } from '@/api/client';
import { importsApi, statutImport } from '@/api/imports';
import { pressoirsApi } from '@/api/pressoirs';
import { useNotifications } from '@/features/notifications/hooks';
import type { Tournee } from '@/types/tournee';

/**
 * Tableau de bord d'accueil (M10) : première page après connexion.
 *
 * Chiffres réels de la base, accès rapides limités au rôle, état du système.
 * Aucun endpoint nouveau : tout vient des API des jalons M1 à M9. Les
 * compteurs hors périmètre du rôle renvoient 403 : ils s'affichent « — ».
 */

const LIENS: Array<{
  nom: string;
  href: string;
  icone: typeof Users;
  roles: string[] | null;
}> = [
  { nom: 'Carte', href: '/carte', icone: MapPin, roles: null },
  { nom: 'Vergers', href: '/vergers', icone: TreePine, roles: ['AGRICULTEUR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { nom: 'Alertes', href: '/alertes', icone: AlertTriangle, roles: ['AGRICULTEUR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { nom: 'Tournées', href: '/tournees', icone: ClipboardList, roles: ['RESPONSABLE_COLLECTE', 'ADMIN'] },
  { nom: 'Ressources', href: '/ressources', icone: Truck, roles: ['RESPONSABLE_LOGISTIQUE', 'ADMIN'] },
  { nom: 'Pressoirs', href: '/pressoirs', icone: Factory, roles: ['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { nom: 'Réceptions', href: '/receptions', icone: ClipboardCheck, roles: ['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { nom: 'Intranet', href: '/intranet', icone: Building2, roles: ['ADMIN', 'RESPONSABLE_COLLECTE'] },
  { nom: 'Administration', href: '/admin', icone: Users, roles: ['ADMIN'] },
];

/** Requête tolérante : 403/404 (endpoint hors rôle) → `null`, pas d'erreur. */
function useCompteurTolerant<T>(
  cle: string[],
  appel: () => Promise<T>,
  extraire: (donnees: T) => number | null,
) {
  return useQuery({
    queryKey: cle,
    queryFn: async (): Promise<T | null> => {
      try {
        return await appel();
      } catch (erreur) {
        if (erreur instanceof ErreurApi && (erreur.statut === 403 || erreur.statut === 404)) {
          return null;
        }
        throw erreur;
      }
    },
    retry: false,
    staleTime: 30_000,
    select: (donnees: T | null) =>
      donnees === null ? null : extraire(donnees),
  });
}

/** Santé du backend, via /actuator (hors préfixe /api) : fetch direct. */
function useSanteBackend() {
  return useQuery({
    queryKey: ['sante-backend'],
    queryFn: async () => {
      const reponse = await fetch('/actuator/health');
      if (!reponse.ok) return false;
      const corps = (await reponse.json()) as { status?: string };
      return corps.status === 'UP';
    },
    retry: false,
    refetchInterval: 60_000,
  });
}

function CarteCompteur(props: {
  libelle: string;
  valeur: number | null | undefined;
  charge: boolean;
}) {
  const { libelle, valeur, charge } = props;
  return (
    <div
      className="rounded-xl px-4 py-5 text-center"
      style={{ background: 'var(--color-paper-2)', border: '1px solid', borderColor: 'var(--color-rule)' }}
    >
      <p
        className="text-3xl font-bold"
        style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}
      >
        {charge ? '…' : valeur ?? '—'}
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
        {libelle}
      </p>
    </div>
  );
}

export function AccueilPage() {
  const { user, role } = useSession();
  const roleNormalise = normaliserRole(role);
  const estAdmin = roleNormalise === 'ADMIN';

  const notifications = useNotifications();
  const sante = useSanteBackend();

  const vergers = useCompteurTolerant(
    ['accueil', 'vergers'],
    () => clientHttp.get<{ totalElements?: number; content?: unknown[] }>('/vergers', { size: 1 }),
    (d) => d.totalElements ?? (Array.isArray(d.content) ? d.content.length : null),
  );
  const pressoirs = useCompteurTolerant(
    ['accueil', 'pressoirs'],
    () => pressoirsApi.list(),
    (d) => (Array.isArray(d) ? d.length : null),
  );
  const ressources = useCompteurTolerant(
    ['accueil', 'ressources'],
    () => clientHttp.get<{ content?: unknown[] }>('/ressources', { size: 1 }),
    (d) => (Array.isArray(d.content) ? d.content.length : null),
  );
  const tournees = useCompteurTolerant(
    ['accueil', 'tournees'],
    () => clientHttp.get<{ content?: Tournee[] }>('/tournees', { size: 200 }),
    (d) =>
      Array.isArray(d.content)
        ? d.content.filter((t) => t.statut === 'PLANIFIEE' || t.statut === 'EN_COURS').length
        : null,
  );
  const utilisateurs = useCompteurTolerant(
    ['accueil', 'utilisateurs'],
    () => clientHttp.get<unknown[]>('/users'),
    (d) => (Array.isArray(d) ? d.length : null),
  );
  const dernierImport = useQuery({
    queryKey: ['accueil', 'import'],
    queryFn: () => importsApi.statut(),
    retry: false,
    staleTime: 30_000,
  });

  const liens = LIENS.filter(
    (lien) => lien.roles === null || lien.roles.includes(roleNormalise),
  );
  const notificationsRecentes = (notifications.data ?? []).slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Bandeau d'accueil */}
      <div
        className="rounded-2xl p-6"
        style={{ background: 'var(--color-paper-2)', border: '1px solid', borderColor: 'var(--color-rule)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold"
              style={{
                color: 'var(--color-ink)',
                fontFamily: 'var(--font-display)',
                letterSpacing: 'var(--tracking-display)',
              }}
            >
              Bienvenue, {user?.nom ?? 'utilisateur'}
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
              Votre rôle : <Badge variant="accent">{libelleRole(roleNormalise)}</Badge>
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-muted)' }}>
            <HeartPulse
              className="w-4 h-4"
              aria-hidden="true"
              style={{ color: sante.data ? '#2e7d32' : 'var(--color-error)' }}
            />
            <span>Backend {sante.data ? 'en ligne' : sante.isLoading ? '…' : 'hors ligne'}</span>
          </div>
        </div>
      </div>

      {/* Compteurs réels */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <CarteCompteur libelle="Vergers" valeur={vergers.data ?? null} charge={vergers.isLoading} />
        <CarteCompteur libelle="Pressoirs" valeur={pressoirs.data ?? null} charge={pressoirs.isLoading} />
        <CarteCompteur libelle="Équipements" valeur={ressources.data ?? null} charge={ressources.isLoading} />
        <CarteCompteur
          libelle="Tournées actives"
          valeur={tournees.data ?? null}
          charge={tournees.isLoading}
        />
        {estAdmin ? (
          <CarteCompteur
            libelle="Utilisateurs"
            valeur={utilisateurs.data ?? null}
            charge={utilisateurs.isLoading}
          />
        ) : (
          <CarteCompteur
            libelle="Notifications non lues"
            valeur={notifications.data?.length ?? null}
            charge={notifications.isLoading}
          />
        )}
      </div>

      {/* Accès rapides */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Accès rapides</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {liens.map(({ nom, href, icone: Icone }) => (
            <Link
              key={href}
              to={href}
              className="flex flex-col items-center gap-2 rounded-xl px-3 py-4 text-center text-sm font-medium transition-colors"
              style={{
                background: 'var(--color-paper-2)',
                border: '1px solid',
                borderColor: 'var(--color-rule)',
                color: 'var(--color-ink)',
              }}
            >
              <Icone className="w-5 h-5" aria-hidden="true" style={{ color: 'var(--color-accent)' }} />
              {nom}
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Notifications récentes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>Notifications récentes</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {notifications.isLoading && (
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Chargement…
              </p>
            )}
            {!notifications.isLoading && notificationsRecentes.length === 0 && (
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Aucune notification pour le moment.
              </p>
            )}
            {notificationsRecentes.map((n) => (
              <div
                key={n.id}
                className="rounded-lg px-3 py-2 text-sm"
                style={{ background: 'var(--color-paper-2)' }}
              >
                <p style={{ color: 'var(--color-ink)' }}>{n.message}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                  {new Date(n.dateCreation).toLocaleString('fr-FR')}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Système / dernier import (ADMIN) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
              <span>Système</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p style={{ color: 'var(--color-muted)' }}>
              Backend : {sante.data ? 'opérationnel' : sante.isLoading ? 'vérification…' : 'indisponible'}
            </p>
            {estAdmin && (
              <>
                <p style={{ color: 'var(--color-muted)' }}>
                  Dernier import :{' '}
                  {dernierImport.isLoading
                    ? 'vérification…'
                    : dernierImport.data
                      ? `${statutImport(dernierImport.data)} — ${dernierImport.data.inseres} inséré(s), ${dernierImport.data.rejetes} rejeté(s)`
                      : 'aucun import exécuté'}
                </p>
                <Link
                  to="/admin"
                  className="inline-block mt-1 underline"
                  style={{ color: 'var(--color-accent)' }}
                >
                  Ouvrir l'administration
                </Link>
              </>
            )}
            <p className="text-xs pt-2" style={{ color: 'var(--color-muted)' }}>
              OliveConnect — coopérative oléicole de Sfax. Chiffres issus de la base de
              données réelle.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
