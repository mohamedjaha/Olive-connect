package com.oliveconnect.controller;

import com.oliveconnect.model.Alerte;
import com.oliveconnect.model.Notification;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.*;
import com.oliveconnect.repository.AlerteRepository;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import com.oliveconnect.service.AlerteService;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m5_test",
        "spring.data.mongodb.database=oliveconnect_m5_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class NotificationControllerTest {
    private static final String BASE = "oliveconnect_m5_test";
    private static final String API = "/api/notifications";
    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired NotificationRepository notifications;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired AlerteRepository alertes;
    @Autowired AlerteService alerteService;

    private final List<ObjectId> utilisateursCrees = new ArrayList<>();
    private final List<ObjectId> vergersCrees = new ArrayList<>();
    private Utilisateur agriculteur, responsable, autre, inactif;
    private Verger verger;

    @BeforeEach
    void preparer() {
        assertEquals(BASE, mongo.getDb().getName());
        for (String nom : List.of("users", "vergers", "alertes", "notifications")) {
            Document info = mongo.getDb().listCollections().filter(new Document("name", nom)).first();
            assertNotNull(info, "Initialiser la base M5 avec init-db.js : " + nom);
            assertTrue(info.get("options", Document.class).containsKey("validator"),
                    "Validateur absent : " + nom);
        }
        agriculteur = utilisateur(Role.AGRICULTEUR, true);
        responsable = utilisateur(Role.RESPONSABLE_COLLECTE, true);
        autre = utilisateur(Role.AGRICULTEUR, true);
        inactif = utilisateur(Role.RESPONSABLE_COLLECTE, false);
        ObjectId id = new ObjectId();
        vergersCrees.add(id);
        verger = vergers.insert(Verger.builder().id(id).nom("Verger M5").superficieHa(5.0)
                .variete("Chemlali").statut(StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.76, 34.74)).proprietaireId(agriculteur.getId()).build());
    }

    @AfterEach
    void nettoyer() {
        SecurityContextHolder.clearContext();
        if (!BASE.equals(mongo.getDb().getName())) return;
        // Nettoyer aussi les notifications envoyees aux autres responsables de cette base de test.
        for (ObjectId id : vergersCrees) {
            for (Alerte alerte : alertes.findByVergerId(id)) {
                mongo.remove(Query.query(Criteria.where("objetId").is(alerte.getId())
                        .and("type").is(TypeNotification.ALERTE_CREEE)), Notification.class);
                alertes.deleteById(alerte.getId());
            }
        }
        for (ObjectId id : utilisateursCrees) {
            mongo.remove(Query.query(Criteria.where("destinataireId").is(id)), Notification.class);
        }
        vergersCrees.forEach(vergers::deleteById);
        utilisateursCrees.forEach(utilisateurs::deleteById);
    }

    private Utilisateur utilisateur(Role role, boolean actif) {
        ObjectId id = new ObjectId();
        utilisateursCrees.add(id);
        return utilisateurs.insert(Utilisateur.builder().id(id).nom("Test").prenom("M5")
                .email("m5-" + UUID.randomUUID() + "@example.com").role(role).actif(actif).build());
    }

    private JwtRequestPostProcessor jeton(Utilisateur u, boolean verifie) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()))
                .jwt(j -> j.claim("email", u.getEmail()).claim("email_verified", verifie));
    }

    private Alerte creerAlerte() {
        Jwt jwt = Jwt.withTokenValue("test-m5").header("alg", "RS256")
                .claim("sub", agriculteur.getId().toHexString()).claim("email", agriculteur.getEmail())
                .claim("email_verified", true).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt,
                List.of(new SimpleGrantedAuthority("ROLE_AGRICULTEUR"))));
        try {
            // Le service metier publie le vrai evenement ; le listener n'est pas simule.
            return alerteService.creer(verger.getId(), TypeAlerte.MATURITE, "Alerte M5", null);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private Notification notificationPourResponsable(Alerte a) {
        return notifications.findByDestinataireIdAndLuFalse(responsable.getId()).stream()
                .filter(n -> a.getId().equals(n.getObjetId())).findFirst().orElseThrow();
    }

    @Test
    void evenementPersisteVisibleAuProchainPollPuisLecture() throws Exception {
        mvc.perform(get(API + "/non-lues").with(jeton(responsable, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        Alerte a = creerAlerte();
        Notification n = notificationPourResponsable(a);
        assertEquals(TypeNotification.ALERTE_CREEE, n.getType());
        assertFalse(n.getLu());
        assertNotNull(n.getDateCreation());
        assertTrue(notifications.findByDestinataireId(inactif.getId()).isEmpty());
        assertTrue(notifications.findByDestinataireId(agriculteur.getId()).isEmpty());
        String id = n.getId().toHexString();
        mvc.perform(get(API + "/non-lues").with(jeton(responsable, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].objetId").value(a.getId().toHexString()))
                .andExpect(jsonPath("$[0].lu").value(false));
        mvc.perform(put(API + "/" + id + "/lue").with(jeton(responsable, true)))
                .andExpect(status().isNoContent());
        assertTrue(notifications.findById(n.getId()).orElseThrow().getLu());
        mvc.perform(get(API + "/non-lues").with(jeton(responsable, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(API).with(jeton(responsable, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(id)).andExpect(jsonPath("$[0].lu").value(true));
        mvc.perform(put(API + "/" + id + "/lue").with(jeton(responsable, true)))
                .andExpect(status().isNoContent());
    }

    @Test
    void isolationDesDestinataires() throws Exception {
        Notification n = notificationPourResponsable(creerAlerte());
        String url = API + "/" + n.getId().toHexString() + "/lue";
        mvc.perform(get(API).with(jeton(autre, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(API + "/non-lues").with(jeton(autre, true)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(put(url).with(jeton(autre, true))).andExpect(status().isNotFound());
        assertFalse(notifications.findById(n.getId()).orElseThrow().getLu());
    }

    @Test
    void historiqueEtNonLuesTriesParDate() throws Exception {
        Alerte a = creerAlerte();
        Notification recente = notificationPourResponsable(a);
        Notification ancienne = notifications.insert(Notification.builder()
                .type(TypeNotification.ALERTE_CREEE).message("Ancienne notification")
                .objetId(a.getId()).destinataireId(responsable.getId()).lu(false)
                .dateCreation(Instant.now().minusSeconds(3600)).build());
        for (String chemin : List.of(API, API + "/non-lues")) {
            mvc.perform(get(chemin).with(jeton(responsable, true)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                    .andExpect(jsonPath("$[0].id").value(recente.getId().toHexString()))
                    .andExpect(jsonPath("$[1].id").value(ancienne.getId().toHexString()));
        }
    }

    @Test
    void authentificationEtIdentifiantsInvalides() throws Exception {
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/non-lues").with(jeton(inactif, true))).andExpect(status().isForbidden());
        mvc.perform(get(API).with(jeton(responsable, false))).andExpect(status().isForbidden());
        mvc.perform(put(API + "/invalide/lue").with(jeton(responsable, true)))
                .andExpect(status().isBadRequest());
        mvc.perform(put(API + "/" + new ObjectId().toHexString() + "/lue").with(jeton(responsable, true)))
                .andExpect(status().isNotFound());
    }
}
