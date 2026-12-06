import { http, HttpResponse } from 'msw';
import type { Profil } from '@/api/utilisateurs';
import type { ImportResult } from '@/api/imports';
import { ROLES, type Role } from '@/auth/roles';
import { CLEFS, ecrire, lire } from './store';

/**
 * Mocks du domaine « utilisateur » et de l'administration M9.
 *
 * Contrat aligné sur le backend :
 *  - `GET /api/users/me` : 404 tant que l'inscription n'a pas eu lieu ;
 *  - `POST /api/users/register` : crée un `VISITEUR` ;
 *  - `GET /api/users`, `PATCH /api/users/{id}/role`,
 *    `PATCH /api/users/{id}/actif` : réservés à `ADMIN` ;
 *  - `GET /api/admin/imports/statut` et `POST /api/admin/imports/executer` :
 *    réservés à `ADMIN`.
 *
 * Le mode démo transmet l'email et le rôle dans `x-mock-user-email` /
 * `x-mock-role` (voir `api/client.ts`), ce qui permet de simuler les 403.
 */

const CLE_PROFIL = 'oliveconnect_profil_mock';

/** Comptes de démonstration, alignés sur `MockAdapter` (auth/session.ts). */
export const UTILISATEURS_MOCK: Profil[] = [
  {
    id: 'adm1',
    nom: 'Admin',
    prenom: 'Principal',
    email: 'admin@test.tn',
    telephone: '+216 70 000 000',
    role: 'ADMIN',
    actif: true,
  },
  {
    id: 'agr1',
    nom: 'Ben Salah',
    prenom: 'Mohamed',
    email: 'agri@test.tn',
    telephone: '+216 20 111 222',
    role: 'AGRICULTEUR',
    actif: true,
  },
  {
    id: 'col1',
    nom: 'Ben Ali',
    prenom: 'Mohamed',
    email: 'collecte@test.tn',
    telephone: '+216 21 222 333',
    role: 'RESPONSABLE_COLLECTE',
    actif: true,
  },
  {
    id: 'chef-1',
    nom: 'Trabelsi',
    prenom: 'Ahmed',
    email: 'chef@test.tn',
    telephone: '+216 22 333 444',
    role: 'CHEF_EQUIPE',
    actif: true,
  },
  {
    id: 'log1',
    nom: 'Gharbi',
    prenom: 'Fatma',
    email: 'logistique@test.tn',
    telephone: '+216 23 444 555',
    role: 'RESPONSABLE_LOGISTIQUE',
    actif: true,
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8e1',
    nom: 'Jlassi',
    prenom: 'Karim',
    email: 'pressoir@test.tn',
    telephone: '+216 24 555 666',
    role: 'RESPONSABLE_PRESSOIR',
    actif: true,
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8e3',
    nom: 'Mansour',
    prenom: 'Amel',
    email: 'pressoir-mahres@test.tn',
    telephone: null,
    role: 'RESPONSABLE_PRESSOIR',
    actif: true,
  },
  {
    id: 'vis1',
    nom: 'Khelifi',
    prenom: 'Amine',
    email: 'visiteur@test.tn',
    telephone: null,
    role: 'VISITEUR',
    actif: true,
  },
  {
    id: 'agr2',
    nom: 'Bouazizi',
    prenom: 'Salma',
    email: 'salma@test.tn',
    telephone: '+216 25 666 777',
    role: 'AGRICULTEUR',
    actif: false,
  },
];

/** Bilan d'import de démonstration : deux lignes rejetées, comme les seeds. */
function resultatImport(): ImportResult {
  const debut = new Date();
  const fin = new Date(debut.getTime() + 850);
  return {
    debut: debut.toISOString(),
    fin: fin.toISOString(),
    lus: 12,
    valides: 10,
    inseres: 9,
    ignores: 1,
    rejetes: 2,
    erreurs: [
      {
        fichier: 'dynamic.json',
        collection: 'mesures_externes',
        ligne: 3,
        message: 'Valeur négative interdite (valeur = -2.5)',
      },
      {
        fichier: 'reference.json',
        collection: 'vergers',
        ligne: 5,
        message: 'Coordonnées invalides (latitude = 120)',
      },
    ],
  };
}

function lireProfil(): Profil | null {
  const brut = localStorage.getItem(CLE_PROFIL);
  if (!brut) return null;
  try {
    return JSON.parse(brut) as Profil;
  } catch {
    return null;
  }
}

function ecrireProfil(profil: Profil): void {
  localStorage.setItem(CLE_PROFIL, JSON.stringify(profil));
}

function lireStatutImport(): ImportResult | null {
  const brut = localStorage.getItem(CLEFS.importStatut);
  if (!brut) return null;
  try {
    return JSON.parse(brut) as ImportResult;
  } catch {
    return null;
  }
}

function ecrireStatutImport(resultat: ImportResult): void {
  localStorage.setItem(CLEFS.importStatut, JSON.stringify(resultat));
}

