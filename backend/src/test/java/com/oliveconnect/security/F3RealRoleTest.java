package com.oliveconnect.security;

import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutVerger;
import com.oliveconnect.repository.RessourceRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Chaine REELLE F3 : Bearer -> JwtDecoder -> JwtAuthConverter (role lu dans
 * users) -> @PreAuthorize. Les tests F3RessourcesTourneesTest injectent des
 * autorites deja resolues ; celui-ci verifie les 403 observes en Swagger.
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m6_real_roles_test",
        "spring.data.mongodb.database=oliveconnect_m6_real_roles_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class F3RealRoleTest {

    private static final Instant DEBUT = Instant.parse("2026-12-01T08:00:00Z");
    private static final Instant FIN = DEBUT.plusSeconds(12 * 3600);

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired RessourceRepository ressources;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur responsable;
    private Utilisateur logisticien;
    private Utilisateur chef;
    private Utilisateur agriculteur;
    private Verger verger;
    private Ressource ressource;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        responsable = utilisateur(Role.RESPONSABLE_COLLECTE);
        logisticien = utilisateur(Role.RESPONSABLE_LOGISTIQUE);
        chef = utilisateur(Role.CHEF_EQUIPE);
        agriculteur = utilisateur(Role.AGRICULTEUR);
        verger = vergers.insert(Verger.builder().nom("Verger F3").superficieHa(5.0).variete("Chemlali")
                .statut(StatutVerger.DISPONIBLE).localisation(new GeoJsonPoint(10.76, 34.74))
                .proprietaireId(agriculteur.getId()).build());
        ressource = ressources.insert(Ressource.builder().nom("Tracteur F3")
                .categorie(CategorieRessource.TRACTEUR).etat(EtatRessource.OPERATIONNELLE)
                .indisponibilites(List.of()).build());
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("Reel")
                .email("f3-reel-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    /** Seul le decodeur est simule : le role provient de la collection users. */
    private void connecter(Utilisateur utilisateur) {
        Jwt jwt = Jwt.withTokenValue("jeton-de-test")
                .header("alg", "none")
                .claim("email", utilisateur.getEmail())
                .claim("email_verified", true)
                .claim("sub", "google-sub")
                .build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    private String tourneeJson() {
        return "{\"dateDebut\":\"" + DEBUT + "\",\"dateFin\":\"" + FIN + "\","
                + "\"chefEquipeId\":\"" + chef.getId().toHexString() + "\","
                + "\"vergers\":[{\"vergerId\":\"" + verger.getId().toHexString() + "\",\"ordre\":1}],"
                + "\"ressources\":[{\"ressourceId\":\"" + ressource.getId().toHexString() + "\","
                + "\"debut\":\"" + DEBUT + "\",\"fin\":\"" + DEBUT.plusSeconds(4 * 3600) + "\"}]}";
    }

    @Test
    void responsableCollectePeutPlanifierUneTournee() throws Exception {
        connecter(responsable);
        mvc.perform(post("/api/tournees").header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(tourneeJson()))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/tournees").header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk());
    }

    @Test
    void logisticienChefEtAgriculteurNePeuventPasPlanifier() throws Exception {
        for (Utilisateur utilisateur : List.of(logisticien, chef, agriculteur)) {
            connecter(utilisateur);
            mvc.perform(post("/api/tournees").header("Authorization", "Bearer jeton")
                            .contentType(MediaType.APPLICATION_JSON).content(tourneeJson()))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void ressourcesCreationReserveeAuLogisticien() throws Exception {
        String corps = "{\"nom\":\"Benne Reelle\",\"categorie\":\"BENNE\"}";
        connecter(logisticien);
        mvc.perform(post("/api/ressources").header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated());
        connecter(responsable);
        mvc.perform(post("/api/ressources").header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isForbidden());
    }

    @Test
    void chefAffectePeutMettreAJourAvancement() throws Exception {
        connecter(responsable);
        String reponse = mvc.perform(post("/api/tournees").header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(tourneeJson()))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.parse(reponse).read("$.id");
        String avancement = "{\"vergerId\":\"" + verger.getId().toHexString()
                + "\",\"avancement\":50}";

        connecter(chef);
        mvc.perform(put("/api/tournees/" + id + "/avancement")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(avancement))
                .andExpect(status().isOk());

        connecter(logisticien);
        mvc.perform(put("/api/tournees/" + id + "/avancement")
                        .header("Authorization", "Bearer jeton")
                        .contentType(MediaType.APPLICATION_JSON).content(avancement))
                .andExpect(status().isForbidden());
    }
}
