package com.oliveconnect.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Contrat Swagger/OpenAPI : le scheme bearerAuth doit etre declare ET applique
 * globalement, sinon Swagger UI n'envoie pas l'en-tete Authorization (401).
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_openapi_test",
        "spring.data.mongodb.database=oliveconnect_openapi_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class OpenApiSecurityTest {

    @Autowired MockMvc mvc;

    private JsonNode apiDocs() throws Exception {
        String json = mvc.perform(get("/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return new ObjectMapper().readTree(json);
    }

    @Test
    void schemeBearerAuthDeclare() throws Exception {
        JsonNode scheme = apiDocs().at("/components/securitySchemes/bearerAuth");
        assertEquals("http", scheme.at("/type").asText());
        assertEquals("bearer", scheme.at("/scheme").asText());
        assertEquals("JWT", scheme.at("/bearerFormat").asText());
    }

    @Test
    void exigenceGlobaleHerediteeParLesEndpointsProteges() throws Exception {
        JsonNode doc = apiDocs();

        // Une exigence au niveau racine s'applique a TOUTES les operations
        // (semantique OpenAPI). Swagger UI affiche le cadenas et joint le jeton.
        JsonNode global = doc.at("/security/0");
        assertTrue(global.has("bearerAuth"), "exigence globale bearerAuth absente");

        // Ces operations n'ecrasent PAS l'exigence globale : pas de security
        // local, donc elles heritent du bearerAuth (c'etait le bug).
        for (String chemin : List.of(
                "/paths/~1api~1users~1me/get/security",
                "/paths/~1api~1notifications~1non-lues/get/security",
                "/paths/~1api~1users~1register/post/security")) {
            JsonNode securite = doc.at(chemin);
            assertTrue(securite.isMissingNode() || securite.isEmpty(),
                    chemin + " ne doit pas desactiver l'exigence globale");
        }

        // Les endpoints deja annotes gardent leur exigence explicite.
        assertTrue(doc.at("/paths/~1api~1vergers/get/security/0").has("bearerAuth"));
    }

    @Test
    void endpointPublicSansCadenas() throws Exception {
        JsonNode doc = apiDocs();
        JsonNode securite = doc.at("/paths/~1api~1public~1health/get/security");
        assertTrue(securite.isMissingNode() || securite.isEmpty(),
                "GET /api/public/health ne doit pas porter d'exigence de securite");
    }

    @Test
    void apiDocsEstPublic() throws Exception {
        // Aucun jeton : la specification doit rester accessible.
        mvc.perform(get("/api-docs")).andExpect(status().isOk());
    }
}