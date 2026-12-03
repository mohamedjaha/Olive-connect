import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ClipboardList,
  Edit2,
  Plus,
  TreePine,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { ErreurApi } from '@/api/client';
import type { Verger, VergerCreate, VergerUpdate } from '@/types/verger';
import type {
  EtatRessource,
  Ressource,
  RessourceCreate,
  RessourceUpdate,
} from '@/types/ressource';
import type { Tournee, TourneeCreate } from '@/types/tournee';
import {
  LIBELLE_MATURITE,
  LIBELLE_STATUT_TOURNEE,
  LIBELLE_STATUT_VERGER,
  LIBELLE_TYPE_OLIVE,
  LIBELLE_TYPE_RESSOURCE,
} from '@/domain/libelles';
import { VARIANTE_STATUT_TOURNEE, VARIANTE_STATUT_VERGER } from '@/components/ui/Badge';
import {
  useCreateVerger,
  useUpdateVerger,
  useVergers,
} from '@/features/vergers/hooks';
import {
  useCreateRessource,
  useRessources,
  useUpdateRessource,
} from '@/features/ressources/hooks';
import { useCreateTournee, useTournees } from '@/features/tournees/hooks';
import { VergerForm } from '@/features/vergers/VergerForm';
import { RessourceForm } from '@/features/ressources/RessourceForm';
import { TourneeForm } from '@/features/tournees/TourneeForm';
import type { VergerCreateForm, VergerUpdateForm } from '@/features/vergers/schemas';

type Onglet = 'vergers' | 'equipements' | 'tournees';

type Modale =
  | { type: 'verger'; verger?: Verger }
  | { type: 'ressource'; ressource?: Ressource }
  | { type: 'tournee' }
  | null;

const VARIANTE_ETAT_RESSOURCE: Record<EtatRessource, BadgeVariant> = {
  DISPONIBLE: 'green',
  INDISPONIBLE: 'error',
  EN_PANNE: 'accent',
};

const LIBELLE_ETAT_RESSOURCE: Record<EtatRessource, string> = {
  DISPONIBLE: 'Disponible',
  INDISPONIBLE: 'Indisponible',
  EN_PANNE: 'En panne',
};

function messageErreur(erreur: unknown): string | null {
  if (!erreur) return null;
  if (erreur instanceof ErreurApi) return erreur.message;
  return 'Action impossible pour le moment.';
}

