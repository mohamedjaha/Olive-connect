package com.oliveconnect.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.oliveconnect.dto.ImportResult;
import com.oliveconnect.dto.ImportValidationResult;
import com.oliveconnect.dto.ImportValidationResult.DocumentValide;
import com.oliveconnect.dto.ImportValidationResult.Erreur;
import com.oliveconnect.model.MesureExterne;
import com.oliveconnect.model.enums.TypeMesure;
import com.oliveconnect.repository.MesureExterneRepository;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.DataAccessException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Objects;

/** M9.3 : insertion seule. Ne remplace jamais un document existant. */
@Service
public class ImportPersistenceService {
    private static final Logger log = LoggerFactory.getLogger(ImportPersistenceService.class);
    private final MongoTemplate mongo;
    private final MesureExterneRepository mesures;

    public ImportPersistenceService(MongoTemplate mongo, MesureExterneRepository mesures) {
        this.mongo = mongo;
        this.mesures = mesures;
    }

    public ImportResult persister(ImportValidationResult validation) {
        List<Erreur> erreurs = new ArrayList<>(validation.erreurs());
        int inseres = 0, ignores = 0;
        // Les references doivent etre disponibles avant les mesures qui les utilisent.
        var documents = validation.valides().stream()
                .sorted(Comparator.comparingInt(d -> "mesures_externes".equals(d.collection()) ? 1 : 0)).toList();
        for (var item : documents) {
            try {
                boolean insere = "mesures_externes".equals(item.collection())
                        ? insererMesure(item.document()) : insererReference(item);
                if (insere) inseres++; else ignores++;
            } catch (IllegalArgumentException ex) {
                erreur(erreurs, item, ex.getMessage());
            } catch (DataAccessException | com.mongodb.MongoException ex) {
                // Ne pas exposer des donnees personnelles ni les documents BSON dans les logs.
                erreur(erreurs, item, "Ecriture ou lecture MongoDB impossible (" + ex.getClass().getSimpleName() + ")");
            }
        }
        var bilan = new ImportResult(validation.dateLecture(), Instant.now(), validation.documentsLus(),
                validation.valides().size(), inseres, ignores,
                (int) erreurs.stream().filter(e -> e.ligne() > 0).count(), erreurs);
        log.info("M9 import termine : {} lus, {} valides, {} inseres, {} ignores, {} rejetes, {} erreurs, statut={}",
                bilan.lus(), bilan.valides(), bilan.inseres(), bilan.ignores(), bilan.rejetes(), erreurs.size(), bilan.statut());
        return bilan;
    }

    private boolean insererReference(DocumentValide item) {
        JsonNode d = item.document();
        ObjectId id = oid(d, "_id");
        String collection = item.collection();
        if (!List.of("vergers", "ressources", "pressoirs").contains(collection))
            throw new IllegalArgumentException("Collection de reference interdite");
        if (existe(collection, id)) return false;
        // Liste blanche : ne jamais importer des champs arbitraires, par ex. version ou droits.
        Document doc = new Document("_id", id).append("nom", d.path("nom").asText());
        switch (collection) {
            case "vergers" -> {
                ObjectId proprietaire = oid(d, "proprietaireId");
                utilisateurAvecRole(proprietaire, "AGRICULTEUR", "proprietaireId");
                doc.append("proprietaireId", proprietaire).append("variete", d.path("variete").asText())
                        .append("superficieHa", d.path("superficieHa").doubleValue())
                        .append("statut", d.path("statut").asText()).append("localisation", pointBson(d));
                if (d.has("maturite")) doc.append("maturite", d.path("maturite").doubleValue());
            }
            case "ressources" -> {
                List<Document> creneaux = new ArrayList<>();
                for (JsonNode c : d.path("indisponibilites"))
                    creneaux.add(new Document("debut", Date.from(date(c,"debut"))).append("fin", Date.from(date(c,"fin"))));
                doc.append("categorie", d.path("categorie").asText()).append("etat", d.path("etat").asText())
                        .append("indisponibilites", creneaux).append("version", 0L);
            }
            case "pressoirs" -> {
                List<ObjectId> responsables = new ArrayList<>();
                for (JsonNode n : d.path("responsablesIds")) {
                    ObjectId r = new ObjectId(n.path("$oid").asText());
                    utilisateurAvecRole(r, "RESPONSABLE_PRESSOIR", "responsablesIds");
                    responsables.add(r);
                }
                doc.append("localisation", pointBson(d)).append("capaciteTotaleKg", d.path("capaciteTotaleKg").doubleValue())
                        .append("responsablesIds", responsables);
                if (d.has("statut")) doc.append("statut", d.path("statut").asText());
            }
        }
        try { mongo.insert(doc, collection); return true; }
        catch (DuplicateKeyException ex) {
            if (existe(collection, id)) return false;
            throw ex;
        }
    }

