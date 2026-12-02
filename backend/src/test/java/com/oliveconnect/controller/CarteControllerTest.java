package com.oliveconnect.controller;

import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.repository.UtilisateurRepository;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m8_test",
        "spring.data.mongodb.database=oliveconnect_m8_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class CarteControllerTest {
    private static final String BASE = "oliveconnect_m8_test";
    private static final String API = "/api/carte/vergers";
    private static final String DEBUT = "2026-11-01T00:00:00Z";
    private static final String FIN = "2026-12-01T00:00:00Z";
    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;
    private final Map<String, List<ObjectId>> crees = new HashMap<>();
    private Utilisateur agri, autre, admin, collecte;
    private ObjectId a, b;

    @BeforeEach void preparer() {
        assertEquals(BASE, mongo.getDb().getName());
        for (String nom : List.of("users", "vergers", "tournees", "mesures_externes")) {
            Document info = mongo.getDb().listCollections().filter(new Document("name", nom)).first();
            assertNotNull(info, "Initialiser la base M8 : " + nom);
            assertTrue(info.get("options", Document.class).containsKey("validator"));
        }
        agri = utilisateur(Role.AGRICULTEUR); autre = utilisateur(Role.AGRICULTEUR);
        admin = utilisateur(Role.ADMIN); collecte = utilisateur(Role.RESPONSABLE_COLLECTE);
        a = verger(agri); b = verger(autre);
        inserer("tournees", new Document("chefEquipeId", new ObjectId()).append("statut", "TERMINEE")
                .append("dateDebut", Date.from(Instant.parse("2026-11-15T08:00:00Z")))
                .append("dateFin", Date.from(Instant.parse("2026-11-15T10:00:00Z")))
                .append("etapes", List.of(new Document("vergerId", a).append("ordre", 1)
                        .append("avancement", 100).append("quantiteRecolteeKg", 3000.0))));
    }

    @AfterEach void nettoyer() {
        if (!BASE.equals(mongo.getDb().getName())) return;
        crees.forEach((c, ids) -> mongo.getCollection(c).deleteMany(new Document("_id", new Document("$in", ids))));
    }

    @Test void authentificationObligatoire() throws Exception {
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        mvc.perform(get(url(a))).andExpect(status().isUnauthorized());
    }

    @Test void cartePubliqueSansFuiteDeDonneesPrivees() throws Exception {
        // M8 Jahha : la route publique expose une projection distincte,
        // sans identifiant de proprietaire ni surlignage ni quantite brute.
        mvc.perform(get("/api/public/carte/vergers")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].estProprietaire").doesNotExist())
                .andExpect(jsonPath("$[0].proprietaireId").doesNotExist())
                .andExpect(jsonPath("$[0].superficieHa").doesNotExist())
                .andExpect(jsonPath("$[0].rendement.quantiteRecolteeKg").doesNotExist());
    }

    @Test void agriculteurVoitUniquementSesVergers() throws Exception {
        mvc.perform(periode(API).with(token(agri))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(a.toHexString()))
                .andExpect(jsonPath("$[0].estProprietaire").value(true))
                .andExpect(jsonPath("$[0].localisation.longitude").value(10.76))
                .andExpect(jsonPath("$[0].localisation.latitude").value(34.74))
                .andExpect(jsonPath("$[0].maturite").value(70.0))
                .andExpect(jsonPath("$[0].proprietaireId").doesNotExist());
    }

    @Test void agriculteurNePeutLireRendementAutrui() throws Exception {
        mvc.perform(periode(url(b)).with(token(agri))).andExpect(status().isNotFound());
        mvc.perform(periode(url(new ObjectId())).with(token(agri))).andExpect(status().isNotFound());
    }

    @Test void adminEtCollecteVoientLesVergers() throws Exception {
        for (Utilisateur u : List.of(admin, collecte)) {
            mvc.perform(periode(API).with(token(u))).andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '" + a.toHexString() + "')]").isNotEmpty())
                    .andExpect(jsonPath("$[?(@.id == '" + b.toHexString() + "')]").isNotEmpty());
        }
    }

    @Test void rendementSourcePeriodeEtValeurAbsente() throws Exception {
        mvc.perform(periode(url(a)).with(token(agri))).andExpect(status().isOk())
                .andExpect(jsonPath("$.kgHa").value(1500.0))
                .andExpect(jsonPath("$.quantiteRecolteeKg").value(3000.0))
                .andExpect(jsonPath("$.source").value("TOURNEES_ETAPES_TERMINEES"))
                .andExpect(jsonPath("$.debut").value(DEBUT)).andExpect(jsonPath("$.fin").value(FIN));
        mvc.perform(periode(url(b)).with(token(autre))).andExpect(status().isOk())
                .andExpect(jsonPath("$.kgHa").doesNotExist())
                .andExpect(jsonPath("$.indication").value("non renseigné"));
    }

    @Test void periodeEtIdentifiantInvalides() throws Exception {
        mvc.perform(get(API).param("debut", FIN).param("fin", DEBUT).with(token(agri))).andExpect(status().isBadRequest());
        mvc.perform(get(API).param("debut", DEBUT).with(token(agri))).andExpect(status().isBadRequest());
        mvc.perform(get(API).param("debut", "abc").param("fin", FIN).with(token(agri))).andExpect(status().isBadRequest());
        mvc.perform(periode(API + "/invalide/rendement").with(token(agri))).andExpect(status().isBadRequest());
        mvc.perform(get(API).with(token(agri))).andExpect(status().isOk());
    }

    @Test void autresRolesInterditsParDefaut() throws Exception {
        for (Role r : List.of(Role.VISITEUR, Role.CHEF_EQUIPE, Role.RESPONSABLE_LOGISTIQUE, Role.RESPONSABLE_PRESSOIR)) {
            Utilisateur u = utilisateur(r);
            mvc.perform(get(API).with(token(u))).andExpect(status().isForbidden());
            mvc.perform(get(url(a)).with(token(u))).andExpect(status().isForbidden());
        }
    }

    private MockHttpServletRequestBuilder periode(String url) { return get(url).param("debut", DEBUT).param("fin", FIN); }
    private String url(ObjectId id) { return API + "/" + id.toHexString() + "/rendement"; }
    private JwtRequestPostProcessor token(Utilisateur u) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()))
                .jwt(j -> j.claim("email", u.getEmail()).claim("email_verified", true));
    }
    private Utilisateur utilisateur(Role role) {
        ObjectId id = new ObjectId();
        crees.computeIfAbsent("users", k -> new ArrayList<>()).add(id);
        return utilisateurs.insert(Utilisateur.builder().id(id).nom("Test").prenom("M8")
                .email("m8-" + UUID.randomUUID() + "@example.com").role(role).actif(true).build());
    }
    private ObjectId verger(Utilisateur u) {
        return inserer("vergers", new Document("proprietaireId", u.getId()).append("nom", "Test carte M8")
                .append("superficieHa", 2.0).append("variete", "Chemlali").append("statut", "DISPONIBLE")
                .append("maturite", 70.0).append("localisation", new Document("type", "Point")
                        .append("coordinates", List.of(10.76, 34.74))));
    }
    private ObjectId inserer(String c, Document doc) {
        ObjectId id = new ObjectId(); doc.put("_id", id);
        crees.computeIfAbsent(c, k -> new ArrayList<>()).add(id);
        mongo.getCollection(c).insertOne(doc); return id;
    }
}
