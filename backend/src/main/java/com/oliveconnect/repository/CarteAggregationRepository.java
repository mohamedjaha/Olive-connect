package com.oliveconnect.repository;

import com.oliveconnect.dto.CarteVergerDonnees;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Objects;

/** Lecture uniquement. Une aggregation serveur, sans requete par verger. */
@Repository
public class CarteAggregationRepository {
    private final MongoTemplate mongo;

    public CarteAggregationRepository(MongoTemplate mongo) { this.mongo = mongo; }

    /**
     * Scope INTERNE : proprietaireId null signifie tous les vergers.
     * Le futur service doit imposer les droits avant d'appeler cette methode.
     * Periode de rendement [debut, fin[ en UTC, distincte de la maturite actuelle.
     */
    public List<CarteVergerDonnees> chercher(ObjectId proprietaireId, ObjectId vergerId,
                                             Instant debut, Instant fin, Instant maintenant) {
        Objects.requireNonNull(debut, "debut");
        Objects.requireNonNull(fin, "fin");
        Objects.requireNonNull(maintenant, "maintenant");
        if (!Date.from(debut).before(Date.from(fin))) {
            throw new IllegalArgumentException("Periode invalide : debut < fin");
        }
        List<Document> pipeline = pipeline(proprietaireId, vergerId, debut, fin, maintenant);
        List<CarteVergerDonnees> resultats = new ArrayList<>();
        for (Document d : mongo.getCollection("vergers").aggregate(pipeline)) {
            resultats.add(convertir(d, debut, fin));
        }
        return resultats;
    }

    private List<Document> pipeline(ObjectId proprietaireId, ObjectId vergerId,
                                     Instant debut, Instant fin, Instant maintenant) {
        Document filtre = new Document("localisation.type", "Point");
        if (proprietaireId != null) filtre.append("proprietaireId", proprietaireId);
        if (vergerId != null) filtre.append("_id", vergerId);
        List<Document> mesures = List.of(
                new Document("$match", new Document("type", "MATURITE")
                        .append("unite", "%")
                        .append("dateMesure", new Document("$type", "date").append("$lte", Date.from(maintenant)))
                        .append("valeur", new Document("$type", "number").append("$gte", 0).append("$lte", 100))),
                new Document("$sort", new Document("dateMesure", -1).append("_id", -1)),
                new Document("$limit", 1),
                new Document("$project", new Document("_id", 0).append("valeur", 1)
                        .append("source", 1).append("dateMesure", 1)));

        // La jointure utilise l'index multikey sur etapes.vergerId.
        // Apres unwind, filtrer de nouveau le verger pour ne jamais additionner
        // les quantites des autres vergers d'une meme tournee.
        List<Document> recoltes = List.of(
                new Document("$match", new Document("statut", "TERMINEE")),
                new Document("$unwind", "$etapes"),
                new Document("$match", new Document("etapes.avancement", 100)
                        .append("$expr", new Document("$eq", List.of("$etapes.vergerId", "$$verger")))),
                new Document("$set", new Document("dateReference", new Document("$ifNull",
                        List.of("$etapes.dateFinReelle", "$dateFin")))),
                new Document("$match", new Document("dateReference", new Document("$type", "date")
                        .append("$gte", Date.from(debut)).append("$lt", Date.from(fin)))),
                new Document("$group", new Document("_id", null)
                        .append("somme", new Document("$sum", new Document("$cond", List.of(
                                poidsPositif(), "$etapes.quantiteRecolteeKg", 0))))
                        .append("nombre", new Document("$sum", 1))
                        .append("nonRenseigne", new Document("$sum", new Document("$cond", List.of(
                                poidsPositif(), 0, 1))))
                        .append("datesPlanifiees", new Document("$sum", new Document("$cond", List.of(
                                new Document("$eq", List.of(new Document("$type", "$etapes.dateFinReelle"), "date")), 0, 1))))));
        return List.of(
                new Document("$match", filtre),
                new Document("$lookup", new Document("from", "mesures_externes")
                        .append("localField", "_id").append("foreignField", "vergerId")
                        .append("pipeline", mesures).append("as", "mesures")),
                new Document("$lookup", new Document("from", "tournees")
                        .append("localField", "_id").append("foreignField", "etapes.vergerId")
                        .append("let", new Document("verger", "$_id"))
                        .append("pipeline", recoltes).append("as", "recoltes")),
                new Document("$project", new Document("nom", 1).append("superficieHa", 1)
                        .append("variete", 1).append("localisation", 1).append("statut", 1)
                        .append("maturite", 1).append("mesures", 1).append("recoltes", 1)),
                new Document("$sort", new Document("_id", 1)));
    }

    // M6 initialise quantiteRecolteeKg a zero et ne permet pas de distinguer
    // zero mesure et zero par defaut. Ne pas produire un rendement trompeur.
    private Document poidsPositif() {
        return new Document("$and", List.of(new Document("$isNumber", "$etapes.quantiteRecolteeKg"),
                new Document("$gt", List.of("$etapes.quantiteRecolteeKg", 0))));
    }

    private CarteVergerDonnees convertir(Document d, Instant debut, Instant fin) {
        Document mesure = premier(d, "mesures");
        Double maturite = nombre(mesure == null ? d.get("maturite") : mesure.get("valeur"));
        if (maturite != null && (maturite < 0 || maturite > 100)) maturite = null;
        String sourceMaturite = maturite == null ? null : mesure == null ? "VERGER" : mesure.getString("source");
        Instant dateMaturite = mesure == null || mesure.getDate("dateMesure") == null ? null : mesure.getDate("dateMesure").toInstant();
        Document rec = premier(d, "recoltes");
        Double superficie = nombre(d.get("superficieHa"));
        Double quantite = rec == null || ((Number) rec.get("nonRenseigne")).longValue() > 0 ? null : nombre(rec.get("somme"));
        Double kgHa = superficie != null && superficie > 0 && quantite != null ? nombre(quantite / superficie) : null;
        String convention = rec == null ? null : ((Number) rec.get("datesPlanifiees")).longValue() > 0
                ? "DATE_FIN_REELLE_SINON_DATE_FIN_PLANIFIEE" : "DATE_FIN_REELLE";
        CarteVergerDonnees.Rendement rendement = new CarteVergerDonnees.Rendement(kgHa, quantite,
                "TOURNEES_ETAPES_TERMINEES", debut, fin, convention, kgHa == null ? "non renseigné" : null);
        Document localisation = d.get("localisation", Document.class);
        List<?> coords = localisation == null ? null : localisation.getList("coordinates", Object.class);
        Double longitude = coords != null && coords.size() == 2 ? nombre(coords.get(0)) : null;
        Double latitude = coords != null && coords.size() == 2 ? nombre(coords.get(1)) : null;
        return new CarteVergerDonnees(d.getObjectId("_id").toHexString(), d.getString("nom"), superficie,
                d.getString("variete"), longitude, latitude, d.getString("statut"), maturite, sourceMaturite,
                dateMaturite, rendement);
    }

    private Document premier(Document d, String cle) {
        List<Document> liste = d.getList(cle, Document.class);
        return liste == null || liste.isEmpty() ? null : liste.getFirst();
    }

    private Double nombre(Object v) {
        if (!(v instanceof Number n)) return null;
        double x = n.doubleValue();
        return Double.isFinite(x) ? x : null;
    }
}
