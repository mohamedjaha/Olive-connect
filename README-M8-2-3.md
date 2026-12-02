# M8.2 / M8.3 - API carte et rendement

A appliquer apres oliveconnect-m8-1.zip (6 tests deja executes sur le poste de Sof).
Aucun fichier existant n'est remplace. Pas de modification du SecurityConfig, des modeles ou du frontend.

## Contrat provisoire pour Fedi et Jahha

- GET /api/carte/vergers : liste privee, `localisation.longitude`, `localisation.latitude`, `estProprietaire`, `rendement` imbrique. Pas d'identifiant de proprietaire.
- GET /api/carte/vergers/{id}/rendement : meme objet rendement (kgHa, quantiteRecolteeKg, source, debut, fin, conventionDate, indication).
- Les deux GET acceptent `debut` et `fin` ensemble au format ISO-8601 avec fuseau (ex. 2026-11-01T00:00:00Z). Intervalle [debut, fin[. Sans parametres, annee civile UTC courante, pas une campagne agricole validee. Pas de rendement invente : kgHa null et indication `non renseigné` si absent.
- ADMIN et RESPONSABLE_COLLECTE : carte privee globale, AGRICULTEUR : uniquement ses vergers, `estProprietaire=true`. 404 pour un verger hors perimetre. Autres roles refuses provisoirement (403). Matrice a confirmer par l'equipe.
- GET /api/public/carte/vergers : 503 volontaire, aucune lecture de donnees. Le cahier des charges exige une validation du contenu public avant exposition. La route publique n'est donc PAS livree fonctionnelle ; Jahha et Sof doivent definir et tester une projection publique distincte. Ne pas reutiliser le DTO prive.
- Authentification JWT selon SecurityConfig existant, @PreAuthorize et verification du perimetre dans le service.
- Le rendement vient des quantites des etapes de tournees terminees (voir README-M8-1), pas des receptions globales.

## Tests

Base locale isolee oliveconnect_m8_test (validateurs init-db.js et index migration M8.1 deja poses). Nettoyage par _id des documents crees par chaque test, aucun drop. Ne pas reinitialiser une base existante.

```
mvn -f backend/pom.xml clean test "-Dtest=CarteAggregationRepositoryTest,CarteControllerTest"
```

Attendu : 14 tests. Les 8 nouveaux tests utilisent MockMvc avec JWT simule comme M7 ; ils ne valident pas le decodeur Google reel. Compilation et execution a verifier sur le poste de Sof. Swagger reel, verification des index sur base locale, plan explain/charge et validation des droits publics restent a faire avant PR.
