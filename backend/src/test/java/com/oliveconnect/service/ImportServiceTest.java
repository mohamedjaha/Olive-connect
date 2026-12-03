package com.oliveconnect.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.oliveconnect.dto.ImportLectureResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class ImportServiceTest {
    @TempDir Path dossier;
    private ImportService service;

    @BeforeEach
    void preparer() throws IOException {
        service = new ImportService(new ObjectMapper(), dossier.toString());
        ecrire("reference.json", """
                {"vergers":[{"_id":{"$oid":"6b089474bae504409c305a94"}}],
                 "ressources":[],"pressoirs":[]}
                """);
        ecrire("dynamic.json", """
                {"mesures_externes":[{"type":"TEMPERATURE","valeur":24.5,"unite":"\u00b0C",
                  "dateMesure":{"$date":"2026-11-27T08:00:00Z"}}]}
                """);
    }

    @Test void litLesDeuxSourcesEtPreserveExtendedJson() {
        var r = service.lireSources();
        assertTrue(r.reussi());
        assertEquals(2, r.totalDocuments());
        assertEquals("6b089474bae504409c305a94", r.fichiers().get(0).collections()
                .get("vergers").getFirst().path("_id").path("$oid").asText());
        var mesure = r.fichiers().get(1).collections().get("mesures_externes").getFirst();
        assertEquals("2026-11-27T08:00:00Z", mesure.path("dateMesure").path("$date").asText());
        assertEquals("\u00b0C", mesure.path("unite").asText());
    }

    @Test void fichierAbsentNeBloquePasAutreSource() throws IOException {
        Files.delete(dossier.resolve("reference.json"));
        verifierErreurReference();
    }

    @Test void jsonMalFormeNeBloquePasAutreSource() throws IOException {
        ecrire("reference.json", "{\"vergers\": [");
        verifierErreurReference();
    }

    @Test void refuseCollectionObligatoireAbsente() throws IOException {
        ecrire("reference.json", "{\"vergers\":[],\"ressources\":[]}");
        verifierErreurReference();
    }

    @Test void refuseClesDupliquees() throws IOException {
        ecrire("reference.json", "{\"vergers\":[],\"vergers\":[],\"ressources\":[],\"pressoirs\":[]}");
        verifierErreurReference();
    }

    @Test void refuseContenuApresObjetJson() throws IOException {
        ecrire("reference.json", "{\"vergers\":[],\"ressources\":[],\"pressoirs\":[]} {}");
        verifierErreurReference();
    }

    @Test void relitFichierModifieAuProchainPassage() throws IOException {
        assertEquals(2, service.lireSources().totalDocuments());
        ecrire("dynamic.json", "{\"mesures_externes\":[]}");
        assertEquals(1, service.lireSources().totalDocuments());
    }

    private void verifierErreurReference() {
        ImportLectureResult r = service.lireSources();
        assertFalse(r.reussi());
        assertFalse(r.fichiers().get(0).reussi());
        assertTrue(r.fichiers().get(1).reussi());
        assertEquals(1, r.totalDocuments());
    }

    private void ecrire(String nom, String texte) throws IOException {
        Files.writeString(dossier.resolve(nom), texte, StandardCharsets.UTF_8);
    }
}
