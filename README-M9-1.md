# M9.1 — Lecture planifiee des sources

Premier lot : lecture seule de `data/seed/reference.json` (vergers, ressources,
pressoirs) et `data/seed/dynamic.json` (mesures_externes). Les objets Extended
JSON sont conserves pour la validation M9.2 et la conversion BSON M9.3.
Aucune ecriture MongoDB, aucun endpoint nouveau, aucun fichier existant remplace.

## Configuration

Le planificateur est desactive par defaut pour ne pas modifier le comportement
habituel des tests et du backend. Activer explicitement pendant le developpement.

| Propriete | Defaut |
| --- | --- |
| oliveconnect.imports.enabled | false |
| oliveconnect.imports.directory | ../data/seed (relatif au repertoire du processus) |
| oliveconnect.imports.interval-ms | 300000 |
| oliveconnect.imports.initial-delay-ms | 0 |

Depuis la racine du projet, PowerShell :

```powershell
mvn -f backend/pom.xml clean test "-Dtest=ImportServiceTest"
$env:OLIVECONNECT_IMPORTS_ENABLED = "true"
$env:OLIVECONNECT_IMPORTS_DIRECTORY = (Resolve-Path data/seed).Path
$env:OLIVECONNECT_IMPORTS_INTERVAL_MS = "10000"
mvn -f backend/pom.xml spring-boot:run
```

Attendre deux passages dans les logs (7 documents reference, 5 dynamic). Arreter
avec Ctrl+C puis supprimer les variables de cette session PowerShell :

```powershell
Remove-Item Env:OLIVECONNECT_IMPORTS_ENABLED,Env:OLIVECONNECT_IMPORTS_DIRECTORY,Env:OLIVECONNECT_IMPORTS_INTERVAL_MS -ErrorAction SilentlyContinue
```

Les fichiers manquants ou JSON mal formes sont signales sans bloquer la lecture
de l'autre source. La racine doit contenir les tableaux attendus. Les doublons de
cles JSON et le contenu apres la racine sont rejetes. Les documents individuels
ne sont PAS encore valides, ni ecrits. Les sept tests unitaires ne necessitent
pas MongoDB. La planification n'est pas couverte par ces tests unitaires :
verification des deux passages dans les logs a faire localement.

## Suite

M9.2 : validation metier par document, erreurs detaillees sans contenu sensible.
M9.3 : conversion BSON, persistance idempotente, preservation des donnees manuelles,
bilan des insertions et doublons. Le contrat API admin est a coordonner avec Fedi
et Jahha. Ne pas presenter les documents lus comme des documents importes.
