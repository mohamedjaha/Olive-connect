package com.oliveconnect.notification;

import com.jayway.jsonpath.JsonPath;
import com.oliveconnect.model.Notification;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutVerger;
import com.oliveconnect.model.enums.TypeAlerte;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Tests d'integration M5 (Jahha #1-3) : un evenement metier declenche la
 * creation et la persistance d'une notification, visible au prochain poll.
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m5_events_test",
        "spring.data.mongodb.database=oliveconnect_m5_events_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class NotificationEventsTest {

    @Autowired MockMvc mvc;
    @Autowired ApplicationEventPublisher evenements;
    @Autowired NotificationRepository notifications;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired MongoTemplate mongo;

    private Utilisateur agriculteur;
    private Utilisateur responsable1;
    private Utilisateur responsable2;
    private Utilisateur responsableInactif;
    private Verger verger;

    @BeforeAll
    void preparerBase() {
        assertEquals("oliveconnect_m5_events_test", mongo.getDb().getName());
        mongo.getDb().drop();
        agriculteur = utilisateur(Role.AGRICULTEUR, true);
        responsable1 = utilisateur(Role.RESPONSABLE_COLLECTE, true);
        responsable2 = utilisateur(Role.RESPONSABLE_COLLECTE, true);
        responsableInactif = utilisateur(Role.RESPONSABLE_COLLECTE, false);
        verger = vergers.insert(Verger.builder().nom("Verger M5").superficieHa(8.0).variete("Chemlali")
                .statut(StatutVerger.DISPONIBLE).localisation(new GeoJsonPoint(10.76, 34.74))
                .proprietaireId(agriculteur.getId()).build());
    }

    @BeforeEach
    void nettoyerNotifications() {
        notifications.deleteAll();
    }

    @AfterAll
    void nettoyerBase() {
        mongo.getDb().drop();
    }

    private Utilisateur utilisateur(Role role, boolean actif) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("M5")
                .email("m5-" + UUID.randomUUID() + "@example.com").role(role).actif(actif).build());
    }

    private JwtRequestPostProcessor jeton(Utilisateur utilisateur) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + utilisateur.getRole().name()))
                .jwt(j -> j.claim("email", utilisateur.getEmail()).claim("email_verified", true));
    }

    private String idDepuis(String json) {
        return JsonPath.parse(json).read("$.id");
    }

    @Test
    void planification_notifieLagriculteurEtPasLeResponsable() throws Exception {
        String demande = mvc.perform(post("/api/demandes").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(
                                "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + LocalDate.now().plusDays(10)
                                        + "\",\"vergerId\":\"" + verger.getId().toHexString() + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String demandeId = idDepuis(demande);
        assertTrue(notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).isEmpty(),
                "aucune notification avant la planification (le responsable lui a une DEMANDE_CREEE)");

        mvc.perform(put("/api/demandes/" + demandeId + "/planifier").with(jeton(responsable1)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.statut").value("PLANIFIEE"));

        List<Notification> recues = notifications.findByDestinataireIdAndLuFalse(agriculteur.getId());
        assertEquals(1, recues.size());
        Notification n = recues.get(0);
        assertEquals(TypeNotification.COLLECTE_PLANIFIEE, n.getType());
        assertEquals(new ObjectId(demandeId), n.getObjetId());
        assertEquals(Boolean.FALSE, n.getLu());
        assertNotNull(n.getDateCreation());
        assertTrue(n.getMessage().contains("planifiee"));
        assertEquals(1, notifications.findByDestinataireId(agriculteur.getId()).size(), "historique");
        // Le responsable collecte a bien recu DEMANDE_CREEE a la declaration
        // (nouveaute de cette PR) : il n'a que cela, pas de COLLECTE_PLANIFIEE.
        var pourResponsable = notifications.findByDestinataireIdAndLuFalse(responsable1.getId());
        assertEquals(1, pourResponsable.size());
        assertEquals(TypeNotification.DEMANDE_CREEE, pourResponsable.get(0).getType());
    }

    @Test
    void alerteCreee_notifieTousLesResponsablesActifs() throws Exception {
        String alerte = mvc.perform(post("/api/alertes").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(
                                "{\"type\":\"MATURITE\",\"description\":\"Maturite atteinte au nord\","
                                        + "\"vergerId\":\"" + verger.getId().toHexString() + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        ObjectId alerteId = new ObjectId(idDepuis(alerte));

        for (Utilisateur responsable : List.of(responsable1, responsable2)) {
            List<Notification> recues = notifications.findByDestinataireIdAndLuFalse(responsable.getId());
            assertEquals(1, recues.size());
            assertEquals(TypeNotification.ALERTE_CREEE, recues.get(0).getType());
            assertEquals(alerteId, recues.get(0).getObjetId());
            assertEquals(Boolean.FALSE, recues.get(0).getLu());
            assertTrue(recues.get(0).getMessage().contains(TypeAlerte.MATURITE.name()));
        }
        assertTrue(notifications.findByDestinataireId(responsableInactif.getId()).isEmpty(),
                "responsable desactive non notifie");
        assertTrue(notifications.findByDestinataireId(agriculteur.getId()).isEmpty(),
                "auteur d'une alerte non notifie");
    }

    @Test
    void evenementsDesProchainesEtapes_sontDejaEcoutes() {
        ObjectId tourneeId = new ObjectId();
        evenements.publishEvent(new TourneeAffecteeEvent(tourneeId, responsable1.getId()));

        ObjectId receptionId = new ObjectId();
        evenements.publishEvent(new ReceptionConfirmeeEvent(receptionId, agriculteur.getId(), null, "Pressoir de test"));

        List<Notification> chef = notifications.findByDestinataireId(responsable1.getId());
        assertEquals(1, chef.size());
        assertEquals(TypeNotification.TOURNEE_AFFECTEE, chef.get(0).getType());
        assertEquals(tourneeId, chef.get(0).getObjetId());
        assertEquals(Boolean.FALSE, chef.get(0).getLu());

        List<Notification> agriculteurNotifie = notifications.findByDestinataireId(agriculteur.getId());
        assertEquals(1, agriculteurNotifie.size());
        assertEquals(TypeNotification.RECEPTION_CONFIRMEE, agriculteurNotifie.get(0).getType());
        assertEquals(receptionId, agriculteurNotifie.get(0).getObjetId());
    }
}
