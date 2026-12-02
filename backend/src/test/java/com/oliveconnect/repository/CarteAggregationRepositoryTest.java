package com.oliveconnect.repository;

import com.oliveconnect.dto.CarteVergerDonnees;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m8_test",
        "spring.data.mongodb.database=oliveconnect_m8_test",
        "spring.data.mongodb.auto-index-creation=false"
})
class CarteAggregationRepositoryTest {
    private static final String BASE = "oliveconnect_m8_test";
    private static final Instant DEBUT = Instant.parse("2026-11-01T00:00:00Z");
    private static final Instant FIN = Instant.parse("2026-12-01T00:00:00Z");
    private static final Instant MAINTENANT = Instant.parse("2026-12-02T00:00:00Z");
    private static final Instant JOUR = Instant.parse("2026-11-15T00:00:00Z");
    @Autowired MongoTemplate mongo;
    @Autowired CarteAggregationRepository repository;
    private final Map<String,List<ObjectId>> crees = new HashMap<>();
    private final ObjectId proprietaire = new ObjectId();
    private final ObjectId chef = new ObjectId();

    @BeforeEach void verifierBase() {
        assertEquals(BASE, mongo.getDb().getName());
        for (String c : List.of("vergers", "tournees", "mesures_externes")) {
            Document info = mongo.getDb().listCollections().filter(new Document("name", c)).first();
            assertNotNull(info, "Initialiser la base M8 avant les tests : " + c);
            assertTrue(info.get("options", Document.class).containsKey("validator"));
        }
    }

    @AfterEach void nettoyer() {
        if (!BASE.equals(mongo.getDb().getName())) return;
        crees.forEach((c, ids) -> mongo.getCollection(c).deleteMany(new Document("_id", new Document("$in", ids))));
    }

    @Test void rendementParVergerSansDoubleComptage() {
        ObjectId a = verger(proprietaire, 2.0, 70.0);
        ObjectId b = verger(proprietaire, 4.0, 60.0);
        tournee("TERMINEE", JOUR, etape(a, 3000, 1, true), etape(b, 5000, 2, true));
        tournee("TERMINEE", JOUR, etape(a, 1000, 1, true));
        assertEquals(2000.0, lire(a).rendement().kgHa().doubleValue(), 0.001);
        assertEquals(4000.0, lire(a).rendement().quantiteRecolteeKg().doubleValue(), 0.001);
        assertEquals(1250.0, lire(b).rendement().kgHa().doubleValue(), 0.001);
    }

    @Test void periodeEtStatut() {
        ObjectId a = verger(proprietaire, 2.0, null);
        tournee("TERMINEE", DEBUT, etape(a, 600, 1, true));
        tournee("TERMINEE", FIN, etape(a, 999, 1, true));
        tournee("ANNULEE", JOUR, etape(a, 999, 1, true));
        tournee("EN_COURS", JOUR, etape(a, 999, 1, false));
        tournee("TERMINEE", DEBUT.minusSeconds(1), etape(a, 999, 1, true));
        assertEquals(300.0, lire(a).rendement().kgHa().doubleValue(), 0.001);
        assertEquals("DATE_FIN_REELLE_SINON_DATE_FIN_PLANIFIEE", lire(a).rendement().conventionDate());
    }

    @Test void derniereMesureEtRepliVerger() {
        ObjectId a = verger(proprietaire, 2.0, 70.0);
        ObjectId b = verger(proprietaire, 2.0, 62.0);
        ObjectId c = verger(proprietaire, 2.0, null);
        mesure(a, 75, JOUR.minusSeconds(86400));
        mesure(a, 85, JOUR);
        mesure(a, 95, MAINTENANT.plusSeconds(86400));
        assertEquals(85.0, lire(a).maturite().doubleValue(), 0.001);
        assertEquals(JOUR, lire(a).dateMaturite());
        assertEquals("TEST_M8", lire(a).sourceMaturite());
        assertEquals(62.0, lire(b).maturite().doubleValue(), 0.001);
        assertEquals("VERGER", lire(b).sourceMaturite());
        assertNull(lire(b).dateMaturite());
        assertNull(lire(c).maturite());
    }

    @Test void rendementAbsentOuSuperficieNulle() {
        ObjectId a = verger(proprietaire, 2.0, null);
        ObjectId b = verger(proprietaire, 0.0, null);
        tournee("TERMINEE", JOUR, etape(b, 300, 1, true));
        assertNull(lire(a).rendement().kgHa());
        assertEquals("non renseigné", lire(a).rendement().indication());
        assertNull(lire(b).rendement().kgHa());
        assertEquals("non renseigné", lire(b).rendement().indication());
    }

    @Test void poidsZeroAmbiguNeProduitPasUnRendementPartiel() {
        ObjectId a = verger(proprietaire, 2.0, 70.0);
        tournee("TERMINEE", JOUR, etape(a, 200, 1, true));
        tournee("TERMINEE", JOUR, etape(a, 0, 1, true));
        assertNull(lire(a).rendement().kgHa());
        assertEquals("non renseigné", lire(a).rendement().indication());
    }

    @Test void filtreProprietaireEtPeriodeInvalide() {
        ObjectId a = verger(proprietaire, 2.0, 70.0);
        ObjectId b = verger(new ObjectId(), 3.0, 60.0);
        assertEquals(List.of(a.toHexString()), repository.chercher(proprietaire, null, DEBUT, FIN, MAINTENANT)
                .stream().map(CarteVergerDonnees::id).toList());
        assertTrue(repository.chercher(proprietaire, b, DEBUT, FIN, MAINTENANT).isEmpty());
        assertThrows(IllegalArgumentException.class, () -> repository.chercher(proprietaire, null, FIN, DEBUT, MAINTENANT));
    }

    private CarteVergerDonnees lire(ObjectId id) {
        return repository.chercher(null, id, DEBUT, FIN, MAINTENANT).getFirst();
    }
    private ObjectId inserer(String collection, Document d) {
        ObjectId id = new ObjectId();
        d.put("_id", id);
        crees.computeIfAbsent(collection, k -> new ArrayList<>()).add(id);
        mongo.getCollection(collection).insertOne(d);
        return id;
    }
    private ObjectId verger(ObjectId owner, double surface, Double maturite) {
        Document d = new Document("proprietaireId", owner).append("nom", "Test M8")
                .append("superficieHa", surface).append("variete", "Chemlali").append("statut", "DISPONIBLE")
                .append("localisation", new Document("type", "Point").append("coordinates", List.of(10.76, 34.74)));
        if (maturite != null) d.append("maturite", maturite);
        return inserer("vergers", d);
    }
    private Document etape(ObjectId verger, double kg, int ordre, boolean finie) {
        return new Document("vergerId", verger).append("ordre", ordre)
                .append("avancement", finie ? 100 : 50).append("quantiteRecolteeKg", kg);
    }
    private void tournee(String statut, Instant fin, Document... etapes) {
        inserer("tournees", new Document("chefEquipeId", chef).append("statut", statut)
                .append("dateDebut", Date.from(fin.minusSeconds(3600))).append("dateFin", Date.from(fin))
                .append("etapes", List.of(etapes)));
    }
    private void mesure(ObjectId verger, double valeur, Instant date) {
        inserer("mesures_externes", new Document("vergerId", verger).append("type", "MATURITE")
                .append("source", "TEST_M8").append("unite", "%").append("valeur", valeur)
                .append("dateMesure", Date.from(date)));
    }
}
