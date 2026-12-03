package com.oliveconnect.security;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.repository.MesureExterneRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.service.ImportPersistenceService;
import com.oliveconnect.service.ImportValidationService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** M9 Jahha #2 : import admin — valeurs invalides rejetees et journalisees, valeurs valides persistees. */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m9_jahha_import_test",
        "spring.data.mongodb.database=oliveconnect_m9_jahha_import_test",
        "spring.data.mongodb.auto-index-creation=false",
        "oliveconnect.imports.enabled=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class M9AdminImportTest {

    private static final ObjectId ADMIN_ID = new ObjectId();
    private static final ObjectId AGRI_ID = new ObjectId();
    private static final ObjectId VERGER_ID = new ObjectId();
    private static final ObjectId MAUVAIS_VERGER_ID = new ObjectId();
    private static final ObjectId MESURE_OK_ID = new ObjectId();
    private static final ObjectId MESURE_KO_ID = new ObjectId();

    @DynamicPropertySource
    static void sourcesImport(DynamicPropertyRegistry registry) {
        try {
            Path repertoire = Files.createTempDirectory("m9-jahha-imports-");
            Files.writeString(repertoire.resolve("reference.json"), """
                    {"vergers":[
                      {"_id":{"$oid":"%s"},"nom":"Verger import valide","variete":"Chemlali","superficieHa":5,
                       "statut":"DISPONIBLE","localisation":{"type":"Point","coordinates":[10.76,34.74]},
                       "proprietaireId":{"$oid":"%s"}},
                      {"_id":{"$oid":"%s"},"nom":"Verger import invalide","variete":"Chemlali","superficieHa":-1,
                       "statut":"DISPONIBLE","localisation":{"type":"Point","coordinates":[10.76,34.74]},
                       "proprietaireId":{"$oid":"%s"}}
                    ],"ressources":[],"pressoirs":[]}
                    """.formatted(VERGER_ID.toHexString(), AGRI_ID.toHexString(),
                    MAUVAIS_VERGER_ID.toHexString(), AGRI_ID.toHexString()));
            Files.writeString(repertoire.resolve("dynamic.json"), """
                    {"mesures_externes":[
                      {"_id":{"$oid":"%s"},"source":"dynamic.json","type":"MATURITE","valeur":85,"unite":"%%",
                       "dateMesure":{"$date":"2026-11-27T08:00:00Z"},"vergerId":{"$oid":"%s"}},
                      {"_id":{"$oid":"%s"},"source":"dynamic.json","type":"MATURITE","valeur":150,"unite":"%%",
                       "dateMesure":{"$date":"2026-11-27T08:00:00Z"},"vergerId":{"$oid":"%s"}}
                    ]}
                    """.formatted(MESURE_OK_ID.toHexString(), VERGER_ID.toHexString(),
                    MESURE_KO_ID.toHexString(), VERGER_ID.toHexString()));
            registry.add("oliveconnect.imports.directory", repertoire::toString);
        } catch (IOException exception) {
            throw new IllegalStateException("Impossible de preparer les fichiers d'import M9", exception);
        }
    }

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired MesureExterneRepository mesures;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur admin;
    private Utilisateur agriculteur;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        admin = utilisateur(ADMIN_ID, Role.ADMIN);
        agriculteur = utilisateur(AGRI_ID, Role.AGRICULTEUR);
    }

    private Utilisateur utilisateur(ObjectId id, Role role) {
        return utilisateurs.insert(Utilisateur.builder().id(id).nom("Test").prenom("M9")
                .email("m9-import-" + role.name().toLowerCase() + "@example.com")
                .role(role).actif(true).build());
    }

    private void connecter(Utilisateur utilisateur) {
        Jwt jwt = Jwt.withTokenValue("jeton-de-test").header("alg", "none")
                .claim("email", utilisateur.getEmail()).claim("email_verified", true).build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    private ListAppender<ILoggingEvent> appender(Class<?> classe) {
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        ((Logger) LoggerFactory.getLogger(classe)).addAppender(appender);
        return appender;
    }

    @Test
    void importAdminRejetteEtJournaliseLesValeursInvalides() throws Exception {
        ListAppender<ILoggingEvent> logsValidation = appender(ImportValidationService.class);
        ListAppender<ILoggingEvent> logsPersistance = appender(ImportPersistenceService.class);
        connecter(admin);

        String resultat = mvc.perform(post("/api/admin/imports/executer")
                        .header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.erreurs.length()").value(2))
                .andExpect(jsonPath("$.lus").value(4))
                .andExpect(jsonPath("$.inseres").value(2))
                .andExpect(jsonPath("$.rejetes").value(2))
                .andReturn().getResponse().getContentAsString();
        assertTrue(resultat.contains("superficieHa : doit etre > 0"), resultat);

        assertTrue(mesures.findById(MESURE_OK_ID).isPresent());
        assertEquals(85.0, mesures.findById(MESURE_OK_ID).orElseThrow().getValeur());
        assertFalse(mesures.findById(MESURE_KO_ID).isPresent());

        assertTrue(logsValidation.list.stream()
                .anyMatch(e -> e.getFormattedMessage().contains("M9 validation")
                        && e.getFormattedMessage().contains(" superficieHa")));
        assertTrue(logsPersistance.list.stream()
                .anyMatch(e -> e.getFormattedMessage().contains("M9 import termine")));

        mvc.perform(get("/api/admin/imports/statut").header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rejetes").value(2));
    }

    @Test
    void importReserveAAdmin() throws Exception {
        connecter(agriculteur);
        mvc.perform(post("/api/admin/imports/executer").header("Authorization", "Bearer jeton"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/imports/statut").header("Authorization", "Bearer jeton"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/imports/executer"))
                .andExpect(status().isUnauthorized());
    }
}
