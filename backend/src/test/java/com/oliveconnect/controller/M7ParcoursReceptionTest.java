package com.oliveconnect.controller;

import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutVerger;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * M7 Jahha #3 : parcours complet recolte -> tournee -> suivi -> pressoir,
 * plus les regles de capacite, de role et de confirmation (M7 Jahha #1-2).
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m7_jahha_test",
        "spring.data.mongodb.database=oliveconnect_m7_jahha_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class M7ParcoursReceptionTest {

    private static final String DEBUT = "2030-12-01T08:00:00Z";
    private static final String FIN = "2030-12-01T18:00:00Z";

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired NotificationRepository notifications;

    private Utilisateur agriculteur;
    private Utilisateur responsableCollecte;
    private Utilisateur chef;
    private Utilisateur admin;
    private Utilisateur responsablePressoir;
    private Utilisateur autreResponsable;
    private Verger verger;

    @BeforeEach
    void preparer() {
        mongo.getDb().drop();
        agriculteur = utilisateur(Role.AGRICULTEUR);
        responsableCollecte = utilisateur(Role.RESPONSABLE_COLLECTE);
        chef = utilisateur(Role.CHEF_EQUIPE);
        admin = utilisateur(Role.ADMIN);
        responsablePressoir = utilisateur(Role.RESPONSABLE_PRESSOIR);
        autreResponsable = utilisateur(Role.RESPONSABLE_PRESSOIR);
        verger = vergers.insert(Verger.builder().nom("Verger M7").superficieHa(5.0).variete("Chemlali")
                .statut(StatutVerger.DISPONIBLE).localisation(new GeoJsonPoint(10.76, 34.74))
                .proprietaireId(agriculteur.getId()).build());
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("M7")
                .email("m7-jahha-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    private JwtRequestPostProcessor jeton(Utilisateur utilisateur) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + utilisateur.getRole().name()))
                .jwt(j -> j.claim("email", utilisateur.getEmail()).claim("email_verified", true));
    }

    private String idDepuis(String json) {
        return JsonPath.parse(json).read("$.id", String.class);
    }

    private String corpsPressoir(double capacite, Utilisateur responsable) {
        return "{\"nom\":\"Pressoir M7\",\"localisation\":{\"longitude\":10.76,\"latitude\":34.74},"
                + "\"capaciteTotaleKg\":" + capacite + ",\"responsablesIds\":[\""
                + responsable.getId().toHexString() + "\"]}";
    }

    private String pressoir(Utilisateur createur, String corps) throws Exception {
        String reponse = mvc.perform(post("/api/pressoirs").with(jeton(createur))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return idDepuis(reponse);
    }

    private String tournee() throws Exception {
        return tournee(verger);
    }

    private String tournee(Verger... vergersTournee) throws Exception {
        String etapes = java.util.Arrays.stream(vergersTournee)
                .map(v -> "{\"vergerId\":\"" + v.getId().toHexString() + "\"}")
                .collect(java.util.stream.Collectors.joining(","));
        String corps = "{\"dateDebut\":\"" + DEBUT + "\",\"dateFin\":\"" + FIN + "\","
                + "\"chefEquipeId\":\"" + chef.getId().toHexString() + "\","
                + "\"vergers\":[" + etapes + "],"
                + "\"ressources\":[]}";
        String reponse = mvc.perform(post("/api/tournees").with(jeton(responsableCollecte))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return idDepuis(reponse);
    }

    @Test
    void suiviTourneePartageeLimiteLesEtapesEtNotifieSeulementLeProprietaire() throws Exception {
        Utilisateur voisin = utilisateur(Role.AGRICULTEUR);
        Utilisateur tiers = utilisateur(Role.AGRICULTEUR);
        Verger autre = vergers.insert(Verger.builder().nom("Verger voisin").superficieHa(4.0)
                .variete("Chemlali").statut(StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.77, 34.76)).proprietaireId(voisin.getId()).build());
        String id = tournee(verger, autre);
        String detail = "/api/tournees/" + id;
        String avancement = "{\"vergerId\":\"" + verger.getId().toHexString()
                + "\",\"avancement\":100,\"quantiteRecolteeKg\":400}";

        mvc.perform(put(detail + "/avancement").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(avancement))
                .andExpect(status().isForbidden());
        mvc.perform(put(detail + "/avancement").with(jeton(chef)).contentType(MediaType.APPLICATION_JSON)
                        .content(avancement.replace("\"quantiteRecolteeKg\":400", "\"quantiteRecolteeKg\":-1")))
                .andExpect(status().isBadRequest());
        mvc.perform(put(detail + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON).content(avancement))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("EN_COURS"));
        mvc.perform(put(detail + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON).content(avancement))
                .andExpect(status().isOk());

        mvc.perform(get(detail).with(jeton(agriculteur))).andExpect(status().isOk())
                .andExpect(jsonPath("$.etapes.length()").value(1))
                .andExpect(jsonPath("$.etapes[0].vergerNom").value("Verger M7"))
                .andExpect(jsonPath("$.avancementGlobal").value(100.0));
        mvc.perform(get("/api/tournees").with(jeton(voisin))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].etapes.length()").value(1))
                .andExpect(jsonPath("$[0].etapes[0].vergerId").value(autre.getId().toHexString()))
                .andExpect(jsonPath("$[0].avancementGlobal").value(0.0));
        mvc.perform(get(detail).with(jeton(tiers))).andExpect(status().isForbidden());

        var suivi = notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.AVANCEMENT_RECOLTE).toList();
        assertEquals(1, suivi.size());
        assertEquals(id, suivi.getFirst().getObjetId().toHexString());
        assertTrue(suivi.getFirst().getMessage().contains("terminee"));
        assertTrue(notifications.findByDestinataireIdAndLuFalse(voisin.getId()).stream()
                .noneMatch(n -> n.getType() == TypeNotification.AVANCEMENT_RECOLTE));
    }

    @Test
    void chefTransmetUneTourneeTermineeEtSeulLeResponsableChoisiRecoitLaNotification() throws Exception {
        String tourneeId = tournee();
        String pressoirId = pressoir(admin, corpsPressoir(5000, responsablePressoir));
        String endpoint = "/api/receptions/transferts/" + tourneeId;
        String demande = """
                {"pressoirId":"%s","responsableId":"%s","poidsPrevuKg":1000}
                """.formatted(pressoirId, responsablePressoir.getId().toHexString());
        mvc.perform(get("/api/receptions/destinations").with(jeton(chef)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].pressoirId").value(pressoirId));
        mvc.perform(get("/api/receptions/destinations").with(jeton(agriculteur)))
                .andExpect(status().isForbidden());
        mvc.perform(post(endpoint).with(jeton(chef)).contentType(MediaType.APPLICATION_JSON).content(demande))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.detail").isString());
        mvc.perform(put("/api/tournees/" + tourneeId + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"vergerId":"%s","avancement":100,"quantiteRecolteeKg":1000}
                                """.formatted(verger.getId().toHexString())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.statut").value("TERMINEE"));
        mvc.perform(post(endpoint).with(jeton(utilisateur(Role.CHEF_EQUIPE)))
                        .contentType(MediaType.APPLICATION_JSON).content(demande))
                .andExpect(status().isForbidden());
        mvc.perform(post(endpoint).with(jeton(chef)).contentType(MediaType.APPLICATION_JSON)
                        .content(demande.replace(responsablePressoir.getId().toHexString(), autreResponsable.getId().toHexString())))
                .andExpect(status().isBadRequest());

        for (int essai = 0; essai < 2; essai++) {
            mvc.perform(post(endpoint).with(jeton(chef)).contentType(MediaType.APPLICATION_JSON).content(demande))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.statut").value("EN_ATTENTE"))
                    .andExpect(jsonPath("$.tourneeId").value(tourneeId));
        }
        mvc.perform(get("/api/tournees/" + tourneeId).with(jeton(chef)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.receptionTransmise").value(true));
        mvc.perform(get("/api/receptions").with(jeton(responsablePressoir)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].poidsPrevuKg").value(1000.0));
        mvc.perform(get("/api/receptions").with(jeton(autreResponsable)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        assertEquals(1, notifications.findByDestinataireIdAndLuFalse(responsablePressoir.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.RECEPTION_A_TRAITER).count());
        assertTrue(notifications.findByDestinataireIdAndLuFalse(autreResponsable.getId()).isEmpty());
    }

    @Test
    void receptionConfirmeeNotifieUneFoisChaqueAgriculteurConcerne() throws Exception {
        Utilisateur voisin = utilisateur(Role.AGRICULTEUR);
        Utilisateur tiers = utilisateur(Role.AGRICULTEUR);
        Verger deuxiemeVerger = vergers.insert(Verger.builder().nom("Verger du Sud").superficieHa(4.0)
                .variete("Chemlali").statut(StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.77, 34.76)).proprietaireId(agriculteur.getId()).build());
        Verger vergerVoisin = vergers.insert(Verger.builder().nom("Verger du voisin").superficieHa(4.0)
                .variete("Chemlali").statut(StatutVerger.DISPONIBLE)
                .localisation(new GeoJsonPoint(10.78, 34.76)).proprietaireId(voisin.getId()).build());
        String tourneeId = tournee(verger, deuxiemeVerger, vergerVoisin);
        String pressoirId = pressoir(admin, corpsPressoir(5000, responsablePressoir));
        String receptionId = idDepuis(mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"pressoirId":"%s","tourneeId":"%s","poidsPrevuKg":1000}
                                """.formatted(pressoirId, tourneeId)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        String corps = "{\"poidsKg\":980,\"qualite\":\"BONNE\"}";
        String action = "/api/receptions/" + receptionId + "/confirmer";
        mvc.perform(put(action).with(jeton(responsablePressoir)).contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isOk());
        mvc.perform(put(action).with(jeton(responsablePressoir)).contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isConflict());

        var principal = notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.RECEPTION_CONFIRMEE).toList();
        assertEquals(1, principal.size());
        assertEquals(receptionId, principal.getFirst().getObjetId().toHexString());
        assertTrue(principal.getFirst().getMessage().contains("Pressoir M7"));
        assertTrue(principal.getFirst().getMessage().contains("Verger M7"));
        assertTrue(principal.getFirst().getMessage().contains("Verger du Sud"));
        assertTrue(!principal.getFirst().getMessage().contains("Verger du voisin"));

        var autre = notifications.findByDestinataireIdAndLuFalse(voisin.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.RECEPTION_CONFIRMEE).toList();
        assertEquals(1, autre.size());
        assertTrue(autre.getFirst().getMessage().contains("Verger du voisin"));
        assertTrue(notifications.findByDestinataireIdAndLuFalse(tiers.getId()).isEmpty());
        assertEquals(1, notifications.findByDestinataireIdAndLuFalse(responsablePressoir.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.RECEPTION_CONFIRMEE).count());
    }

    @Test
    void c8SuiviRecolteNotifieLeProprietaireEtListePourLagriculteur() throws Exception {
        // 1. Creation de tournee sur SON verger -> notification TOURNEE_CREEE.
        String tourneeId = tournee();
        assertEquals(1, notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.TOURNEE_CREEE).count());

        // 2. Le chef met l'avancement a 50 % -> notification AVANCEMENT_RECOLTE.
        mvc.perform(put("/api/tournees/" + tourneeId + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vergerId\":\"" + verger.getId().toHexString()
                                + "\",\"avancement\":50,\"quantiteRecolteeKg\":1000}"))
                .andExpect(status().isOk());
        assertTrue(notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .anyMatch(n -> n.getType() == TypeNotification.AVANCEMENT_RECOLTE
                        && n.getMessage().contains("50 %")));

        // 3. Avancement 100 % -> tournée TERMINEE -> message de fin.
        mvc.perform(put("/api/tournees/" + tourneeId + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vergerId\":\"" + verger.getId().toHexString()
                                + "\",\"avancement\":100,\"quantiteRecolteeKg\":3000}"))
                .andExpect(status().isOk());
        assertTrue(notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .anyMatch(n -> n.getType() == TypeNotification.AVANCEMENT_RECOLTE
                        && n.getMessage().contains("terminee")));

        // 4. L'agriculteur lit ses tournées (suivi) ; un autre rôle non concerné non.
        mvc.perform(get("/api/tournees").with(jeton(agriculteur)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/tournees").with(jeton(responsablePressoir)))
                .andExpect(status().isForbidden());
    }

    @Test
    void c6DemandesDeclareesNotifientLesResponsablesDeCollecte() throws Exception {
        // La declaration : PLANIFIEE puis URGENTE — chaque cas doit notifier
        // tous les responsables de collecte actifs.
        String planifiee = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"2030-12-01\",\"vergerId\":\""
                + verger.getId().toHexString() + "\"}";
        mvc.perform(post("/api/demandes").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(planifiee))
                .andExpect(status().isCreated());

        String urgente = "{\"type\":\"URGENTE\",\"dateSouhaitee\":\"2030-12-02\",\"vergerId\":\""
                + verger.getId().toHexString() + "\"}";
        mvc.perform(post("/api/demandes").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(urgente))
                .andExpect(status().isCreated());

        var nonLues = notifications.findByDestinataireIdAndLuFalse(responsableCollecte.getId());
        assertEquals(2, nonLues.stream()
                .filter(n -> n.getType() == TypeNotification.DEMANDE_CREEE).count());
        assertTrue(nonLues.stream().anyMatch(n ->
                n.getType() == TypeNotification.DEMANDE_CREEE
                && n.getMessage().startsWith("Nouvelle demande de recolte declaree")));
        assertTrue(nonLues.stream().anyMatch(n ->
                n.getType() == TypeNotification.DEMANDE_CREEE
                && n.getMessage().startsWith("Recolte URGENTE declaree")));

        // Un agriculteur n'est pas notifie de sa propre declaration.
        assertEquals(0, notifications.findByDestinataireIdAndLuFalse(agriculteur.getId()).stream()
                .filter(n -> n.getType() == TypeNotification.DEMANDE_CREEE).count());
    }

    @Test
    void parcoursCompletRecolteTourneeSuiviEtReception() throws Exception {
        // 1. Demande de recolte de l'agriculteur
        String demande = "{\"type\":\"PLANIFIEE\",\"dateSouhaitee\":\"2030-12-01\",\"vergerId\":\""
                + verger.getId().toHexString() + "\"}";
        mvc.perform(post("/api/demandes").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(demande))
                .andExpect(status().isCreated());

        // 2. Planification de la tournee et 3. suivi par le chef d'equipe
        String tourneeId = tournee();
        mvc.perform(put("/api/tournees/" + tourneeId + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vergerId\":\"" + verger.getId().toHexString()
                                + "\",\"avancement\":100,\"quantiteRecolteeKg\":3000}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("TERMINEE"));

        // 4. Pressoir et reception en attente (capacite reservee)
        String pressoirId = pressoir(admin, corpsPressoir(10000, responsablePressoir));
        String reception = "{\"pressoirId\":\"" + pressoirId + "\",\"tourneeId\":\"" + tourneeId
                + "\",\"poidsPrevuKg\":3000}";
        String reponse = mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.statut").value("EN_ATTENTE"))
                .andExpect(jsonPath("$.poidsPrevuKg").value(3000))
                .andReturn().getResponse().getContentAsString();
        String receptionId = idDepuis(reponse);

        mvc.perform(get("/api/pressoirs/" + pressoirId).with(jeton(responsablePressoir)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(7000.0));

        // 5. Confirmation avec poids reel et qualite
        mvc.perform(put("/api/receptions/" + receptionId + "/confirmer").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"poidsKg\":2850,\"qualite\":\"BONNE\","
                                + "\"dateReception\":\"2030-12-05T14:30:00Z\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("CONFIRMEE"))
                .andExpect(jsonPath("$.poidsKg").value(2850))
                .andExpect(jsonPath("$.qualite").value("BONNE"));

        // 6. Notification M5 et capacite liberee
        assertTrue(notifications.findByDestinataireIdAndLuFalse(responsablePressoir.getId()).stream()
                .anyMatch(n -> n.getType() == TypeNotification.RECEPTION_CONFIRMEE
                        && receptionId.equals(n.getObjetId().toHexString())));
        mvc.perform(get("/api/pressoirs/" + pressoirId).with(jeton(responsablePressoir)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(10000.0));

        mvc.perform(get("/api/receptions").with(jeton(responsableCollecte))
                        .param("statut", "CONFIRMEE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void capaciteRolesEtConfirmationSontControles() throws Exception {
        String pressoirId = pressoir(admin, corpsPressoir(10000, responsablePressoir));
        String reception = "{\"pressoirId\":\"" + pressoirId
                + "\",\"poidsPrevuKg\":3000,\"origine\":\"Apport direct\"}";

        mvc.perform(post("/api/receptions").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/receptions").with(jeton(responsableCollecte))
                        .contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/receptions").contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/receptions").with(jeton(autreResponsable))
                        .contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reception.replace("3000", "0")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reception.replace("3000", "12000")))
                .andExpect(status().isConflict());

        String reponse = mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(reception))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String receptionId = idDepuis(reponse);

        mvc.perform(put("/api/receptions/" + receptionId).with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"poidsPrevuKg\":13000}"))
                .andExpect(status().isConflict());

        mvc.perform(put("/api/receptions/" + receptionId + "/confirmer").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"poidsKg\":0,\"qualite\":\"BONNE\"}"))
                .andExpect(status().isBadRequest());

        String confirmation = "{\"poidsKg\":2850,\"qualite\":\"BONNE\"}";
        mvc.perform(put("/api/receptions/" + receptionId + "/confirmer").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(confirmation))
                .andExpect(status().isOk());
        mvc.perform(put("/api/receptions/" + receptionId + "/confirmer").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(confirmation))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/receptions").with(jeton(agriculteur)))
                .andExpect(status().isForbidden());

        String countApres = mvc.perform(get("/api/receptions").with(jeton(responsablePressoir))
                        .param("statut", "EN_ATTENTE"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertEquals(0, JsonPath.parse(countApres).read("$.length()", Integer.class));
    }

    @Test
    void c5LaCapaciteNEstJamaisDepassee() throws Exception {
        String pressoirId = pressoir(admin, corpsPressoir(1000, responsablePressoir));
        String corps600 = "{\"pressoirId\":\"" + pressoirId
                + "\",\"poidsPrevuKg\":600,\"origine\":\"Apport direct\"}";

        // Premiere reservation : 600 kg -> OK, capacite restante 400.
        mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(corps600))
                .andExpect(status().isCreated());

        // C5 : une seconde reservation de 600 depasserait (1200 > 1000). Le
        // verifie finale apres insertion annule la seconde et aucun etat
        // residuel ne subsiste.
        mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON).content(corps600))
                .andExpect(status().isConflict());

        mvc.perform(get("/api/receptions").with(jeton(responsablePressoir))
                        .param("pressoirId", pressoirId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].poidsPrevuKg").value(600.0));
        mvc.perform(get("/api/pressoirs/" + pressoirId).with(jeton(responsablePressoir)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capaciteDisponibleKg").value(400.0));
    }

    @Test
    void idorUnResponsableNeVoitQueLesReceptionsDeSesPressoirs() throws Exception {        // Pressoir de responsablePressoir (A) et pressoir d'un autre responsable (B),
        // chacun avec une reception EN_ATTENTE.
        String pressoirA = pressoir(admin, corpsPressoir(10000, responsablePressoir));
        String pressoirB = pressoir(admin, corpsPressoir(10000, autreResponsable));
        mvc.perform(post("/api/receptions").with(jeton(responsablePressoir))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pressoirId\":\"" + pressoirA
                                + "\",\"poidsPrevuKg\":1000,\"origine\":\"Apport direct\"}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/receptions").with(jeton(autreResponsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pressoirId\":\"" + pressoirB
                                + "\",\"poidsPrevuKg\":1000,\"origine\":\"Apport direct\"}"))
                .andExpect(status().isCreated());

        // Sans filtre : le responsable A ne voit que les siennes.
        String sansFiltre = mvc.perform(get("/api/receptions").with(jeton(responsablePressoir)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertEquals(1, JsonPath.parse(sansFiltre).read("$.length()", Integer.class));

        // IDOR (audit C3) : pressoirId explicite pointant vers B -> refuse (403),
        // pas de fuite des receptions du pressoir d'un autre responsable.
        mvc.perform(get("/api/receptions").with(jeton(responsablePressoir))
                        .param("pressoirId", pressoirB))
                .andExpect(status().isForbidden());

        // Le responsable B, lui, voit bien ses receptions.
        mvc.perform(get("/api/receptions").with(jeton(autreResponsable))
                        .param("pressoirId", pressoirB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void c7ReferentielChefsEquipePourLeFormulaireTournees() throws Exception {
        // Le formulaire de creation de tournee a besoin de la liste des chefs
        // actifs : le responsable de collecte la lit, un agriculteur non.
        mvc.perform(get("/api/referentiel/chefs-equipe").with(jeton(responsableCollecte)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(chef.getId().toHexString()))
                .andExpect(jsonPath("$[0].nom").value(chef.getNom()));

        mvc.perform(get("/api/referentiel/chefs-equipe").with(jeton(chef)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/referentiel/chefs-equipe").with(jeton(agriculteur)))
                .andExpect(status().isForbidden());
    }

    @Test
    void c9ReferentielVergersPourLeFormulaireTournees() throws Exception {
        // Le responsable collecte doit voir TOUS les vergers (meme ceux
        // d'agriculteurs qu'il ne possede pas) pour creer une tournee.
        mvc.perform(get("/api/referentiel/vergers").with(jeton(responsableCollecte)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(verger.getId().toHexString()))
                .andExpect(jsonPath("$[0].nom").value(verger.getNom()));

        mvc.perform(get("/api/referentiel/vergers").with(jeton(agriculteur)))
                .andExpect(status().isOk());

        mvc.perform(get("/api/referentiel/vergers").with(jeton(responsablePressoir)))
                .andExpect(status().isForbidden());
    }
}