    private boolean insererMesure(JsonNode d) {
        ObjectId id = oid(d,"_id");
        MesureExterne mesure = MesureExterne.builder().id(id).source(d.path("source").asText())
                .type(TypeMesure.valueOf(d.path("type").asText())).valeur(d.path("valeur").doubleValue())
                .unite(d.path("unite").asText()).dateMesure(date(d,"dateMesure").truncatedTo(java.time.temporal.ChronoUnit.MILLIS))
                .vergerId(d.has("vergerId") ? oid(d,"vergerId") : null)
                .pressoirId(d.has("pressoirId") ? oid(d,"pressoirId") : null)
                .localisation(d.has("localisation") ? point(d) : null).build();
        var existante = mesures.findById(id);
        if (existante.isPresent()) return verifierIdentique(existante.get(), mesure);
        if (mesure.getVergerId() != null && !existe("vergers", mesure.getVergerId()))
            throw new IllegalArgumentException("vergerId : verger inexistant");
        if (mesure.getPressoirId() != null && !existe("pressoirs", mesure.getPressoirId()))
            throw new IllegalArgumentException("pressoirId : pressoir inexistant");
        try { mesures.insert(mesure); return true; }
        catch (DuplicateKeyException ex) {
            var concurrente = mesures.findById(id);
            if (concurrente.isPresent()) return verifierIdentique(concurrente.get(), mesure);
            throw ex;
        }
    }

    private boolean verifierIdentique(MesureExterne a, MesureExterne b) {
        if (!Objects.equals(a, b)) throw new IllegalArgumentException("_id de mesure deja utilise avec un contenu different");
        return false;
    }
    private boolean existe(String collection, ObjectId id) {
        return mongo.getCollection(collection).find(new Document("_id", id)).projection(new Document("_id",1)).first() != null;
    }
    private void utilisateurAvecRole(ObjectId id, String role, String champ) {
        if (mongo.getCollection("users").find(new Document("_id",id).append("role",role)).first() == null)
            throw new IllegalArgumentException(champ + " : utilisateur absent ou role incompatible");
    }
    private ObjectId oid(JsonNode d, String champ) { return new ObjectId(d.path(champ).path("$oid").asText()); }
    private Instant date(JsonNode d, String champ) { return Instant.parse(d.path(champ).path("$date").asText()); }
    private GeoJsonPoint point(JsonNode d) {
        var c = d.path("localisation").path("coordinates");
        return new GeoJsonPoint(c.get(0).doubleValue(), c.get(1).doubleValue());
    }
    private Document pointBson(JsonNode d) {
        GeoJsonPoint p = point(d);
        return new Document("type","Point").append("coordinates",List.of(p.getX(),p.getY()));
    }
    private void erreur(List<Erreur> erreurs, DocumentValide item, String message) {
        erreurs.add(new Erreur(item.fichier(),item.collection(),item.ligne(),message));
        log.warn("M9 persistance {} / {} document {} : {}", item.fichier(),item.collection(),item.ligne(),message);
    }
}
