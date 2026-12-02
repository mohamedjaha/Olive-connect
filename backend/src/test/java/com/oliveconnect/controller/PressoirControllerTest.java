package com.oliveconnect.controller;

import com.oliveconnect.model.Pressoir;
import com.oliveconnect.model.Reception;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.QualiteOlive;
import com.oliveconnect.model.enums.StatutReception;
import com.oliveconnect.repository.PressoirRepository;
import com.oliveconnect.repository.ReceptionRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m7_test",
        "spring.data.mongodb.database=oliveconnect_m7_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class PressoirControllerTest {
    private static final String BASE = "oliveconnect_m7_test";
    private static final String API = "/api/pressoirs";
    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired PressoirRepository pressoirs;
    @Autowired ReceptionRepository receptions;
    @Autowired UtilisateurRepository utilisateurs;
    private final List<ObjectId> us = new ArrayList<>();
    private final List<ObjectId> ps = new ArrayList<>();
    private final String nomTest = "M7-" + UUID.randomUUID();
    private Utilisateur admin, responsable, autre, collecte, agri;
    private Pressoir p;

    @BeforeEach void preparer() {
        assertEquals(BASE, mongo.getDb().getName());
        for (String nom : List.of("users", "pressoirs", "receptions", "mesures_externes")) {
            Document info = mongo.getDb().listCollections().filter(new Document("name", nom)).first();
            assertNotNull(info, "Initialiser la base M7 : " + nom);
            assertTrue(info.get("options", Document.class).containsKey("validator"));
        }
        admin = utilisateur(Role.ADMIN); responsable = utilisateur(Role.RESPONSABLE_PRESSOIR);
        autre = utilisateur(Role.RESPONSABLE_PRESSOIR); collecte = utilisateur(Role.RESPONSABLE_COLLECTE);
        agri = utilisateur(Role.AGRICULTEUR);
        p = pressoir(responsable);
    }

    @AfterEach void nettoyer() {
        if (!BASE.equals(mongo.getDb().getName())) return;
        // Nettoyage limite aux documents de ce test, meme en cas d'echec HTTP.
        pressoirs.findAll().stream().filter(x -> nomTest.equals(x.getNom())).forEach(x -> ps.add(x.getId()));
        for (ObjectId id : ps) {
            mongo.remove(Query.query(Criteria.where("pressoirId").is(id)), Reception.class);
            pressoirs.deleteById(id);
        }
        us.forEach(utilisateurs::deleteById);
    }

    private Utilisateur utilisateur(Role role) {
        ObjectId id = new ObjectId(); us.add(id);
        return utilisateurs.insert(Utilisateur.builder().id(id).nom("Test").prenom("M7")
                .email("m7-" + UUID.randomUUID() + "@example.com").role(role).actif(true).build());
    }
    private Pressoir pressoir(Utilisateur u) {
        ObjectId id = new ObjectId(); ps.add(id);
        return pressoirs.insert(Pressoir.builder().id(id).nom(nomTest).localisation(new GeoJsonPoint(10.76,34.74))
                .capaciteTotaleKg(10000.0).responsablesIds(List.of(u.getId())).build());
    }
    private JwtRequestPostProcessor token(Utilisateur u) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()))
                .jwt(j -> j.claim("email", u.getEmail()).claim("email_verified", true));
    }
    private String url() { return API + "/" + p.getId().toHexString(); }
    private String corps(double capacite, String ids) {
        return "{\"nom\":\"" + nomTest + "\",\"localisation\":{\"longitude\":10.76,\"latitude\":34.74},"
                + "\"capaciteTotaleKg\":" + capacite + ",\"responsablesIds\":" + ids + "}";
    }
    private String listeId(Utilisateur u) { return "[\"" + u.getId().toHexString() + "\"]"; }
    private void reception(StatutReception statut, double poids) {
        Reception.ReceptionBuilder b = Reception.builder().pressoirId(p.getId()).origine("Test M7")
                .statut(statut).poidsPrevuKg(poids);
        if (statut == StatutReception.CONFIRMEE) b.poidsKg(poids).qualite(QualiteOlive.BONNE)
                .dateReception(Instant.now()).responsableId(responsable.getId());
        receptions.insert(b.build());
    }

    @Test void capaciteSansReception() throws Exception {
        mvc.perform(get(url()+"/capacite").with(token(responsable))).andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(10000.0));
    }
    @Test void seulesReceptionsEnAttenteComptent() throws Exception {
        reception(StatutReception.EN_ATTENTE, 1000); reception(StatutReception.EN_ATTENTE, 2000);
        reception(StatutReception.CONFIRMEE, 500); reception(StatutReception.ANNULEE, 800);
        mvc.perform(get(url()+"/capacite").with(token(collecte))).andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(7000.0));
        assertFalse(mongo.getCollection("pressoirs").find(new Document("_id", p.getId())).first().containsKey("capaciteDisponibleKg"));
    }
    @Test void accesLimiteAuPerimetre() throws Exception {
        pressoir(autre);
        mvc.perform(get(API).with(token(responsable))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(p.getId().toHexString()));
        mvc.perform(get(url()).with(token(autre))).andExpect(status().isNotFound());
        mvc.perform(get(url()).with(token(agri))).andExpect(status().isForbidden());
        mvc.perform(get(url())).andExpect(status().isUnauthorized());
    }
    @Test void crudAdmin() throws Exception {
        String retour = mvc.perform(post(API).with(token(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(corps(5000, listeId(responsable)))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(5000.0)).andReturn().getResponse().getContentAsString();
        String id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(retour).get("id").asText();
        ps.add(new ObjectId(id));
        mvc.perform(put(API+"/"+id).with(token(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(corps(6000, listeId(responsable)))).andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteTotaleKg").value(6000.0));
        mvc.perform(delete(API+"/"+id).with(token(admin))).andExpect(status().isNoContent());
        assertFalse(pressoirs.existsById(new ObjectId(id)));
    }
    @Test void capaciteModifiableParResponsableMaisPasSousReservation() throws Exception {
        reception(StatutReception.EN_ATTENTE, 3000);
        mvc.perform(patch(url()+"/capacite").with(token(responsable)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"capaciteTotaleKg\":8000}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(5000.0));
        mvc.perform(patch(url()+"/capacite").with(token(responsable)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"capaciteTotaleKg\":2000}")).andExpect(status().isConflict());
        mvc.perform(patch(url()+"/capacite").with(token(autre)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"capaciteTotaleKg\":8000}")).andExpect(status().isNotFound());
    }
    @Test void validationsEtSuppressionProtegee() throws Exception {
        mvc.perform(post(API).with(token(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(corps(-1,listeId(responsable)))).andExpect(status().isBadRequest());
        mvc.perform(post(API).with(token(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(corps(1000,listeId(agri)))).andExpect(status().isBadRequest());
        mvc.perform(post(API).with(token(responsable)).contentType(MediaType.APPLICATION_JSON)
                .content(corps(1000,listeId(responsable)))).andExpect(status().isForbidden());
        reception(StatutReception.EN_ATTENTE, 500);
        mvc.perform(delete(url()).with(token(admin))).andExpect(status().isConflict());
    }
}
