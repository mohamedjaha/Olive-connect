package com.oliveconnect.security;

import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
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

import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** M9 Jahha #1 : administration des comptes, verifiee par la chaine reelle. */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m9_jahha_users_test",
        "spring.data.mongodb.database=oliveconnect_m9_jahha_users_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class M9AdminUsersTest {

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur admin;
    private Utilisateur agriculteur;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        admin = utilisateur(Role.ADMIN);
        agriculteur = utilisateur(Role.AGRICULTEUR);
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("M9")
                .email("m9-users-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    private void connecter(Utilisateur utilisateur) {
        Jwt jwt = Jwt.withTokenValue("jeton-de-test").header("alg", "none")
                .claim("email", utilisateur.getEmail())
                .claim("email_verified", true)
                .build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    @Test
    void listeReserveeAAdmin() throws Exception {
        connecter(admin);
        mvc.perform(get("/api/users").header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        connecter(agriculteur);
        mvc.perform(get("/api/users").header("Authorization", "Bearer jeton"))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/users"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void attributionDeRoleParAdminUniquement() throws Exception {
        connecter(admin);
        mvc.perform(patch("/api/users/" + agriculteur.getId().toHexString() + "/role")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"RESPONSABLE_COLLECTE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("RESPONSABLE_COLLECTE"));

        connecter(agriculteur);
        mvc.perform(patch("/api/users/" + admin.getId().toHexString() + "/role")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"VISITEUR\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void desactivationEtReactivationSansAutoDesactivation() throws Exception {
        connecter(admin);
        String id = agriculteur.getId().toHexString();

        mvc.perform(patch("/api/users/" + admin.getId().toHexString() + "/actif")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"actif\":false}"))
                .andExpect(status().isBadRequest());

        mvc.perform(patch("/api/users/" + id + "/actif")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"actif\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actif").value(false));

        // Le compte desactive ne peut plus agir.
        connecter(agriculteur);
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer jeton"))
                .andExpect(status().isForbidden());

        connecter(admin);
        mvc.perform(patch("/api/users/" + id + "/actif")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"actif\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actif").value(true));

        mvc.perform(patch("/api/users/invalide/actif")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"actif\":false}"))
                .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/users/" + new ObjectId().toHexString() + "/actif")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"actif\":false}"))
                .andExpect(status().isNotFound());
    }
}