function erreur(status: number, message: string) {
  return HttpResponse.json({ message }, { status });
}

/** Vrai si l'appel vient d'un administrateur (en-tête posé par le client). */
function estAdmin(request: Request): boolean {
  return request.headers.get('x-mock-role')?.toUpperCase() === 'ADMIN';
}

/** Remet le mock d'inscription à zéro (tests et démonstration). */
export function reinitialiserProfilMock(): void {
  localStorage.removeItem(CLE_PROFIL);
}

export const utilisateursHandlers = [
  http.get('/api/users/me', () => {
    const profil = lireProfil();
    if (!profil) return erreur(404, 'Utilisateur introuvable');
    return HttpResponse.json(profil);
  }),

  http.post('/api/users/register', async ({ request }) => {
    const corps = (await request.json()) as {
      nom?: string;
      prenom?: string;
      telephone?: string;
    };

    if (!corps.nom?.trim() || !corps.prenom?.trim()) {
      return erreur(400, 'Nom et prenom obligatoires');
    }
    if (lireProfil()) {
      return erreur(409, 'Utilisateur deja inscrit');
    }

    const profil: Profil = {
      id: 'u-demo',
      nom: corps.nom.trim(),
      prenom: corps.prenom.trim(),
      email: 'demo@oliveconnect.tn',
      telephone: corps.telephone?.trim() || null,
      role: 'VISITEUR',
      actif: true,
    };
    ecrireProfil(profil);

    // Le backend insère le compte dans la collection : la liste admin le voit.
    const utilisateurs = lire(CLEFS.utilisateurs, UTILISATEURS_MOCK);
    if (!utilisateurs.some((u) => u.id === profil.id)) {
      ecrire(CLEFS.utilisateurs, [...utilisateurs, profil]);
    }

    return HttpResponse.json(profil, { status: 201 });
  }),

  http.get('/api/users', ({ request }) => {
    if (!estAdmin(request)) {
      return erreur(403, 'Operation reservee aux administrateurs');
    }
    return HttpResponse.json<Profil[]>(lire(CLEFS.utilisateurs, UTILISATEURS_MOCK));
  }),

  http.patch('/api/users/:id/role', async ({ params, request }) => {
    if (!estAdmin(request)) {
      return erreur(403, 'Operation reservee aux administrateurs');
    }

    const corps = (await request.json()) as { role?: Role };
    if (!corps.role || !ROLES.includes(corps.role)) {
      return erreur(400, 'Role obligatoire');
    }

    const utilisateurs = lire(CLEFS.utilisateurs, UTILISATEURS_MOCK);
    const index = utilisateurs.findIndex((u) => u.id === params.id);
    if (index === -1) {
      const profil = lireProfil();
      if (profil && profil.id === params.id) {
        const misAJour: Profil = { ...profil, role: corps.role };
        ecrireProfil(misAJour);
        return HttpResponse.json(misAJour);
      }
      return erreur(404, 'Utilisateur introuvable');
    }

    const misAJour: Profil = { ...utilisateurs[index], role: corps.role };
    const suivants = [...utilisateurs];
    suivants[index] = misAJour;
    ecrire(CLEFS.utilisateurs, suivants);

    const profil = lireProfil();
    if (profil && profil.id === misAJour.id) ecrireProfil(misAJour);

    return HttpResponse.json(misAJour);
  }),

  http.patch('/api/users/:id/actif', async ({ params, request }) => {
    if (!estAdmin(request)) {
      return erreur(403, 'Operation reservee aux administrateurs');
    }

    const corps = (await request.json()) as { actif?: boolean };
    if (typeof corps.actif !== 'boolean') {
      return erreur(400, 'Etat obligatoire');
    }

    const utilisateurs = lire(CLEFS.utilisateurs, UTILISATEURS_MOCK);
    const index = utilisateurs.findIndex((u) => u.id === params.id);
    if (index === -1) return erreur(404, 'Utilisateur introuvable');

    const cible = utilisateurs[index];
    const emailCourant = request.headers.get('x-mock-user-email')?.toLowerCase();
    if (!corps.actif && emailCourant && cible.email.toLowerCase() === emailCourant) {
      return erreur(400, 'Un administrateur ne peut pas desactiver son propre compte');
    }

    const misAJour: Profil = { ...cible, actif: corps.actif };
    const suivants = [...utilisateurs];
    suivants[index] = misAJour;
    ecrire(CLEFS.utilisateurs, suivants);
    return HttpResponse.json(misAJour);
  }),

  http.get('/api/admin/imports/statut', ({ request }) => {
    if (!estAdmin(request)) {
      return erreur(403, 'Operation reservee aux administrateurs');
    }
    return HttpResponse.json(lireStatutImport());
  }),

  http.post('/api/admin/imports/executer', ({ request }) => {
    if (!estAdmin(request)) {
      return erreur(403, 'Operation reservee aux administrateurs');
    }
    const resultat = resultatImport();
    ecrireStatutImport(resultat);
    return HttpResponse.json(resultat);
  }),
];
