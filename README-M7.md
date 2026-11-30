# M7 — contribution Sof

Nouveaux fichiers uniquement : repositories Pressoir/Reception, PressoirService, PressoirController,
PressoirControllerTest, migration d'index. Aucun modele ni validateur existant remplace.

## Installation
- Verifier git status et sauvegarder M6 ; partir d'une branche feature/m7-pressoirs-receptions issue de main a jour.
- Extraire les dossiers backend et data a la racine du projet, sans ecraser de fichier existant.
- Ajouter les deux instructions createIndex de data/migrations/m7-pressoirs-indexes.js dans data/init-db.js, apres la creation des collections. Ne pas reexecuter init-db.js sur la base principale.
- Appliquer la migration a oliveconnect et a oliveconnect_m7_test apres initialisation de cette derniere.
- Executer `mvn -f backend/pom.xml clean test "-Dtest=PressoirControllerTest"`.

## Contrat propose a valider avec Jahha et Fedi
- GET /api/pressoirs : ADMIN, RESPONSABLE_COLLECTE (tous), RESPONSABLE_PRESSOIR (ses pressoirs seulement).
- GET /api/pressoirs/{id} et GET /api/pressoirs/{id}/capacite : meme perimetre.
- POST /api/pressoirs, PUT /api/pressoirs/{id}, DELETE /api/pressoirs/{id} : ADMIN.
- PATCH /api/pressoirs/{id}/capacite : ADMIN ou responsable rattache.
- POST/PUT : {"nom":"Pressoir test","localisation":{"longitude":10.76,"latitude":34.74},"capaciteTotaleKg":10000,"responsablesIds":["ObjectId hex valide"]}.
- PATCH : {"capaciteTotaleKg":8000}.
- GET capacite : {"pressoirId":"...","capaciteTotaleKg":10000,"capaciteDisponibleKg":7000}.
- Les autres reponses Pressoir contiennent id, nom, localisation, capaciteTotaleKg, capaciteDisponibleKg, responsablesIds.
- Calcul officiel : total moins somme des poidsPrevuKg EN_ATTENTE ; pas de champ derive en base ni de soustraction des CONFIRMEE.
- `PressoirService.capaciteDisponibleKg(ObjectId)` est soumis au controle de lecture.
- Repositories reutilisables par Jahha ; aucun endpoint Reception n'est implemente ici.

## Limites
- Code prepare d'apres les modeles et conventions fournis, non compile ni execute dans le depot complet.
- Les 6 tests MockMvc avec MongoDB reel sont a executer localement. Mock JWT : ne teste pas Google lui-meme.
- Les permissions, le contrat JSON et les deux index sont des propositions de conception.
- Capacite negative possible si des reservations concurrentes excedent le total ; aucune troncature silencieuse. Controle de concurrence des reservations et suppressions a coordonner avec ReceptionService. Les controles precedant une ecriture ne sont pas atomiques entre collections.
- Capacite physique apres confirmation et interaction avec imports M9 a clarifier, sans changer la formule M7.
