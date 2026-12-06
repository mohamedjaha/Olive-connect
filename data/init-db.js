// OliveConnect - Initialisation MongoDB (validateurs + index)
//
// Source de verite unique : data/init-db-config.json (partagee avec les tests
// backend via MongoSchemaInitializer). Ce script est execute automatiquement
// par le service one-shot `mongo-init` du Compose (audit C6), et peut aussi
// etre lance a la main :
//   mongosh --file data/init-db.js  (depuis la racine du depot)
//
// Non destructif : sur une base deja peuplee, l'initialisation est sautee.

(function() {
    var CHEMINS = ['init-db-config.json', 'data/init-db-config.json', '/init-db-config.json'];
    var config = null;
    for (var i = 0; i < CHEMINS.length; i++) {
        try {
            config = JSON.parse(fs.readFileSync(CHEMINS[i], 'utf8'));
            break;
        } catch (e) { /* chemin suivant */ }
    }
    if (config === null) {
        throw new Error('init-db-config.json introuvable (mount Compose ou cwd=data)');
    }
    config = config.collections;

    if (db.getCollectionNames().length > 0) {
        // Base deja peuplee : on ALIGNE les validateurs et les index (aucune
        // donnee touchee). C'est ce qui permet d'ajouter une valeur d'enum
        // (ex : DEMANDE_CREEE) sans reconstruire la base.
        print('Base deja peuplee (' + db.getCollectionNames().length
            + ' collections) : alignement des validateurs, aucune donnee touchee.');
        config.forEach(function(c) {
            if (db.getCollectionNames().indexOf(c.name) !== -1) {
                var r = db.runCommand({ collMod: c.name,
                                        validator: c.options.validator,
                                        validationLevel: c.options.validationLevel || 'strict',
                                        validationAction: c.options.validationAction || 'error' });
                if (!r.ok) throw new Error('collMod ' + c.name + ' : ' + r.errmsg);
            } else {
                var cr = db.createCollection(c.name, c.options);
                if (!cr.ok) throw new Error(c.name);
            }
            c.indexes.forEach(function(idx) {
                db.getCollection(c.name).createIndex(idx.key, idx.options);
            });
        });
        print('ALIGNEMENT TERMINE');
        return;
    }

    config.forEach(function(c) {
        var r = db.createCollection(c.name, c.options);
        if (r.ok !== 1) throw new Error(c.name);
        c.indexes.forEach(function(idx) {
            db.getCollection(c.name).createIndex(idx.key, idx.options);
        });
        print(c.name + ' : OK');
    });

    print('INITIALISATION TERMINEE');
})();
