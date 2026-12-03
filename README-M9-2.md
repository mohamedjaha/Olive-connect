# M9.2 — Validation des imports

Prérequis : lot M9.1. Ce lot ajoute ImportValidationService, ImportValidationResult, ImportValidationServiceTest et remplace uniquement notre ImportConfig.java pour exécuter lecture puis validation. Aucun accès MongoDB en écriture.

- Format pris en charge : Extended JSON utilisé par data/seed (`$oid`, `$date` ISO et nombres JSON ordinaires). `_id` obligatoire pour une identité stable lors du prochain lot.
- Contrôles : champs requis, types, identifiants, coordonnées GeoJSON, enum, dates/créneaux, valeurs finies, unités et rattachements selon le type de mesure, doublons d'identifiant dans chaque collection du fichier. Le premier document valide d'un identifiant est retenu. Un document invalide n'empêche pas les suivants d'être validés.
- Température négative autorisée (cohérent avec le validateur MongoDB). Superficie strictement positive ; capacité et précipitation positives ou nulles ; humidité et maturité entre 0 et 100. Date de mesure future rejetée. Unité Celsius exacte U+00B0 + C ; ne pas corriger silencieusement un fichier mal encodé.
- Les erreurs contiennent fichier, collection et numéro du document (position 1-based dans son tableau), pas le contenu brut. Une erreur de lecture est distinguée d'un rejet individuel.
- M9.3 reste nécessaire : vérification des références MongoDB, conversion/écriture sur liste de champs autorisés, identité stable entre passages, protection des données intranet, version optimiste des ressources, prise en charge de dateImport et bilan de persistance. Le résultat actuel ne garantit pas qu'une insertion passera les validateurs de la base.
- Planification inchangée, désactivée par défaut. Aucun endpoint ajouté.

## Tests

`mvn -f backend/pom.xml clean test "-Dtest=ImportServiceTest,ImportValidationServiceTest"`

7 tests de lecture et 12 tests de validation attendus. Compiler et exécuter sur le poste du projet (Maven non disponible dans l'environnement de préparation).
