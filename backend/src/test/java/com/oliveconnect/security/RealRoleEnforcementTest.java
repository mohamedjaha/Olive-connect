package com.oliveconnect.security;

import com.oliveconnect.model.DemandeRecolte;
import com.oliveconnect.model.EtapeCollecte;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutDemande;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.repository.DemandeRecolteRepository;
import com.oliveconnect.repository.TourneeRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeAll;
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
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Test de la chaine REELLE : Bearer -> JwtDecoder -> JwtAuthConverter (role
 * lu dans la collection users) -> @PreAuthorize -> service. Les autres tests
 * MockMvc injectent des autorites deja resolues et contournent le convertisseur.
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_real_roles_test",
        "spring.data.mongodb.database=oliveconnect_real_roles_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class RealRoleEnforcementTest {

    @Autowired MockMvc mvc;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired DemandeRecolteRepository demandes;
    @Autowired TourneeRepository tournees;
    @Autowired MongoTemplate mongo;

    @MockBean
    JwtDecoder jwtDecoder;

    private Utilisateur agriculteur;
    private Utilisateur responsable;
    private Utilisateur chef;
    private Utilisateur admin;
    private Verger verger;

    @BeforeAll
    void verifierBase() {
        assertEqualsS("oliveconnect_real_roles_test", mongo.getDb().getName());
    }

    private void assertEqualsS(String attendu, String reel) {
        org.junit.jupiter.api.Assertions.assertEquals(attendu, reel);
    }

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        agriculteur = utilisateur(Role.AGRICULTEUR);
        responsable = utilisateur(Role.RESPONSABLE_COLLECTE);
        chef = utilisateur(Role.CHEF_EQUIPE);
        admin = utilisateur(Role.ADMIN);
        verger = vergers.insert(Verger.builder().nom("Verger").superficieHa(5.0).variete("Chemlali")
                .statut(com.oliveconnect.model.enums.StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.76, 34.74))
                .proprietaireId(agriculteur.getId()).build());
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("Reel")
                .email("reel-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    /** Simule le decodeur : le jeton porte l'email, le role vient de la base. */
    private void connecter(Utilisateur utilisateur) {
        Jwt jwt = Jwt.withTokenValue("jeton-de-test")
                .header("alg", "none")
                .claim("email", utilisateur.getEmail())
                .claim("email_verified", true)
                .claim("sub", "google-sub")
                .build();
        when(jwtDecoder.decode(anyString())).thenReturn(jwt);
    }

    private String corpsVerger() {
        return "{\"nom\":\"Nouveau\",\"superficieHa\":5,\"variete\":\"Chemlali\","
                + "\"localisation\":{\"longitude\":10.7,\"latitude\":34.7}}";
    }

    private String corpsDemande() {
        return "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + LocalDate.now().plusDays(10)
                + "\",\"vergerId\":\"" + verger.getId() + "\"}";
    }

    private String corpsAlerte() {
        return "{\"type\":\"MATURITE\",\"description\":\"Test\",\"vergerId\":\"" + verger.getId() + "\"}";
    }

    @Test
    void responsableCollecteNePeutPasCreerVergerAlerteOuDemande() throws Exception {
        connecter(responsable);
        mvc.perform(post("/api/vergers").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsVerger()))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/alertes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsAlerte()))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande()))
                .andExpect(status().isForbidden());
    }

    @Test
    void agriculteurPeutCreerLesTrois() throws Exception {
        connecter(agriculteur);
        mvc.perform(post("/api/vergers").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsVerger()))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/alertes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsAlerte()))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande()))
                .andExpect(status().isCreated());
    }

    @Test
    void tousLesEndpointsDemandes_selonLeRoleReel() throws Exception {
        DemandeRecolte nouvelle = demande(StatutDemande.NOUVELLE);
        DemandeRecolte planifiee = demande(StatutDemande.PLANIFIEE);
        DemandeRecolte enCours = demande(StatutDemande.EN_COURS);

        // AGRICULTEUR : lecture, creation, modification, annulation
        connecter(agriculteur);
        mvc.perform(get("/api/demandes").header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        mvc.perform(get("/api/demandes/" + nouvelle.getId()).header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isCreated());
        mvc.perform(put("/api/demandes/" + nouvelle.getId()).header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isOk());
        mvc.perform(put("/api/demandes/" + nouvelle.getId() + "/annuler")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        // transitions refusees aux agriculteurs
        mvc.perform(put("/api/demandes/" + nouvelle.getId() + "/planifier")
                .header("Authorization", "Bearer jeton")).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + planifiee.getId() + "/demarrer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + enCours.getId() + "/terminer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isForbidden());

        // RESPONSABLE_COLLECTE : lecture, planifier/demarrer/terminer ; PAS de creation/modification
        DemandeRecolte aPlanifier = demande(StatutDemande.NOUVELLE);
        DemandeRecolte aDemarrer = demande(StatutDemande.PLANIFIEE);
        DemandeRecolte aTerminer = demande(StatutDemande.EN_COURS);
        // Audit C4 : la tournee est la source de verite du cycle demande.
        tournee(StatutTournee.PLANIFIEE);
        tournee(StatutTournee.TERMINEE);
        connecter(responsable);
        mvc.perform(get("/api/demandes").header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        mvc.perform(get("/api/demandes/" + nouvelle.getId()).header("Authorization", "Bearer jeton"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + nouvelle.getId()).header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + aPlanifier.getId() + "/planifier")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        mvc.perform(put("/api/demandes/" + aDemarrer.getId() + "/demarrer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        mvc.perform(put("/api/demandes/" + aTerminer.getId() + "/terminer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());

        // CHEF_EQUIPE : demarrer/terminer uniquement
        DemandeRecolte chefPlanifiee = demande(StatutDemande.PLANIFIEE);
        DemandeRecolte chefEnCours = demande(StatutDemande.EN_COURS);
        connecter(chef);
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + nouvelle.getId() + "/planifier")
                .header("Authorization", "Bearer jeton")).andExpect(status().isForbidden());
        mvc.perform(put("/api/demandes/" + chefPlanifiee.getId() + "/demarrer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());
        mvc.perform(put("/api/demandes/" + chefEnCours.getId() + "/terminer")
                .header("Authorization", "Bearer jeton")).andExpect(status().isOk());

        // VISITEUR : aucune ecriture
        Utilisateur visiteur = utilisateur(Role.VISITEUR);
        connecter(visiteur);
        mvc.perform(post("/api/demandes").header("Authorization", "Bearer jeton")
                .contentType(MediaType.APPLICATION_JSON).content(corpsDemande())).andExpect(status().isForbidden());
    }

    private DemandeRecolte demande(StatutDemande statut) {
        return demandes.insert(DemandeRecolte.builder()
                .type(com.oliveconnect.model.enums.TypeDemande.PLANIFIEE)
                .dateSouhaitee(LocalDate.now().plusDays(10)).dateCreation(Instant.now())
                .statut(statut).motif("Test").agriculteurId(agriculteur.getId())
                .vergerId(verger.getId()).build());
    }

    /** Audit C4 : tournee couvrant le verger, affectee au chef d'equipe de test. */
    private Tournee tournee(StatutTournee statut) {
        return tournees.insert(Tournee.builder()
                .dateDebut(Instant.parse("2030-12-01T08:00:00Z"))
                .dateFin(Instant.parse("2030-12-01T18:00:00Z"))
                .statut(statut)
                .chefEquipeId(chef.getId())
                .etapes(List.of(EtapeCollecte.builder()
                        .vergerId(verger.getId()).ordre(1)
                        .avancement(statut == StatutTournee.TERMINEE ? 100.0 : 0.0)
                        .quantiteRecolteeKg(0.0).build()))
                .version(1L)
                .build());
    }
}