function formaterDate(valeur: string): string {
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Intranet (M9) : gestion manuelle des données métier par les rôles autorisés.
 *
 * Les trois onglets réutilisent les formulaires existants (M3, M6) et les mêmes
 * points d'entrée API : aucune duplication de logique métier.
 */
export function IntranetPage() {
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState<Onglet>('vergers');
  const [modale, setModale] = useState<Modale>(null);

  const vergers = useVergers({ size: 200 });
  const ressources = useRessources();
  const tournees = useTournees({ size: 200 });

  const creerVerger = useCreateVerger();
  const majVerger = useUpdateVerger();
  const creerRessource = useCreateRessource();
  const majRessource = useUpdateRessource();
  const creerTournee = useCreateTournee();

  const listeVergers = vergers.data?.content ?? [];
  const listeRessources = Array.isArray(ressources.data) ? ressources.data : [];
  const listeTournees = tournees.data?.content ?? [];

  const fermer = () => setModale(null);

  const soumettreVerger = async (donnees: VergerCreateForm | VergerUpdateForm) => {
    if (modale?.type !== 'verger') return;
    if (modale.verger) {
      await majVerger.mutateAsync({
        id: modale.verger.id,
        data: donnees as VergerUpdate,
      });
    } else {
      await creerVerger.mutateAsync(donnees as VergerCreate);
    }
    fermer();
  };

  const soumettreRessource = async (donnees: RessourceCreate) => {
    if (modale?.type !== 'ressource') return;
    if (modale.ressource) {
      await majRessource.mutateAsync({
        id: modale.ressource.id,
        data: donnees as RessourceUpdate,
      });
    } else {
      await creerRessource.mutateAsync(donnees);
    }
    fermer();
  };

  const soumettreTournee = async (donnees: TourneeCreate) => {
    await creerTournee.mutateAsync(donnees);
    fermer();
  };

  const colonnesVergers: TableColumn<Verger>[] = [
    { key: 'nom', header: 'Verger' },
    {
      key: 'superficie',
      header: 'Superficie',
      align: 'right',
      hideOnMobile: true,
      render: (v) => `${v.superficie} ha`,
    },
    {
      key: 'typeOlive',
      header: 'Variété',
      hideOnMobile: true,
      render: (v) => LIBELLE_TYPE_OLIVE[v.typeOlive],
    },
    {
      key: 'maturite',
      header: 'Maturité',
      hideOnMobile: true,
      render: (v) => LIBELLE_MATURITE[v.maturite],
    },
    {
      key: 'statut',
      header: 'Statut',
      render: (v) => (
        <Badge variant={VARIANTE_STATUT_VERGER[v.statut]}>
          {LIBELLE_STATUT_VERGER[v.statut]}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (v) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setModale({ type: 'verger', verger: v })}
          aria-label={`Modifier ${v.nom}`}
        >
          <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier
        </Button>
      ),
    },
  ];

  const colonnesRessources: TableColumn<Ressource>[] = [
    { key: 'nom', header: 'Équipement' },
    {
      key: 'categorie',
      header: 'Catégorie',
      hideOnMobile: true,
      render: (r) => LIBELLE_TYPE_RESSOURCE[r.categorie],
    },
    {
      key: 'etat',
      header: 'État',
      render: (r) => (
        <Badge variant={VARIANTE_ETAT_RESSOURCE[r.etat]}>
          {LIBELLE_ETAT_RESSOURCE[r.etat]}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setModale({ type: 'ressource', ressource: r })}
          aria-label={`Modifier ${r.nom}`}
        >
          <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier
        </Button>
      ),
    },
  ];

  const colonnesTournees: TableColumn<Tournee>[] = [
    {
      key: 'dateDebut',
      header: 'Début',
      render: (t) => formaterDate(t.dateDebut),
    },
    {
      key: 'dateFin',
      header: 'Fin',
      hideOnMobile: true,
      render: (t) => formaterDate(t.dateFin),
    },
    {
      key: 'chefEquipeNom',
      header: "Chef d'équipe",
      hideOnMobile: true,
      render: (t) => t.chefEquipeNom ?? '—',
    },
    {
      key: 'etapes',
      header: 'Étapes',
      align: 'center',
      render: (t) => t.etapes.length,
    },
    {
      key: 'statut',
      header: 'Statut',
      render: (t) => (
        <Badge variant={VARIANTE_STATUT_TOURNEE[t.statut]}>
          {LIBELLE_STATUT_TOURNEE[t.statut]}
        </Badge>
      ),
    },
  ];

  const onglets: { id: Onglet; libelle: string; icone: typeof TreePine }[] = [
    { id: 'vergers', libelle: 'Vergers', icone: TreePine },
    { id: 'equipements', libelle: 'Équipements', icone: Truck },
    { id: 'tournees', libelle: 'Tournées', icone: ClipboardList },
  ];

  const erreurMutation =
    messageErreur(creerVerger.error) ??
    messageErreur(majVerger.error) ??
    messageErreur(creerRessource.error) ??
    messageErreur(majRessource.error) ??
    messageErreur(creerTournee.error);

  const titreModale =
    modale?.type === 'verger'
      ? modale.verger
        ? 'Modifier le verger'
        : 'Nouveau verger'
      : modale?.type === 'ressource'
        ? modale.ressource
          ? "Modifier l'équipement"
          : 'Nouvel équipement'
        : 'Nouvelle tournée';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            <ChevronLeft className="w-4 h-4 mr-1" aria-hidden="true" /> Accueil
          </Button>
          <div>
            <h1
              className="text-2xl font-bold"
              style={{
                color: 'var(--color-ink)',
                fontFamily: 'var(--font-display)',
                letterSpacing: 'var(--tracking-display)',
              }}
            >
              Intranet
            </h1>
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              Saisie et mise à jour manuelles des données métier.
            </p>
          </div>
        </div>

        <Button
          onClick={() =>
            setModale(
              onglet === 'vergers'
                ? { type: 'verger' }
                : onglet === 'equipements'
                  ? { type: 'ressource' }
                  : { type: 'tournee' },
            )
          }
          className="w-full sm:w-auto flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {onglet === 'vergers'
            ? 'Nouveau verger'
            : onglet === 'equipements'
              ? 'Nouvel équipement'
              : 'Nouvelle tournée'}
        </Button>
      </div>

      <div
        className="flex gap-1 border-b border-solid"
        style={{ borderColor: 'var(--color-rule)' }}
        role="tablist"
        aria-label="Sections de l'intranet"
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

      <div role="tabpanel" id={`panneau-${onglet}`} aria-labelledby={`onglet-${onglet}`}>
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>
              {onglet === 'vergers'
                ? `Vergers (${listeVergers.length})`
                : onglet === 'equipements'
                  ? `Équipements (${listeRessources.length})`
                  : `Tournées (${listeTournees.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {onglet === 'vergers' && (
              <Table
                columns={colonnesVergers}
                rows={listeVergers}
                getRowKey={(v) => v.id}
                caption="Vergers gérés depuis l'intranet"
                isLoading={vergers.isLoading}
                emptyMessage="Aucun verger enregistré."
              />
            )}

            {onglet === 'equipements' && (
              <Table
                columns={colonnesRessources}
                rows={listeRessources}
                getRowKey={(r) => r.id}
                caption="Équipements gérés depuis l'intranet"
                isLoading={ressources.isLoading}
                emptyMessage="Aucun équipement enregistré."
              />
            )}

            {onglet === 'tournees' && (
              <Table
                columns={colonnesTournees}
                rows={listeTournees}
                getRowKey={(t) => t.id}
                caption="Tournées gérées depuis l'intranet"
                isLoading={tournees.isLoading}
                emptyMessage="Aucune tournée planifiée."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={modale !== null} onClose={fermer} title={titreModale} size="full">
        {erreurMutation && (
          <p
            className="mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
            role="alert"
            style={{ background: 'var(--color-accent-soft)', color: 'var(--color-ink)' }}
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            {erreurMutation}
          </p>
        )}

        {modale?.type === 'verger' && (
          <VergerForm
            mode={modale.verger ? 'update' : 'create'}
            defaultValues={modale.verger ?? undefined}
            onSubmit={soumettreVerger}
            isLoading={creerVerger.isPending || majVerger.isPending}
            onAnnuler={fermer}
          />
        )}

        {modale?.type === 'ressource' && (
          <RessourceForm
            ressource={modale.ressource}
            onSubmit={soumettreRessource}
            isLoading={creerRessource.isPending || majRessource.isPending}
            onAnnuler={fermer}
          />
        )}

        {modale?.type === 'tournee' && (
          <TourneeForm
            onSubmit={soumettreTournee}
            isLoading={creerTournee.isPending}
            onAnnuler={fermer}
          />
        )}
      </Modal>
    </div>
  );
}
