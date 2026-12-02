# M8.1 — Agrégation carte (première étape)

Base de départ : main 170132e. Cette archive ajoute uniquement quatre fichiers techniques et cette documentation. Aucun endpoint public ou changement de sécurité, aucun changement de modèle, M6 ou M7.

## Contrat interne (à valider avec l'équipe)
- Une agrégation MongoDB avec deux jointures (`mesures_externes`, `tournees`) ; aucun appel réseau/DB par verger côté Java. Le calcul final kg/ha est effectué en Java sur les agrégats. Les index proposés doivent être vérifiés avec `explain` et des données représentatives avant de revendiquer un gain mesuré.
- Maturité : dernière mesure externe valide datée au plus tard à l'instant de consultation ; sinon champ `vergers.maturite` sans date connue. Impossible de comparer chronologiquement la saisie du verger et la mesure externe faute de date sur le verger. Une alerte MATURITE ne contient pas de pourcentage.
- Rendement : somme des quantités des étapes terminées (100 %) de tournées TERMINEE, pour le verger concerné, divisée par sa superficie actuelle. Fenêtre UTC [début, fin[ sur dateFinReelle si renseignée, sinon dateFin planifiée (convention explicitement retournée). Le poids global d'une réception n'est pas utilisé.
- Zéro est ambigu car M6 initialise la quantité à zéro sans indicateur de saisie : si une étape éligible a un poids nul ou non exploitable, rendement non renseigné, plutôt qu'un résultat partiel. Cette règle prudente doit être validée avec Jahha. Un vrai zéro mesuré nécessitera une distinction explicite dans le modèle métier.
- Pas de quantité exploitable ou superficie nulle : rendement null et indication « non renseigné ». Les données restent en lecture seule.
- `chercher(proprietaireId, vergerId, debut, fin, maintenant)` est une méthode interne, pas une API : null pour propriétaire signifie absence de filtre. Le futur service devra imposer les droits en fonction du JWT, jamais à partir d'un propriétaire fourni librement par le client. Ne pas exposer ce DTO interne sur la carte publique.

## Installation des tests (PowerShell à la racine)
Vérifier que `oliveconnect_m8_test` est une base locale dédiée. Si elle est vide seulement :

```powershell
mongosh "mongodb://127.0.0.1:27017/oliveconnect_m8_test" --file data/init-db.js
mongosh "mongodb://127.0.0.1:27017/oliveconnect_m8_test" --file data/migrations/m8-carte-indexes.js
mvn -f backend/pom.xml clean test "-Dtest=CarteAggregationRepositoryTest"
```

Six tests : répartition par verger, période et statuts, dernière maturité, données absentes et superficie nulle, poids zéro ambigu, filtre propriétaire/période invalide. Les tests insèrent des documents dans la base de test avec les validateurs M1, puis suppriment uniquement leurs identifiants. Ne pas exécuter `init-db.js` sur une base non vide. La migration additive doit aussi être intégrée à l'initialisation des nouvelles bases avant la PR finale ; elle est volontairement séparée pour ne pas écraser le script M7.

## Reste à faire
Validation Maven/MongoDB réelle, mesures de performance, accord sur les champs publics et rôles, CarteController et tests JWT, endpoint rendement et contrat frontend. Pas de PR à ce stade.
