package com.oliveconnect.security;

import com.oliveconnect.model.EtapeCollecte;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.repository.TourneeRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Diagnostic du 404 observe sur PUT /api/tournees/{id}/avancement. */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m6_diag_test",
        "spring.data.mongodb.database=oliveconnect_m6_diag_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class F3AvancementDiagnosticTest {

    private static final String TOURNEE_ID = "6b0def6bd2a487310f21caef";
    private static final String VERGER_ATTENDU = "6b0ac089163c360ead87a3c1";
    private static final String AUTRE_VERGER = "6b0ddb4c3e5cb009274d104b";

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired TourneeRepository tournees;
    @Autowired UtilisateurRepository utilisateurs;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur responsable;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        responsable = utilisateurs.insert(Utilisateur.builder().nom("Diag").prenom("Role")
                .email("diag-" + UUID.randomUUID() + "@example.com")
                .role(Role.RESPONSABLE_COLLECTE).actif(true).build());
        tournees.insert(Tournee.builder()
                .id(new ObjectId(TOURNEE_ID))
                .dateDebut(Instant.parse("2026-12-01T08:00:00Z"))
                .dateFin(Instant.parse("2026-12-01T18:00:00Z"))
                .statut(StatutTournee.PLANIFIEE)
                .chefEquipeId(new ObjectId("6b0ab9f769d2e1193a76cd19"))
                .etapes(List.of(EtapeCollecte.builder()
                        .vergerId(new ObjectId(VERGER_ATTENDU)).ordre(1)
                        .avancement(0.0).quantiteRecolteeKg(0.0).build()))
                .build());
        Jwt jwt = Jwt.withTokenValue("jeton-de-test").header("alg", "none")
                .claim("email", responsable.getEmail()).claim("email_verified", true).build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    private String corps(String vergerId) {
        return "{\"vergerId\":\"" + vergerId + "\",\"avancement\":50,\"quantiteRecolteeKg\":320.5}";
    }

    @Test
    void bonVergerDonne200() throws Exception {
        mvc.perform(put("/api/tournees/" + TOURNEE_ID + "/avancement")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(corps(VERGER_ATTENDU)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("EN_COURS"))
                .andExpect(jsonPath("$.avancementGlobal").value(50.0));
        assertEquals(50.0, mongo.findById(new ObjectId(TOURNEE_ID), Tournee.class)
                .getEtapes().get(0).getAvancement());
    }

    @Test
    void mauvaisVergerDonne404EtapeIntrouvable() throws Exception {
        String message = mvc.perform(put("/api/tournees/" + TOURNEE_ID + "/avancement")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(corps(AUTRE_VERGER)))
                .andExpect(status().isNotFound())
                .andReturn().getResolvedException().getMessage();
        assertTrue(message.contains("Etape introuvable dans cette tournee"), message);
    }

    @Test
    void mauvaisIdDeTourneeDonne404TourneeIntrouvable() throws Exception {
        String message = mvc.perform(put("/api/tournees/6b0ddb4c3e5cb009274d104a/avancement")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(corps(VERGER_ATTENDU)))
                .andExpect(status().isNotFound())
                .andReturn().getResolvedException().getMessage();
        assertTrue(message.contains("Tournee introuvable"), message);
    }
}
