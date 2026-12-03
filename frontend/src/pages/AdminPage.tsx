import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useSession } from '@/auth/SessionContext';
import { ROLE_LABEL, ROLES, type Role } from '@/auth/roles';
import { ErreurApi } from '@/api/client';
import type { Profil } from '@/api/utilisateurs';
import { statutImport, type ErreurImport } from '@/api/imports';
import {
  useChangerActif,
  useChangerRole,
  useExecuterImport,
  useStatutImport,
  useUtilisateurs,
} from '@/features/admin/hooks';

const TAILLE_PAGE = 10;

const OPTIONS_ROLE = ROLES.map((role) => ({ value: role, label: ROLE_LABEL[role] }));

function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurApi) return erreur.message;
  return 'Action impossible pour le moment.';
}

function formaterDate(valeur: string): string {
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}

function formaterDuree(debut: string, fin: string): string {
  const duree = new Date(fin).getTime() - new Date(debut).getTime();
  if (!Number.isFinite(duree) || duree < 0) return '—';
  if (duree < 1000) return `${duree} ms`;
  return `${(duree / 1000).toFixed(1)} s`;
}

/** Onglet « Utilisateurs » : rôles et activation des comptes. */
function OngletUtilisateurs() {
  const { user } = useSession();
  const { data: utilisateurs = [], isLoading, error } = useUtilisateurs();
  const changerRole = useChangerRole();
  const changerActif = useChangerActif();

  const [recherche, setRecherche] = useState('');
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);

  const filtres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    if (!terme) return utilisateurs;
    return utilisateurs.filter(
      (u) =>
        u.nom.toLowerCase().includes(terme) ||
        u.prenom.toLowerCase().includes(terme) ||
        u.email.toLowerCase().includes(terme),
    );
  }, [utilisateurs, recherche]);

  const nombrePages = Math.max(1, Math.ceil(filtres.length / TAILLE_PAGE));
  const pageCourante = Math.min(page, nombrePages - 1);
  const visibles = filtres.slice(
    pageCourante * TAILLE_PAGE,
    (pageCourante + 1) * TAILLE_PAGE,
  );

  const appliquerRole = (profil: Profil, role: Role) => {
    if (role === profil.role) return;
    setMessage(null);
    setErreurAction(null);
    changerRole.mutate(
      { id: profil.id, role },
      {
        onSuccess: () => setMessage(`Rôle de ${profil.email} mis à jour.`),
        onError: (erreur) => setErreurAction(messageErreur(erreur)),
      },
    );
  };

  const basculerActif = (profil: Profil) => {
    setMessage(null);
    setErreurAction(null);
    changerActif.mutate(
      { id: profil.id, actif: !profil.actif },
      {
        onSuccess: (misAJour) =>
          setMessage(
            `${misAJour.email} est désormais ${misAJour.actif ? 'actif' : 'désactivé'}.`,
          ),
        onError: (erreur) => setErreurAction(messageErreur(erreur)),
      },
    );
  };

  const colonnes: TableColumn<Profil>[] = [
    {
      key: 'nom',
      header: 'Utilisateur',
      render: (profil) => (
        <div>
          <p className="font-medium" style={{ color: 'var(--color-ink)' }}>
            {profil.prenom} {profil.nom}
          </p>
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            {profil.email}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Rôle',
      width: '14rem',
      render: (profil) => {
        const enCours =
          changerRole.isPending && changerRole.variables?.id === profil.id;
        return (
          <Select
            aria-label={`Rôle de ${profil.email}`}
            options={OPTIONS_ROLE}
            value={profil.role}
            disabled={enCours}
            onChange={(e) => appliquerRole(profil, e.target.value as Role)}
          />
        );
      },
    },
    {
      key: 'statut',
      header: 'Statut',
      render: (profil) => (
        <Badge variant={profil.actif ? 'green' : 'error'}>
          {profil.actif ? 'Actif' : 'Inactif'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (profil) => {
        const estMoi = !!user?.email && profil.email.toLowerCase() === user.email.toLowerCase();
        const enCours =
          changerActif.isPending && changerActif.variables?.id === profil.id;
        return (
          <Button
            variant={profil.actif ? 'outline' : 'ghost'}
            size="sm"
            loading={enCours}
            disabled={estMoi && profil.actif}
            title={
              estMoi && profil.actif
                ? 'Un administrateur ne peut pas désactiver son propre compte'
                : undefined
            }
            onClick={() => basculerActif(profil)}
            className="whitespace-nowrap"
          >
            {profil.actif ? (
              <>
                <UserX className="w-4 h-4 mr-1" aria-hidden="true" /> Désactiver
              </>
            ) : (
              <>
                <UserCheck className="w-4 h-4 mr-1" aria-hidden="true" /> Activer
              </>
            )}
          </Button>
        );
      },
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 pb-4">
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" aria-hidden="true" />
          <span>Comptes</span>
          <span className="text-sm font-normal" style={{ color: 'var(--color-muted)' }}>
            ({utilisateurs.length})
          </span>
        </CardTitle>
        <Input
          label="Rechercher un utilisateur"
          placeholder="Nom ou email"
          value={recherche}
          onChange={(e) => {
            setRecherche(e.target.value);
            setPage(0);
          }}
          className="w-full sm:max-w-sm"
        />
      </CardHeader>

      <CardContent className="p-0">
        {message && (
          <p
            className="mx-4 mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
            role="status"
            style={{ background: 'var(--color-green-soft)', color: 'var(--color-ink)' }}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {message}
          </p>
        )}

        {erreurAction && (
          <p
            className="mx-4 mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
            role="alert"
            style={{ background: 'var(--color-accent-soft)', color: 'var(--color-ink)' }}
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            {erreurAction}
          </p>
        )}

        {error ? (
          <p className="py-12 text-center" style={{ color: 'var(--color-error)' }} role="alert">
            {messageErreur(error)}
          </p>
        ) : (
          <Table
            columns={colonnes}
            rows={visibles}
            getRowKey={(profil) => profil.id}
            caption="Liste des comptes OliveConnect"
            isLoading={isLoading}
            emptyMessage={
              recherche
                ? 'Aucun compte ne correspond à cette recherche.'
                : 'Aucun compte enregistré.'
            }
          />
        )}

        {filtres.length > TAILLE_PAGE && (
          <div
            className="flex items-center justify-between px-4 py-3 border-t"
            style={{ borderColor: 'var(--color-rule)' }}
          >
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              Page {pageCourante + 1} sur {nombrePages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pageCourante === 0}
                onClick={() => setPage(pageCourante - 1)}
              >
                Précédent
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pageCourante + 1 >= nombrePages}
                onClick={() => setPage(pageCourante + 1)}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Onglet « Imports » : dernier bilan, erreurs et relance manuelle. */
function OngletImports() {
  const { data: resultat, isLoading, error } = useStatutImport();
  const executer = useExecuterImport();
  const [erreurAction, setErreurAction] = useState<string | null>(null);

  const lancer = () => {
    setErreurAction(null);
    executer.mutate(undefined, {
      onError: (erreur) => setErreurAction(messageErreur(erreur)),
    });
  };

  const colonnesErreurs: TableColumn<ErreurImport>[] = [
    { key: 'fichier', header: 'Fichier' },
    { key: 'collection', header: 'Collection', hideOnMobile: true },
    { key: 'ligne', header: 'Ligne', align: 'center', width: '5rem' },
    { key: 'message', header: 'Message' },
  ];

  if (isLoading) {
    return (
      <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
        Chargement du dernier import…
      </p>
    );
  }

  if (error) {
    return (
      <p className="py-12 text-center" style={{ color: 'var(--color-error)' }} role="alert">
        {messageErreur(error)}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5" aria-hidden="true" />
            <span>Import des sources externes</span>
            {resultat && (
              <Badge variant={statutImport(resultat) === 'OK' ? 'green' : 'error'}>
                {statutImport(resultat)}
              </Badge>
            )}
          </CardTitle>
          <Button
            onClick={lancer}
            loading={executer.isPending}
            className="w-full sm:w-auto whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 mr-1" aria-hidden="true" />
            {resultat ? "Relancer l'import" : 'Lancer un import'}
          </Button>
        </CardHeader>

        <CardContent className="space-y-6">
          {erreurAction && (
            <p
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
              role="alert"
              style={{ background: 'var(--color-accent-soft)', color: 'var(--color-ink)' }}
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              {erreurAction}
            </p>
          )}

          {!resultat ? (
            <div className="py-8 text-center">
              <Clock
                className="w-10 h-10 mx-auto mb-3"
                aria-hidden="true"
                style={{ color: 'var(--color-muted)' }}
              />
              <p className="font-medium" style={{ color: 'var(--color-ink)' }}>
                Aucun import exécuté pour le moment.
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
                Le planificateur est désactivé par défaut. Utilisez le bouton
                « Lancer un import » pour lire les fichiers de référence.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { libelle: 'Lus', valeur: resultat.lus },
                  { libelle: 'Valides', valeur: resultat.valides },
                  { libelle: 'Insérés', valeur: resultat.inseres },
                  { libelle: 'Ignorés', valeur: resultat.ignores },
                  { libelle: 'Rejetés', valeur: resultat.rejetes },
                ].map((compteur) => (
                  <div
                    key={compteur.libelle}
                    className="rounded-lg px-3 py-3 text-center"
                    style={{ background: 'var(--color-paper-2)' }}
                  >
                    <p className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
                      {compteur.valeur}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                      {compteur.libelle}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Début : {formaterDate(resultat.debut)} · Fin : {formaterDate(resultat.fin)} ·
                Durée : {formaterDuree(resultat.debut, resultat.fin)}
              </p>

              <div>
                <h3
                  className="mb-2 flex items-center gap-2 font-medium"
                  style={{ color: 'var(--color-ink)' }}
                >
                  {resultat.erreurs.length === 0 ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Aucune erreur de validation
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      Erreurs de validation ({resultat.erreurs.length})
                    </>
                  )}
                </h3>
                {resultat.erreurs.length > 0 && (
                  <Table
                    columns={colonnesErreurs}
                    rows={resultat.erreurs}
                    getRowKey={(erreur) =>
                      `${erreur.fichier}-${erreur.collection}-${erreur.ligne}`
                    }
                    caption="Erreurs relevées pendant le dernier import"
                    emptyMessage="Aucune erreur"
                  />
                )}
              </div>
            </>
          )}

          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            Le dernier bilan est conservé en mémoire côté backend : il disparaît au
            redémarrage. Les documents valides sont enregistrés, les lignes rejetées ne
            bloquent jamais les autres.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

type Onglet = 'utilisateurs' | 'imports';

/** Page d'administration M9 : comptes et imports. */
export function AdminPage() {
  const [onglet, setOnglet] = useState<Onglet>('utilisateurs');

  const onglets: { id: Onglet; libelle: string; icone: typeof Users }[] = [
    { id: 'utilisateurs', libelle: 'Utilisateurs', icone: Users },
    { id: 'imports', libelle: 'Imports', icone: UploadCloud },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck
          className="w-7 h-7"
          aria-hidden="true"
          style={{ color: 'var(--color-accent)' }}
        />
        <div>
          <h1
            className="text-2xl font-bold"
            style={{
              color: 'var(--color-ink)',
              fontFamily: 'var(--font-display)',
              letterSpacing: 'var(--tracking-display)',
            }}
          >
            Administration
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            Comptes, rôles et suivi des imports.
          </p>
        </div>
      </div>

      <div
        className="flex gap-1 border-b border-solid"
        style={{ borderColor: 'var(--color-rule)' }}
        role="tablist"
        aria-label="Sections de l'administration"
      >
        {onglets.map(({ id, libelle, icone: Icone }) => {
          const actif = onglet === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`onglet-${id}`}
              aria-selected={actif}
              aria-controls={`panneau-${id}`}
              onClick={() => setOnglet(id)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
              style={{
                borderColor: actif ? 'var(--color-accent)' : 'transparent',
                color: actif ? 'var(--color-ink)' : 'var(--color-muted)',
              }}
            >
              <Icone className="w-4 h-4" aria-hidden="true" />
              {libelle}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`panneau-${onglet}`}
        aria-labelledby={`onglet-${onglet}`}
      >
        {onglet === 'utilisateurs' ? <OngletUtilisateurs /> : <OngletImports />}
      </div>
    </div>
  );
}
