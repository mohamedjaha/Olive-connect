package com.oliveconnect.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.oliveconnect.dto.ImportLectureResult;
import com.oliveconnect.dto.ImportResult;
import com.oliveconnect.model.enums.TypeMesure;
import com.oliveconnect.repository.MesureExterneRepository;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m9_test",
        "spring.data.mongodb.database=oliveconnect_m9_test",
        "spring.data.mongodb.auto-index-creation=false",
        "oliveconnect.imports.enabled=false"
})
class ImportPersistenceServiceTest {
    @Autowired MongoTemplate mongo;
    @Autowired ObjectMapper mapper;
    @Autowired ImportValidationService validation;
    @Autowired ImportPersistenceService persistence;
    @Autowired MesureExterneRepository mesures;
    private ObjectId proprietaire, verger, mesure;

    @BeforeEach
    void preparer() {
        assertThat(mongo.getDb().getName()).isEqualTo("oliveconnect_m9_test");
        assertThat(mongo.getCollectionNames()).containsAll(Set.of("users", "vergers", "ressources", "pressoirs", "mesures_externes"));
        // Nettoyage limite a la base de test dediee, sans supprimer ses validateurs.
        for (String collection : List.of("mesures_externes", "vergers", "ressources", "pressoirs", "users"))
            mongo.getCollection(collection).deleteMany(new Document());
        proprietaire = new ObjectId(); verger = new ObjectId(); mesure = new ObjectId();
        mongo.getCollection("users").insertOne(new Document("_id",proprietaire).append("nom","Test")
                .append("prenom","M9").append("email","m9@example.invalid").append("role","AGRICULTEUR").append("actif",true));
    }

    @Test void insereReferencePuisMesure() throws Exception {
        var r = importer(List.of(verger("Initial")), List.of(maturite(mesure, verger, 85)));
        assertThat(r.inseres()).isEqualTo(2);
        assertThat(r.erreurs()).isEmpty();
        assertThat(mesures.findById(mesure).orElseThrow().getValeur()).isEqualTo(85.0);
    }

    @Test void reimportIdentiqueSansDoublon() throws Exception {
        var refs = List.of(verger("Initial")); var dyn = List.of(maturite(mesure, verger, 85));
        importer(refs,dyn);
        var r = importer(refs,dyn);
        assertThat(r.inseres()).isZero(); assertThat(r.ignores()).isEqualTo(2);
        assertThat(r.erreurs()).isEmpty(); assertThat(mesures.count()).isEqualTo(1);
    }

    @Test void conserveModificationIntranet() throws Exception {
        importer(List.of(verger("Initial")),List.of());
        mongo.getCollection("vergers").updateOne(new Document("_id",verger),new Document("$set",new Document("nom","Modifie")));
        var r = importer(List.of(verger("Initial")),List.of());
        assertThat(r.ignores()).isEqualTo(1);
        assertThat(mongo.getCollection("vergers").find(new Document("_id",verger)).first().getString("nom")).isEqualTo("Modifie");
    }

    @Test void rejetteMesureModifieeAvecMemeId() throws Exception {
        importer(List.of(verger("Initial")),List.of(maturite(mesure,verger,85)));
        var r = importer(List.of(),List.of(maturite(mesure,verger,90)));
        assertThat(r.rejetes()).isEqualTo(1); assertThat(r.statut()).isEqualTo("ERREURS");
        assertThat(mesures.findById(mesure).orElseThrow().getValeur()).isEqualTo(85.0);
    }

    @Test void rejetteReferenceInexistanteSansBloquerAutresDocuments() throws Exception {
        var r = importer(List.of(verger("Initial")),List.of(maturite(new ObjectId(),new ObjectId(),50),maturite(mesure,verger,85)));
        assertThat(r.rejetes()).isEqualTo(1); assertThat(r.inseres()).isEqualTo(2);
        assertThat(mesures.count()).isEqualTo(1);
    }

    @Test void rejetteMaturiteInvalideAvantEcriture() throws Exception {
        var r = importer(List.of(verger("Initial")),List.of(maturite(mesure,verger,150)));
        assertThat(r.rejetes()).isEqualTo(1); assertThat(r.inseres()).isEqualTo(1); assertThat(mesures.count()).isZero();
    }

    @Test void conserveHistoriqueEtRecupereDerniereMesure() throws Exception {
        importer(List.of(verger("Initial")),List.of(maturite(mesure,verger,85)));
        var nouvelle = maturite(new ObjectId(),verger,92);
        ((com.fasterxml.jackson.databind.node.ObjectNode) nouvelle.path("dateMesure")).put("$date","2026-11-28T08:00:00Z");
        var r = importer(List.of(),List.of(nouvelle));
        assertThat(r.inseres()).isEqualTo(1); assertThat(mesures.count()).isEqualTo(2);
        assertThat(mesures.findFirstByVergerIdAndTypeOrderByDateMesureDescIdDesc(verger,TypeMesure.MATURITE).orElseThrow().getValeur()).isEqualTo(92.0);
    }

    private ImportResult importer(List<JsonNode> refs,List<JsonNode> dyn) {
        var lecture = new ImportLectureResult(Instant.parse("2026-12-03T20:00:00Z"),List.of(
                new ImportLectureResult.FichierLu("reference.json",Map.of("vergers",refs,"ressources",List.of(),"pressoirs",List.of()),null),
                new ImportLectureResult.FichierLu("dynamic.json",Map.of("mesures_externes",dyn),null)));
        return persistence.persister(validation.valider(lecture));
    }
    private JsonNode verger(String nom) throws Exception {
        return mapper.readTree("""
                {"_id":{"$oid":"%s"},"nom":"%s","variete":"Chemlali","superficieHa":5,
                "statut":"DISPONIBLE","localisation":{"type":"Point","coordinates":[10.76,34.74]},
                "proprietaireId":{"$oid":"%s"}}
                """.formatted(verger,nom,proprietaire));
    }
    private JsonNode maturite(ObjectId id,ObjectId v,int valeur) throws Exception {
        return mapper.readTree("""
                {"_id":{"$oid":"%s"},"source":"dynamic.json","type":"MATURITE","valeur":%d,
                "unite":"%%","dateMesure":{"$date":"2026-11-27T08:00:00Z"},"vergerId":{"$oid":"%s"}}
                """.formatted(id,valeur,v));
    }
}
