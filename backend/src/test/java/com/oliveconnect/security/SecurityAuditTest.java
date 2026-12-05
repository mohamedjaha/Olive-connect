package com.oliveconnect.security;

import com.oliveconnect.model.Alerte;
import com.oliveconnect.model.DemandeRecolte;
import com.oliveconnect.model.EtapeCollecte;
import com.oliveconnect.model.Notification;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutAlerte;
import com.oliveconnect.model.enums.StatutDemande;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.model.enums.TypeAlerte;
import com.oliveconnect.model.enums.TypeDemande;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.AlerteRepository;
import com.oliveconnect.repository.DemandeRecolteRepository;
import com.oliveconnect.repository.NotificationRepository;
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
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Audit de securite de TOUS les endpoints (Step 3, scenarios 1 a 9).
 * Les jetons sont simules par le post-processor MockMvc : le decoder reel
 * (signature JWKS, iss/exp/aud) est teste dans JwtValidationTest.
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_security_test",
        "spring.data.mongodb.database=oliveconnect_security_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class SecurityAuditTest {

    private static final String GHOST_EMAIL = "ghost-security@example.com";

    @Autowired MockMvc mvc;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired DemandeRecolteRepository demandes;
    @Autowired TourneeRepository tournees;
    @Autowired AlerteRepository alertes;
    @Autowired NotificationRepository notifications;
    @Autowired MongoTemplate mongo;

    private Utilisateur agriculteurA;
    private Utilisateur agriculteurB;
    private Utilisateur responsable;
    private Utilisateur chef;
    private Utilisateur admin;
    private Utilisateur visiteur;
    private Verger vergerA;
    private Verger vergerB;

    @BeforeAll
    void verifierBase() {
        assertEquals("oliveconnect_security_test", mongo.getDb().getName());
    }

    @BeforeEach
    void preparerDonnees() {
        mongo.getDb().drop();
        agriculteurA = utilisateur(Role.AGRICULTEUR);
        agriculteurB = utilisateur(Role.AGRICULTEUR);
        responsable = utilisateur(Role.RESPONSABLE_COLLECTE);
        chef = utilisateur(Role.CHEF_EQUIPE);
        admin = utilisateur(Role.ADMIN);
        visiteur = utilisateur(Role.VISITEUR);
        vergerA = verger(agriculteurA);
        vergerB = verger(agriculteurB);
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Audit").prenom("Test")
                .email("audit-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    private Verger verger(Utilisateur proprietaire) {
        return vergers.insert(Verger.builder().nom("Verger " + proprietaire.getRole()).superficieHa(8.0)
                .variete("Chemlali").statut(com.oliveconnect.model.enums.StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.76, 34.74)).proprietaireId(proprietaire.getId()).build());
    }

    private DemandeRecolte demande(Utilisateur agriculteur, Verger verger, StatutDemande statut) {
        return demandes.insert(DemandeRecolte.builder()
                .type(TypeDemande.PLANIFIEE).dateSouhaitee(LocalDate.now().plusDays(15))
                .dateCreation(Instant.now()).statut(statut).motif("Audit")
                .agriculteurId(agriculteur.getId()).vergerId(verger.getId()).build());
    }

    /** Audit C4 : tournee couvrant le verger, affectee au chef d'equipe de test. */
    private Tournee tournee(Verger verger, StatutTournee statut) {
        return tournees.insert(Tournee.builder()
                .dateDebut(Instant.now()).dateFin(Instant.now().plusSeconds(86400))
                .statut(statut).chefEquipeId(chef.getId())
                .etapes(List.of(EtapeCollecte.builder()
                        .vergerId(verger.getId()).ordre(1)
                        .avancement(statut == StatutTournee.TERMINEE ? 100.0 : 0.0)
                        .quantiteRecolteeKg(0.0).build()))
                .version(1L)
                .build());
    }

    private Alerte alerte(Utilisateur auteur, Verger verger, StatutAlerte statut) {
        return alertes.insert(Alerte.builder()
                .type(TypeAlerte.MATURITE).description("Alerte audit").dateCreation(Instant.now())
                .statut(statut).localisation(new GeoJsonPoint(10.76, 34.74))
                .historique(new java.util.ArrayList<>())
                .auteurId(auteur.getId()).vergerId(verger.getId()).build());
    }

    private Notification notification(Utilisateur destinataire) {
        return notifications.insert(Notification.builder().type(TypeNotification.ALERTE_CREEE)
                .message("Notification audit").dateCreation(Instant.now()).lu(false)
                .objetId(new ObjectId()).destinataireId(destinataire.getId()).build());
    }

    private JwtRequestPostProcessor jeton(Utilisateur utilisateur) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + utilisateur.getRole().name()))
                .jwt(j -> j.claim("email", utilisateur.getEmail()).claim("email_verified", true));
    }

    private JwtRequestPostProcessor jetonGhost() {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_VISITEUR"))
                .jwt(j -> j.claim("email", GHOST_EMAIL).claim("email_verified", true));
    }

    private String p(String chemin) {
        return chemin.replace("{vergerA}", vergerA.getId().toHexString())
                .replace("{vergerB}", vergerB.getId().toHexString());
    }

    private ResultActions appel(String methode, String chemin, JwtRequestPostProcessor jeton, String corps)
            throws Exception {
        var builder = request(HttpMethod.valueOf(methode), p(chemin))
                .contentType(MediaType.APPLICATION_JSON);
        if (jeton != null) builder.with(jeton);
        if (corps != null) builder.content(corps);
        return mvc.perform(builder);
    }

    private record Appel(String methode, String chemin, String corps) {}

    private List<Appel> appelsProteges() {
        DemandeRecolte demande = demande(agriculteurA, vergerA, StatutDemande.NOUVELLE);
        Alerte alerte = alerte(agriculteurA, vergerA, StatutAlerte.NOUVELLE);
        Notification notif = notification(agriculteurA);
        String idDemande = demande.getId().toHexString();
        String idAlerte = alerte.getId().toHexString();
        String idNotif = notif.getId().toHexString();
        String corpsVerger = "{\"nom\":\"V\",\"superficieHa\":1,\"variete\":\"Chemlali\",\"localisation\":{\"longitude\":10.7,\"latitude\":34.7}}";
        String corpsDemande = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + LocalDate.now().plusDays(10)
                + "\",\"vergerId\":\"" + vergerA.getId() + "\"}";
        return List.of(
                new Appel("GET", "/api/users/me", null),
                new Appel("GET", "/api/users/" + agriculteurA.getId(), null),
                new Appel("POST", "/api/users/register", "{\"nom\":\"A\",\"prenom\":\"B\"}"),
                new Appel("PATCH", "/api/users/" + agriculteurA.getId() + "/role", "{\"role\":\"AGRICULTEUR\"}"),
                new Appel("GET", "/api/vergers", null),
                new Appel("GET", "/api/vergers/{vergerA}", null),
                new Appel("POST", "/api/vergers", corpsVerger),
                new Appel("PUT", "/api/vergers/{vergerA}", corpsVerger),
                new Appel("GET", "/api/demandes", null),
                new Appel("GET", "/api/demandes/" + idDemande, null),
                new Appel("POST", "/api/demandes", corpsDemande),
                new Appel("PUT", "/api/demandes/" + idDemande, corpsDemande),
                new Appel("PUT", "/api/demandes/" + idDemande + "/planifier", null),
                new Appel("PUT", "/api/demandes/" + idDemande + "/demarrer", null),
                new Appel("PUT", "/api/demandes/" + idDemande + "/terminer", null),
                new Appel("PUT", "/api/demandes/" + idDemande + "/annuler", null),
                new Appel("GET", "/api/alertes", null),
                new Appel("POST", "/api/alertes", "{\"type\":\"MATURITE\",\"description\":\"A\",\"vergerId\":\"" + vergerA.getId() + "\"}"),
                new Appel("PUT", "/api/alertes/" + idAlerte + "/statut", "{\"statut\":\"EN_COURS\"}"),
                new Appel("GET", "/api/notifications", null),
                new Appel("GET", "/api/notifications/non-lues", null),
                new Appel("PUT", "/api/notifications/" + idNotif + "/lue", null),
                new Appel("GET", "/api/test/me", null),
                new Appel("GET", "/api/test/any-role", null),
                new Appel("GET", "/api/test/agriculteur", null),
                new Appel("GET", "/api/test/responsable-collecte", null),
                new Appel("GET", "/api/test/chef-equipe", null),
                new Appel("GET", "/api/test/pressoir", null),
                new Appel("GET", "/api/test/admin", null));
    }

    private String corps(Appel appel) {
        return appel.corps();
    }

    // ---------- Scenarios 1, 2, 9 : public / malformed / CORS ----------

    @Test
    void scenario1_sansJeton_401SurTousLesEndpointsProtegesEt200SurPublic() throws Exception {
        for (Appel appel : appelsProteges()) {
            appel(appel.methode(), appel.chemin(), null, corps(appel))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.status").value(401))
                    .andExpect(jsonPath("$.error").value("Unauthorized"))
                    .andExpect(jsonPath("$.message").exists());
        }
        mvc.perform(request(HttpMethod.GET, "/api/public/health")).andExpect(status().isOk());
    }

    @Test
    void scenario2_jetonMalforme_401() throws Exception {
        for (Appel appel : appelsProteges()) {
            mvc.perform(request(HttpMethod.valueOf(appel.methode()), p(appel.chemin()))
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("Authorization", "garbage-token"))
                    .andExpect(status().isUnauthorized());
            mvc.perform(request(HttpMethod.valueOf(appel.methode()), p(appel.chemin()))
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("Authorization", "Bearer "))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void scenario9_preflightCors_sansAuthentification() throws Exception {
        mvc.perform(options("/api/users/me")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(header().string("Access-Control-Allow-Headers",
                        org.hamcrest.Matchers.containsString("authorization")));
    }

    // ---------- Scenario 5 : roles autorises ----------

    @Test
    void scenario5_rolesAutorises_succes() throws Exception {
        String demain = LocalDate.now().plusDays(15).toString();
        String corpsVerger = "{\"nom\":\"V\",\"superficieHa\":1,\"variete\":\"Chemlali\",\"localisation\":{\"longitude\":10.7,\"latitude\":34.7}}";
        String corpsDemande = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + demain + "\",\"vergerId\":\"" + vergerA.getId() + "\"}";
        String idModifiable = demande(agriculteurA, vergerA, StatutDemande.NOUVELLE).getId().toHexString();

        // Tout role authentifie : profil, listes, sondes generiques
        for (Utilisateur u : List.of(agriculteurA, responsable, chef, admin, visiteur)) {
            appel("GET", "/api/users/me", jeton(u), null).andExpect(status().isOk());
            appel("GET", "/api/vergers", jeton(u), null).andExpect(status().isOk());
            appel("GET", "/api/demandes", jeton(u), null).andExpect(status().isOk());
            appel("GET", "/api/test/me", jeton(u), null).andExpect(status().isOk());
            appel("GET", "/api/test/any-role", jeton(u), null).andExpect(status().isOk());
        }
        for (Utilisateur u : List.of(agriculteurA, responsable, admin)) {
            appel("GET", "/api/alertes", jeton(u), null).andExpect(status().isOk());
        }

        // Profil propre, notifications
        appel("GET", "/api/users/" + agriculteurA.getId(), jeton(agriculteurA), null).andExpect(status().isOk());
        appel("GET", "/api/notifications", jeton(agriculteurA), null).andExpect(status().isOk());
        appel("GET", "/api/notifications/non-lues", jeton(agriculteurA), null).andExpect(status().isOk());
        appel("PUT", "/api/notifications/" + notification(agriculteurA).getId() + "/lue",
                jeton(agriculteurA), null).andExpect(status().isNoContent());

        // AGRICULTEUR : creer/modifier verger, creer/modifier/annuler demande, creer alerte
        appel("POST", "/api/vergers", jeton(agriculteurA), corpsVerger).andExpect(status().isCreated());
        appel("PUT", "/api/vergers/{vergerA}", jeton(agriculteurA), corpsVerger).andExpect(status().isOk());
        appel("GET", "/api/vergers/{vergerA}", jeton(agriculteurA), null).andExpect(status().isOk());
        appel("POST", "/api/demandes", jeton(agriculteurA), corpsDemande).andExpect(status().isCreated());
        appel("PUT", "/api/demandes/" + idModifiable, jeton(agriculteurA), corpsDemande).andExpect(status().isOk());
        appel("GET", "/api/demandes/" + idModifiable, jeton(agriculteurA), null).andExpect(status().isOk());
        appel("POST", "/api/alertes", jeton(agriculteurA),
                "{\"type\":\"MATURITE\",\"description\":\"A\",\"vergerId\":\"" + vergerA.getId() + "\"}")
                .andExpect(status().isCreated());

        // Transitions : chaque appel recoit une demande dans le bon etat
        for (Utilisateur u : List.of(responsable, admin)) {
            DemandeRecolte d = demande(agriculteurA, vergerA, StatutDemande.NOUVELLE);
            appel("PUT", "/api/demandes/" + d.getId() + "/planifier", jeton(u), null).andExpect(status().isOk());
        }
        // Audit C4 : la tournee est la source de verite — tournees de couverture
        // active (demarrage) et terminee (terminaison), affectees au chef.
        tournee(vergerA, StatutTournee.PLANIFIEE);
        tournee(vergerA, StatutTournee.TERMINEE);
        for (Utilisateur u : List.of(responsable, chef, admin)) {
            DemandeRecolte d = demande(agriculteurA, vergerA, StatutDemande.PLANIFIEE);
            appel("PUT", "/api/demandes/" + d.getId() + "/demarrer", jeton(u), null).andExpect(status().isOk());
            DemandeRecolte e = demande(agriculteurA, vergerA, StatutDemande.EN_COURS);
            appel("PUT", "/api/demandes/" + e.getId() + "/terminer", jeton(u), null).andExpect(status().isOk());
        }
        for (Utilisateur u : List.of(agriculteurA, responsable, admin)) {
            DemandeRecolte d = demande(agriculteurA, vergerA, StatutDemande.NOUVELLE);
            appel("PUT", "/api/demandes/" + d.getId() + "/annuler", jeton(u), null).andExpect(status().isOk());
        }

        // RESPONSABLE_COLLECTE : traiter une alerte
        Alerte a = alerte(agriculteurA, vergerA, StatutAlerte.NOUVELLE);
        appel("PUT", "/api/alertes/" + a.getId() + "/statut", jeton(responsable),
                "{\"statut\":\"EN_COURS\"}").andExpect(status().isOk());

        // ADMIN voit les vergers de tous (attribution de role testee ci-dessous)
        appel("GET", "/api/vergers/{vergerB}", jeton(admin), null).andExpect(status().isOk());

        // Sondes de role nominatives
        appel("GET", "/api/test/agriculteur", jeton(agriculteurA), null).andExpect(status().isOk());
        appel("GET", "/api/test/responsable-collecte", jeton(responsable), null).andExpect(status().isOk());
        appel("GET", "/api/test/chef-equipe", jeton(chef), null).andExpect(status().isOk());
        appel("GET", "/api/test/admin", jeton(admin), null).andExpect(status().isOk());
    }

    @Test
    void scenario5_adminPeutAttribuerUnRole() throws Exception {
        appel("PATCH", "/api/users/" + visiteur.getId() + "/role", jeton(admin),
                "{\"role\":\"RESPONSABLE_COLLECTE\"}").andExpect(status().isOk());
        appel("POST", "/api/users/register", jetonGhost(), "{\"nom\":\"Ghost\",\"prenom\":\"User\"}")
                .andExpect(status().isCreated());
    }

    // ---------- Scenario 6 : mauvais role -> 403 ----------

    @Test
    void scenario6_mauvaisRole_403SurChaqueEndpointRestreint() throws Exception {
        DemandeRecolte d = demande(agriculteurA, vergerA, StatutDemande.NOUVELLE);
        Alerte a = alerte(agriculteurA, vergerA, StatutAlerte.NOUVELLE);
        String idDemande = d.getId().toHexString();
        String idAlerte = a.getId().toHexString();
        String corpsVerger = "{\"nom\":\"V\",\"superficieHa\":1,\"variete\":\"Chemlali\",\"localisation\":{\"longitude\":10.7,\"latitude\":34.7}}";
        String corpsDemande = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + LocalDate.now().plusDays(10) + "\",\"vergerId\":\"" + vergerA.getId() + "\"}";

        // AGRICULTEUR requis
        appel("POST", "/api/vergers", jeton(visiteur), corpsVerger).andExpect(status().isForbidden());
        appel("POST", "/api/demandes", jeton(responsable), corpsDemande).andExpect(status().isForbidden());
        appel("PUT", "/api/demandes/" + idDemande, jeton(responsable), corpsDemande).andExpect(status().isForbidden());
        appel("POST", "/api/alertes", jeton(responsable),
                "{\"type\":\"MATURITE\",\"description\":\"A\",\"vergerId\":\"" + vergerA.getId() + "\"}")
                .andExpect(status().isForbidden());
        appel("GET", "/api/test/agriculteur", jeton(visiteur), null).andExpect(status().isForbidden());

        // RESPONSABLE_COLLECTE requis
        appel("PUT", "/api/alertes/" + idAlerte + "/statut", jeton(agriculteurA), "{\"statut\":\"EN_COURS\"}")
                .andExpect(status().isForbidden());
        appel("PUT", "/api/alertes/" + idAlerte + "/statut", jeton(chef), "{\"statut\":\"EN_COURS\"}")
                .andExpect(status().isForbidden());
        appel("GET", "/api/test/responsable-collecte", jeton(agriculteurA), null).andExpect(status().isForbidden());

        // planifier : responsable/admin
        appel("PUT", "/api/demandes/" + idDemande + "/planifier", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("PUT", "/api/demandes/" + idDemande + "/planifier", jeton(chef), null).andExpect(status().isForbidden());

        // demarrer/terminer : responsable/chef/admin
        appel("PUT", "/api/demandes/" + idDemande + "/demarrer", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("PUT", "/api/demandes/" + idDemande + "/terminer", jeton(agriculteurA), null).andExpect(status().isForbidden());

        // ADMIN requis
        appel("PATCH", "/api/users/" + agriculteurA.getId() + "/role", jeton(agriculteurA),
                "{\"role\":\"ADMIN\"}").andExpect(status().isForbidden());
        appel("GET", "/api/test/admin", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("GET", "/api/test/chef-equipe", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("GET", "/api/test/pressoir", jeton(agriculteurA), null).andExpect(status().isForbidden());

        // GET /api/alertes interdit au chef/visiteur
        appel("GET", "/api/alertes", jeton(chef), null).andExpect(status().isForbidden());
        appel("GET", "/api/alertes", jeton(visiteur), null).andExpect(status().isForbidden());
    }

    // ---------- Scenario 7 : IDOR ----------

    @Test
    void scenario7_accesAuxRessourcesDautrui_403Ou404() throws Exception {
        Utilisateur autre = agriculteurB;
        DemandeRecolte demandeB = demande(autre, vergerB, StatutDemande.NOUVELLE);
        Alerte alerteB = alerte(autre, vergerB, StatutAlerte.NOUVELLE);
        Notification notifB = notification(autre);
        String corpsVerger = "{\"nom\":\"V\",\"superficieHa\":1,\"variete\":\"Chemlali\",\"localisation\":{\"longitude\":10.7,\"latitude\":34.7}}";
        String corpsDemande = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"" + LocalDate.now().plusDays(10) + "\",\"vergerId\":\"" + vergerB.getId() + "\"}";

        appel("GET", "/api/users/" + autre.getId(), jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("GET", "/api/vergers/{vergerB}", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("PUT", "/api/vergers/{vergerB}", jeton(agriculteurA), corpsVerger).andExpect(status().isForbidden());
        appel("GET", "/api/demandes/" + demandeB.getId(), jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("PUT", "/api/demandes/" + demandeB.getId(), jeton(agriculteurA), corpsDemande).andExpect(status().isForbidden());
        appel("PUT", "/api/demandes/" + demandeB.getId() + "/annuler", jeton(agriculteurA), null).andExpect(status().isForbidden());
        appel("POST", "/api/demandes", jeton(agriculteurA), corpsDemande).andExpect(status().isForbidden());
        appel("POST", "/api/alertes", jeton(agriculteurA),
                "{\"type\":\"MATURITE\",\"description\":\"A\",\"vergerId\":\"" + vergerB.getId() + "\"}")
                .andExpect(status().isForbidden());
        appel("PUT", "/api/notifications/" + notifB.getId() + "/lue", jeton(agriculteurA), null)
                .andExpect(status().isNotFound());
        // alerteB n'est pas modifiable par un responsable d'un autre role ? le traitement est volontairement global (F2.2)
        assertTrue(alerteB.getId() != null);
    }

    // ---------- Scenario 8 : utilisateur non inscrit ----------

    @Test
    void scenario8_jetonValideSansUtilisateurEnBase_comportementDefini() throws Exception {
        // Avant inscription : profil 404, notifications refusees (compte inconnu)
        appel("GET", "/api/users/me", jetonGhost(), null).andExpect(status().isNotFound());
        appel("GET", "/api/notifications/non-lues", jetonGhost(), null).andExpect(status().isForbidden());
        // Inscription : 201 VISITEUR
        appel("POST", "/api/users/register", jetonGhost(), "{\"nom\":\"Ghost\",\"prenom\":\"User\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("VISITEUR"));
    }
}