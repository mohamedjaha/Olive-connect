import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { SessionProvider } from '@/auth/SessionContext'
import { surExpirationSession } from '@/api/client'
import { modeAuthentification } from '@/auth/session'
import './index.css'

// MSW : uniquement en développement et jamais en mode Google, sinon les appels
// `/api/*` seraient interceptés et le vrai backend ne serait jamais joint.
const mocksActifs =
  import.meta.env.DEV &&
  import.meta.env.VITE_ENABLE_MOCKS !== 'false' &&
  modeAuthentification() === 'mock';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Sur 401 : vider le cache arrete les polling/retries en cours. Le provider de
// session se charge de la deconnexion et de la redirection vers /login.
surExpirationSession(() => {
  queryClient.clear();
});

function demarrer(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RouterProvider router={router} />
          <ReactQueryDevtools initialIsOpen={false} />
        </SessionProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}

/**
 * Le service worker des mocks doit être prêt *avant* le premier rendu : sinon
 * les requêtes du démarrage (notifications, listes) partent vers le proxy
 * `/api` du backend, qui répond 401 et invalide la session de démonstration.
 */
if (mocksActifs) {
  import('./mocks/browser')
    .then(({ worker }) => worker.start({ onUnhandledFrame: 'bypass' }))
    .catch(() => undefined)
    .then(demarrer);
} else {
  demarrer();
}
