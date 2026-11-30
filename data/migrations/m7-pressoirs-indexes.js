// Appliquer a une base OliveConnect deja initialisee (mongosh --file).
for (const nom of ['pressoirs', 'receptions']) {
    if (!db.getCollectionNames().includes(nom)) throw new Error('Collection absente : ' + nom);
}
print(db.pressoirs.createIndex({ responsablesIds: 1 }, { name: 'idx_pressoirs_responsables' }));
print(db.receptions.createIndex({ pressoirId: 1, statut: 1 }, { name: 'idx_receptions_pressoir_statut' }));
