import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute, PublicRoute } from '@/auth/ProtectedRoute';
import { useSession } from '@/auth/SessionContext';
import { Badge } from '@/components/ui/Badge';

// Pages livrées au fil des jalons. Seules l'authentification et l'inscription
// existent en M2 : les autres modules (M3 → M8) affichent `PageEnPreparation`.
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const InscriptionPage = lazy(() =>
  import('@/pages/InscriptionPage').then((m) => ({ default: m.InscriptionPage })),
);
const AccesEnAttentePage = lazy(() =>
  import('@/pages/AccesEnAttentePage').then((m) => ({ default: m.AccesEnAttentePage })),
);
const AccesRefusePage = lazy(() =>
  import('@/pages/AccesRefusePage').then((m) => ({ default: m.AccesRefusePage })),
);
const VergersListPage = lazy(() =>
  import('@/pages/VergersListPage').then((m) => ({ default: m.VergersListPage })),
);
const VergerDetailPage = lazy(() =>
  import('@/pages/VergerDetailPage').then((m) => ({ default: m.VergerDetailPage })),
);
const RecoltesListPage = lazy(() =>
  import('@/pages/RecoltesListPage').then((m) => ({ default: m.RecoltesListPage })),
);
const AlertesListPage = lazy(() =>
  import('@/pages/AlertesListPage').then((m) => ({ default: m.AlertesListPage })),
);
const RessourcesListPage = lazy(() =>
  import('@/pages/RessourcesListPage').then((m) => ({ default: m.RessourcesListPage })),
);
const TourneesListPage = lazy(() =>
  import('@/pages/TourneesListPage').then((m) => ({ default: m.TourneesListPage })),
);
const ChefEquipeView = lazy(() =>
  import('@/pages/ChefEquipeView').then((m) => ({ default: m.ChefEquipeView })),
);
const PressoirsListPage = lazy(() =>
  import('@/pages/PressoirsListPage').then((m) => ({ default: m.PressoirsListPage })),
);
const ReceptionsListPage = lazy(() =>
  import('@/pages/ReceptionsListPage').then((m) => ({ default: m.ReceptionsListPage })),
);
const CartePage = lazy(() =>
  import('@/pages/CartePage').then((m) => ({ default: m.CartePage })),
);
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const IntranetPage = lazy(() =>
  import('@/pages/IntranetPage').then((m) => ({ default: m.IntranetPage })),
);
const AccueilPage = lazy(() =>
  import('@/pages/AccueilPage').then((m) => ({ default: m.AccueilPage })),
);

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--color-accent)' }} />
    </div>
  );
}

function LazyPageWrapper({ Component }: { Component: React.ComponentType }) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

/**
 * Page d'attente d'un module non encore livré.
 * Elle conserve la matrice de routes et de rôles définie en M0 sans dépendre
 * de pages qui n'existent pas encore dans le dépôt.
 */
function PageEnPreparation({ titre }: { titre: string }) {
  return (
    <div className="max-w-xl mx-auto text-center py-16">
      <Badge variant="muted" className="mb-4">
        Module en préparation
      </Badge>
      <h1
        className="text-2xl font-bold mb-2"
        style={{ fontFamily: 'var(--font-display)', color: 'var(--color-ink)' }}
      >
        {titre}
      </h1>
      <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
        Cette section sera disponible dans un prochain jalon.
      </p>
    </div>
  );
}

/** Entrée du site : tableau de bord d'accueil, inscription, ou connexion. */
function AccueilRedirect() {
  const { isLoading, isAuthenticated, profilComplet } = useSession();

  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  // Profil incomplet (visiteur en attente de validation) : circuit existant.
  if (!profilComplet) return <Navigate to="/inscription" replace />;

  // Utilisateur validé : le tableau de bord d'accueil remplace la redirection
  // sèche vers la page métier du rôle.
  return <LazyPageWrapper Component={AccueilPage} />;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <div className="p-8 text-center">Erreur de chargement</div>,
    children: [
      {
        index: true,
        element: <AccueilRedirect />,
      },
      {
        path: 'inscription',
        element: <LazyPageWrapper Component={InscriptionPage} />,
      },
      {
        path: 'en-attente',
        element: (
          <ProtectedRoute>
            <LazyPageWrapper Component={AccesEnAttentePage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'acces-refuse',
        element: (
          <ProtectedRoute>
            <LazyPageWrapper Component={AccesRefusePage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'vergers',
        element: (
          <ProtectedRoute allowedRoles={['AGRICULTEUR', 'RESPONSABLE_COLLECTE']}>
            <LazyPageWrapper Component={VergersListPage} />
          </ProtectedRoute>
        ),
      },
      {
        // La création se fait dans une modale de la liste (M3).
        path: 'vergers/new',
        element: <Navigate to="/vergers" replace />,
      },
      {
        path: 'vergers/:id',
        element: (
          <ProtectedRoute allowedRoles={['AGRICULTEUR', 'RESPONSABLE_COLLECTE']}>
            <LazyPageWrapper Component={VergerDetailPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'recoltes',
        element: (
          <ProtectedRoute allowedRoles={['AGRICULTEUR', 'RESPONSABLE_COLLECTE']}>
            <LazyPageWrapper Component={RecoltesListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'alertes',
        element: (
          <ProtectedRoute allowedRoles={['AGRICULTEUR', 'RESPONSABLE_COLLECTE']}>
            <LazyPageWrapper Component={AlertesListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'tournees',
        element: (
          <ProtectedRoute allowedRoles={['RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'AGRICULTEUR']}>
            <LazyPageWrapper Component={TourneesListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'chef-equipe',
        element: (
          <ProtectedRoute allowedRoles={['CHEF_EQUIPE']}>
            <LazyPageWrapper Component={ChefEquipeView} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'carte',
        element: (
          <LazyPageWrapper Component={CartePage} />
        ),
      },
      {
        path: 'ressources',
        element: (
          <ProtectedRoute allowedRoles={['RESPONSABLE_LOGISTIQUE']}>
            <LazyPageWrapper Component={RessourcesListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'pressoirs',
        element: (
          <ProtectedRoute
            allowedRoles={['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN']}
          >
            <LazyPageWrapper Component={PressoirsListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'receptions',
        element: (
          <ProtectedRoute
            allowedRoles={['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN']}
          >
            <LazyPageWrapper Component={ReceptionsListPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin',
        element: (
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <LazyPageWrapper Component={AdminPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'intranet',
        element: (
          <ProtectedRoute allowedRoles={['ADMIN', 'RESPONSABLE_COLLECTE']}>
            <LazyPageWrapper Component={IntranetPage} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'profil',
        element: (
          <ProtectedRoute>
            <PageEnPreparation titre="Mon profil" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'aide',
        element: (
          <ProtectedRoute>
            <PageEnPreparation titre="Aide" />
          </ProtectedRoute>
        ),
      },
    ],
  },
  // Connexion : page publique, redirige un utilisateur déjà connecté.
  {
    path: '/login',
    element: (
      <PublicRoute>
        <LazyPageWrapper Component={LoginPage} />
      </PublicRoute>
    ),
  },
]);
