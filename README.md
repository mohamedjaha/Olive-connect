# OliveConnect

Gestion de la filière oléicole : vergers, déclarations de récolte, alertes terrain, tournées de collecte et carte interactive. Projet académique ING INFO 2026–2027, trois étudiants.

## État du dépôt

| Partie | État |
|---|---|
| `frontend/` | React 19 + TypeScript + Tailwind 4. Écrans vergers, récoltes, alertes et tournées branchés sur des mocks MSW. |
| `backend/` | Pas encore créé. Ni JDK ni Maven sur la machine. |
| Carte, ressources, pressoirs, admin | Routes en attente. |

## Lancer le frontend

```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev -- --host
```

`--legacy-peer-deps` est nécessaire : TypeScript 7 entre en conflit de peer dependency avec `typescript-eslint`.

Build de production :

```powershell
npm run build
```

## Organisation du frontend

```
frontend/src/
  api/          appels HTTP, un fichier par domaine
  components/   UI kit et layout
  features/     hooks TanStack Query par domaine
  mocks/        handlers MSW et jeu de données de démo
  pages/        écrans
  types/        types partagés
```

Les mocks écrivent dans `localStorage` sous les clés `oliveconnect_vergers`, `oliveconnect_recoltes`, `oliveconnect_alertes`, `oliveconnect_tournees`, `oliveconnect_ressources` et `oliveconnect_affectations`. Vider ces clés remet les données de démo à zéro.

## Documents

- `roadmap.md` : plan de travail frontend.
- `GLOSSARY.md` : vocabulaire du domaine, partagé par le diagramme de classes, le schéma NoSQL et l'API.
- `AGENTS.md` : conventions du dépôt et règles métier à respecter dans le code.
- `Projet_OliveConnect_ING_INFO.pdf` : énoncé officiel.
- `projetolive.pdf` : PRD v1.1.
- `architecture.pdf` : architecture initiale.

Les trois PDF sont la source des exigences et ne sont pas versionnés dans git. Ne pas les supprimer.
