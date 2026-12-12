// OliveConnect — initialisation du cluster de sharding (a executer UNE fois)
//
// 1) replica set de l'annuaire (config servers)
var cfg = { _id: "configRS", configsvr: true,
            members: [{ _id: 0, host: "mongo-config:27020" }] };
db.adminCommand({ replSetInitiate: cfg });

// 2) ajout des deux shards (par leur replica set)
sh.addShard("shard1/mongo-shard1:27018");
sh.addShard("shard2/mongo-shard2:27019");

// 3) activation du sharding sur la base
sh.enableSharding("oliveconnect");

// 4) cles de sharding :
//    - donnees metier lues par personne : groupees par agriculteur
sh.shardCollection("oliveconnect.vergers", { proprietaireId: 1 });
//    - collections de volume : repartition uniforme (hache)
sh.shardCollection("oliveconnect.notifications", { _id: "hashed" });

// 5) verification
sh.status();
