# M9.3 - Persistance et orchestration

## Integration
Ce lot complete M9.1 et M9.2. Seul ImportConfig.java est remplace (notre fichier M9).
Aucune modification des modeles, des API M8/M7, du pom.xml ni des fichiers seed.

## Politique d'import
- Lecture et validation M9.1/M9.2, puis references avant mesures.
- Insertion seulement, par _id BSON ObjectId. References deja presentes ignorees afin de conserver les modifications de l'intranet. Pour les nouvelles references, controle de l'existence et du role des utilisateurs associes; les nouveaux champs Ressource.version sont initialises a 0 (Long).
- Mesure deja presente et identique ignoree. Meme _id avec contenu different rejete; nouvelle observation = nouvel _id, dateMesure de l'observation. Deduplication par _id uniquement, pas de deduplication semantique entre identifiants distincts.
- Mesures rattachees a un verger/pressoir : existence controlee avant insertion. Aucun utilisateur cree implicitement.
- Ecritures independantes, erreurs par document; pas de transaction globale. Un document rejete n'annule pas les insertions precedentes. Le verrou Java serialise les imports dans une seule instance; la contrainte _id MongoDB protege des insertions concurrentes du meme identifiant.
- Le champ optionnel dateImport n'est pas ajoute au modele MesureExterne existant; le bilan porte les instants de debut/fin. Les mesures de capacite externes sont historiques, ne changent pas PressoirService ni les capacites operationnelles.
- Le service expose importer() et dernierResultat() pour une future API admin a coordonner avec Jahha/Fedi. Dernier bilan en memoire uniquement, perdu au redemarrage. Aucun endpoint HTTP ajoute ici.
- Le scheduler reste desactive par defaut. Activer oliveconnect.imports.enabled=true; interval-ms=300000 par defaut, directory=../data/seed. Configurer le chemin absolu en deploiement.

## Tests
Creer/initialiser la base dediee oliveconnect_m9_test si vide, jamais la base oliveconnect. Les tests nettoient les cinq collections de cette base dediee avant chaque cas; ne pas y conserver de donnees utiles.

```powershell
mongosh "mongodb://127.0.0.1:27017/oliveconnect_m9_test" --file data/init-db.js
mvn -f backend/pom.xml clean test "-Dtest=ImportServiceTest,ImportValidationServiceTest,ImportPersistenceServiceTest"
```

Sept nouveaux tests d'integration. Aucune execution Maven effectuee dans l'environnement de creation du ZIP. Le test de l'ensemble des seeds, les tests M6/M7/M8 et les contrats HTTP restent a valider. Verifier que l'unite Celsius du fichier et du validateur MongoDB correspond bien a U+00B0 C; ne pas contourner le validateur en cas d'erreur.
