package com.oliveconnect.security;

import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.repository.UtilisateurRepository;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * M8 Jahha #1-2 : separation publique/privee de la carte, verifye par la
 * chaine REELLE (JwtDecoder simule, role lu dans users, filtre central,
 * controller et projection). Visiteur -> carte publique seulement ;
 * agriculteur -> ses vergers avec estProprietaire = true.
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m8_jahha_test",
        "spring.data.mongodb.database=oliveconnect_m8_jahha_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class M8CarteSecuriteTest {

    private static final String PRIVE = "/api/carte/vergers";
    private static final String PUBLIC = "/api/public/carte/vergers";
    private static final String DEBUT = "2026-11-01T00:00:00Z";
    private static final String FIN = "2026-12-01T00:00:00Z";

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur agriculteur;
    private Utilisateur autreAgriculteur;
    private Utilisateur visiteur;
    private Utilisateur chef;
    private ObjectId vergerA;
    private ObjectId vergerB;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        agriculteur = utilisateur(Role.AGRICULTEUR);
        autreAgriculteur = utilisateur(Role.AGRICULTEUR);
        visiteur = utilisateur(Role.VISITEUR);
        chef = utilisateur(Role.CHEF_EQUIPE);
        vergerA = verger(agriculteur);
        vergerB = verger(autreAgriculteur);
        mongo.getCollection("tournees").insertOne(new Document("_id", new ObjectId())
                .append("chefEquipeId", chef.getId())
                .append("statut", "TERMINEE")
                .append("dateDebut", Date.from(Instant.parse("2026-11-15T08:00:00Z")))
                .append("dateFin", Date.from(Instant.parse("2026-11-15T10:00:00Z")))
                .append("etapes", List.of(new Document("vergerId", vergerA)
                        .append("ordre", 1).append("avancement", 100)
                        .append("quantiteRecolteeKg", 3000.0)
                        .append("dateFinReelle", Date.from(Instant.parse("2026-11-15T09:30:00Z"))))));
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("M8")
                .email("m8-jahha-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    private ObjectId verger(Utilisateur proprietaire) {
        ObjectId id = new ObjectId();
        mongo.getCollection("vergers").insertOne(new Document("_id", id)
                .append("proprietaireId", proprietaire.getId())
                .append("nom", "Verger M8").append("superficieHa", 2.0)
                .append("variete", "Chemlali").append("statut", "DISPONIBLE")
                .append("maturite", 70.0)
                .append("localisation", new Document("type", "Point")
                        .append("coordinates", List.of(10.76, 34.74))));
        return id;
    }

    private void connecter(Utilisateur utilisateur) {
        Jwt jwt = Jwt.withTokenValue("jeton-de-test").header("alg", "none")
                .claim("email", utilisateur.getEmail())
                .claim("email_verified", true)
                .claim("sub", "google-sub")
                .build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    @Test
    void visiteurEtAnonymeVoientUniquementLaProjectionPublique() throws Exception {
        mvc.perform(get(PUBLIC)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].estProprietaire").doesNotExist())
                .andExpect(jsonPath("$[0].proprietaireId").doesNotExist())
                .andExpect(jsonPath("$[0].superficieHa").doesNotExist())
                .andExpect(jsonPath("$[0].rendement.quantiteRecolteeKg").doesNotExist())
                .andExpect(jsonPath("$[0].localisation.longitude").value(10.76));

        connecter(visiteur);
        mvc.perform(get(PUBLIC).header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].estProprietaire").doesNotExist());

        mvc.perform(get(PRIVE).header("Authorization", "Bearer jeton")
                        .param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isForbidden());
        mvc.perform(get(PRIVE).param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isUnauthorized());
        connecter(chef);
        mvc.perform(get(PRIVE).header("Authorization", "Bearer jeton")
                        .param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isForbidden());
    }

    @Test
    void agriculteurVoitSesVergersSurlignesEtJamaisSurLaCartePublique() throws Exception {
        connecter(agriculteur);
        mvc.perform(get(PRIVE).header("Authorization", "Bearer jeton")
                        .param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(vergerA.toHexString()))
                .andExpect(jsonPath("$[0].estProprietaire").value(true))
                .andExpect(jsonPath("$[0].rendement.kgHa").value(1500.0));

        // Meme avec un jeton d'agriculteur, la route publique reste anonyme :
        // aucun surlignage, aucun champ prive, et les deux vergers sont visibles.
        mvc.perform(get(PUBLIC).header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].estProprietaire").doesNotExist());
    }

    @Test
    void rendementPriveEstLimiteAuPerimetre() throws Exception {
        connecter(agriculteur);
        mvc.perform(get(PRIVE + "/" + vergerB.toHexString() + "/rendement")
                        .header("Authorization", "Bearer jeton")
                        .param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isNotFound());
        mvc.perform(get(PRIVE + "/" + vergerA.toHexString() + "/rendement")
                        .header("Authorization", "Bearer jeton")
                        .param("debut", DEBUT).param("fin", FIN))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kgHa").value(1500.0));
    }
}
