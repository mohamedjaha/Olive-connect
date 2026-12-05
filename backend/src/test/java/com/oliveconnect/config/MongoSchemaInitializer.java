package com.oliveconnect.config;

import org.bson.Document;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import com.mongodb.client.model.IndexOptions;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Applique le schema MongoDB (validateurs + index) d'une base, comme le fait
 * {@code data/init-db.js}. Source de verite unique : {@code init-db-config.json}.
 *
 * <p>Audit C6 : les 51 tests backend echouaient sur une base neuve parce que le
 * script d'initialisation n'etait jamais execute pour les bases de test. Ce
 * bean est enregistre dans chaque contexte de test (voir {@code spring.factories})
 * et applique le schema au demarrage du contexte :
 * <ul>
 *   <li>collection absente → creee avec son validateur ;</li>
 *   <li>collection existante sans validateur → validateur ajoute (collMod) ;</li>
 *   <li>index crees de facon idempotente.</li>
 * </ul>
 * Aucune donnee n'est jamais supprimee.
 */
public class MongoSchemaInitializer implements InitializingBean {

    /** Chemins possibles de la config, selon le repertoire de lancement. */
    private static final List<Path> CHEMINS = List.of(
            Paths.get("..", "data", "init-db-config.json"),
            Paths.get("data", "init-db-config.json"));

    private final MongoTemplate mongo;

    public MongoSchemaInitializer(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void afterPropertiesSet() {
        appliquer(mongo);
    }

    /** Applique validateurs et index ; idempotent, jamais destructif. */
    public static void appliquer(MongoTemplate mongo) {
        Document config = chargerConfig();
        var db = mongo.getDb();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> collections = (List<Map<String, Object>>) config.get("collections");
        for (Map<String, Object> collection : collections) {
            String nom = (String) collection.get("name");
            @SuppressWarnings("unchecked")
            Map<String, Object> options = (Map<String, Object>) collection.get("options");

            boolean existe = db.listCollections().filter(new Document("name", nom)).first() != null;
            if (!existe) {
                db.runCommand(creer(nom, options));
            }
            // Toujours collMod : aligne le validateur (cree ou corrige), sans
            // toucher aux documents existants.
            db.runCommand(collMod(nom, options));
            // Les index sont decrits au niveau de la collection, a cote des
            // options (meme structure que data/init-db.js).
            appliquerIndexes(mongo, nom, collection.get("indexes"));
        }
    }

    private static Document chargerConfig() {
        for (Path chemin : CHEMINS) {
            if (Files.exists(chemin)) {
                try {
                    return Document.parse(Files.readString(chemin));
                } catch (IOException exception) {
                    throw new UncheckedIOException(exception);
                }
            }
        }
        throw new IllegalStateException(
                "init-db-config.json introuvable (attendu dans data/ a la racine du depot)");
    }

    private static Document creer(String nom, Map<String, Object> options) {
        return new Document("create", nom)
                .append("validator", toJson(options.get("validator")))
                .append("validationLevel", options.getOrDefault("validationLevel", "strict"))
                .append("validationAction", options.getOrDefault("validationAction", "error"));
    }

    private static Document collMod(String nom, Map<String, Object> options) {
        return new Document("collMod", nom)
                .append("validator", toJson(options.get("validator")))
                .append("validationLevel", options.getOrDefault("validationLevel", "strict"))
                .append("validationAction", options.getOrDefault("validationAction", "error"));
    }

    private static boolean aUnValidateur(com.mongodb.client.MongoDatabase db, String nom) {        Document info = db.listCollections().filter(new Document("name", nom)).first();
        Document options = info == null ? null : info.get("options", Document.class);
        return options != null && options.containsKey("validator");
    }

    @SuppressWarnings("unchecked")
    private static void appliquerIndexes(MongoTemplate mongo, String nom, Object indexesBruts) {
        if (!(indexesBruts instanceof List<?> indexList)) {
            return;
        }
        for (Object o : indexList) {
            Map<String, Object> index = (Map<String, Object>) o;
            Map<String, Object> cle = (Map<String, Object>) index.get("key");
            Map<String, Object> options = index.get("options") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m : Map.of();
            IndexOptions io = new IndexOptions();
            if (options.get("name") != null) io.name(String.valueOf(options.get("name")));
            if (options.get("unique") != null) io.unique((Boolean) options.get("unique"));
            if (options.get("sparse") != null) io.sparse((Boolean) options.get("sparse"));
            if (options.get("default_language") != null) {
                io.defaultLanguage(String.valueOf(options.get("default_language")));
            }
            if (options.get("weights") instanceof Map<?, ?> poids) {
                Map<String, Integer> poidsEntiers = new HashMap<>();
                poids.forEach((k, v) -> poidsEntiers.put(String.valueOf(k), ((Number) v).intValue()));
                io.weights(new Document(poidsEntiers));
            }
            mongo.getCollection(nom).createIndex(new Document(cle), io);
        }
    }

    @SuppressWarnings("unchecked")
    private static Document toJson(Object bson) {
        if (bson instanceof Document document) {
            return document;
        }
        return new Document((Map<String, Object>) bson);
    }
}
