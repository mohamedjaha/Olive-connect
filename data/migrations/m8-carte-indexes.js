// M8.1 : migration additive, a appliquer a la base locale deja initialisee.
if (!['vergers', 'mesures_externes', 'tournees'].every(n => db.getCollectionNames().includes(n))) {
    throw new Error('Base OliveConnect non initialisee');
}
db.vergers.createIndex({proprietaireId: 1}, {name: 'idx_vergers_proprietaire'});
db.mesures_externes.createIndex({vergerId: 1, type: 1, unite: 1, dateMesure: -1, _id: -1}, {name: 'idx_mesures_verger_type_date'});
db.tournees.createIndex({'etapes.vergerId': 1, statut: 1}, {name: 'idx_tournees_verger_statut'});
print('M8 : index crees');
