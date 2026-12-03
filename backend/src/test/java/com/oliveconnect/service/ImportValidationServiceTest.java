package com.oliveconnect.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.oliveconnect.dto.ImportLectureResult;
import com.oliveconnect.dto.ImportLectureResult.FichierLu;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class ImportValidationServiceTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private final ImportValidationService service = new ImportValidationService();
    private final Instant maintenant = Instant.parse("2026-12-03T19:00:00Z");
    private ObjectNode lire(String json) throws Exception { return (ObjectNode) mapper.readTree(json); }
    private ObjectNode verger() throws Exception { return lire("""
        {"_id":{"$oid":"6b089474bae504409c305a94"},"nom":"V","variete":"Chemlali",
         "superficieHa":5,"statut":"DISPONIBLE","maturite":80,
         "proprietaireId":{"$oid":"6b09a308b696aa11fe816319"},
         "localisation":{"type":"Point","coordinates":[10.76,34.74]}}
        """); }
    private ObjectNode mesure() throws Exception { return lire("""
        {"_id":{"$oid":"6b09ac09b696aa11fe81632a"},"source":"dynamic.json","type":"MATURITE",
         "valeur":85,"unite":"%","dateMesure":{"$date":"2026-11-27T08:00:00Z"},
         "vergerId":{"$oid":"6b089474bae504409c305a94"}}
        """); }
    private ObjectNode ressource() throws Exception { return lire("""
        {"_id":{"$oid":"6b09a6afb696aa11fe81631f"},"nom":"Tracteur","categorie":"TRACTEUR",
         "etat":"OPERATIONNELLE","indisponibilites":[{"debut":{"$date":"2026-12-20T08:00:00Z"},"fin":{"$date":"2026-12-20T12:00:00Z"}}]}
        """); }
    private ObjectNode pressoir() throws Exception { return lire("""
        {"_id":{"$oid":"6b09a7dfb696aa11fe816324"},"nom":"P","capaciteTotaleKg":10000,
         "localisation":{"type":"Point","coordinates":[10.76,34.74]},
         "responsablesIds":[{"$oid":"6b09a7c9b696aa11fe816323"}]}
        """); }
    private com.oliveconnect.dto.ImportValidationResult valider(String collection, JsonNode... docs) {
        return service.valider(new ImportLectureResult(maintenant,
                List.of(new FichierLu("test.json", Map.of(collection, List.of(docs)), null))));
    }
    private void rejete(String collection, JsonNode d) {
        var r = valider(collection, d);
        assertFalse(r.reussi()); assertEquals(1, r.documentsRejetes()); assertTrue(r.valides().isEmpty());
    }
    @Test void accepteLesQuatreCollections() throws Exception {
        for (var e : Map.of("vergers", verger(), "ressources", ressource(), "pressoirs", pressoir(), "mesures_externes", mesure()).entrySet()) {
            var r = valider(e.getKey(), e.getValue()); assertTrue(r.reussi(), r.erreurs().toString()); assertEquals(1, r.valides().size());
        }
    }
    @Test void refuseSuperficieNegativeOuNulle() throws Exception {
        rejete("vergers", verger().put("superficieHa", -1)); rejete("vergers", verger().put("superficieHa", 0));
    }
    @Test void refuseChampObligatoireAbsent() throws Exception {
        var d = verger(); d.remove("nom"); rejete("vergers", d);
    }
    @Test void refuseCoordonneesInvalides() throws Exception {
        var d = verger(); ((ObjectNode) d.get("localisation")).putArray("coordinates").add(10).add(91); rejete("vergers", d);
    }
    @Test void refuseMaturiteHorsBornes() throws Exception {
        rejete("mesures_externes", mesure().put("valeur", -1)); rejete("mesures_externes", mesure().put("valeur", 101));
    }
    @Test void refuseMauvaiseUniteEtRattachementAbsent() throws Exception {
        rejete("mesures_externes", mesure().put("unite", "kg")); var d = mesure(); d.remove("vergerId"); rejete("mesures_externes", d);
    }
    @Test void accepteTemperatureNegativeMaisPasPluieNegative() throws Exception {
        var d = mesure(); d.remove("vergerId"); d.put("type", "TEMPERATURE").put("valeur", -3).put("unite", "\u00b0C");
        d.set("localisation", verger().get("localisation")); assertTrue(valider("mesures_externes", d).reussi());
        d.put("type", "PRECIPITATION").put("unite", "mm"); rejete("mesures_externes", d);
    }
    @Test void refuseDateFuture() throws Exception {
        var d = mesure(); ((ObjectNode)d.get("dateMesure")).put("$date", "2027-01-01T00:00:00Z"); rejete("mesures_externes", d);
    }
    @Test void refuseCreneauInverse() throws Exception {
        var d = ressource(); var c = (ObjectNode)d.get("indisponibilites").get(0); c.set("fin", c.get("debut")); rejete("ressources", d);
    }
    @Test void refuseCapaciteNegative() throws Exception { rejete("pressoirs", pressoir().put("capaciteTotaleKg", -1)); }
    @Test void conserveValidesEtRejetteDoublon() throws Exception {
        var d = mesure(); var mauvais = mesure().put("valeur", 999); var r = valider("mesures_externes", mauvais, d, d);
        assertEquals(3, r.documentsLus()); assertEquals(1, r.valides().size()); assertEquals(2, r.documentsRejetes()); assertEquals(3, r.erreurs().get(1).ligne());
    }
    @Test void erreurFichierNeBloquePasAutreSource() throws Exception {
        var r = service.valider(new ImportLectureResult(maintenant, List.of(
                new FichierLu("reference.json", Map.of(), "Fichier absent"),
                new FichierLu("dynamic.json", Map.of("mesures_externes", List.of(mesure())), null))));
        assertFalse(r.reussi()); assertEquals(1, r.valides().size()); assertEquals(0, r.documentsRejetes()); assertEquals(1, r.erreurs().size());
    }
}
