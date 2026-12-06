package com.oliveconnect.controller;

import com.oliveconnect.model.Creneau;
import com.oliveconnect.model.Notification;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.model.enums.StatutVerger;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.AffectationRepository;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.RessourceRepository;
import com.oliveconnect.repository.TourneeRepository;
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
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tests d'integration F3 - ressources et tournees (M6 Jahha #1-5).
 * <p>
 * Verify : CRUD ressources, roles, chevauchement de creneaux, verrou
 * optimiste (findAndModify + version), avancement, notifications M5.
 * Base isolee : oliveconnect_m6_test (recreation a chaque test).
 */
@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m6_test",
        "spring.data.mongodb.database=oliveconnect_m6_test",
        "spring.data.mongodb.auto-index-creation=false"
})
@AutoConfigureMockMvc
class F3RessourcesTourneesTest {

    private static final Instant DEBUT = Instant.parse("2026-12-01T08:00:00Z");
    private static final Instant FIN = DEBUT.plusSeconds(12 * 3600);

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired VergerRepository vergers;
    @Autowired RessourceRepository ressources;
    @Autowired AffectationRepository affectations;
    @Autowired TourneeRepository tournees;
    @Autowired NotificationRepository notifications;

    private Utilisateur logisticien;
    private Utilisateur responsable;
    private Utilisateur chef;
    private Utilisateur chef2;
    private Utilisateur agriculteur;
    private Verger verger;
    private Ressource tracteur;

    @BeforeEach
    void preparer() {
        assertEquals("oliveconnect_m6_test", mongo.getDb().getName());
        mongo.getDb().drop();
        logisticien = utilisateur(Role.RESPONSABLE_LOGISTIQUE);
        responsable = utilisateur(Role.RESPONSABLE_COLLECTE);
        chef = utilisateur(Role.CHEF_EQUIPE);
        chef2 = utilisateur(Role.CHEF_EQUIPE);
        agriculteur = utilisateur(Role.AGRICULTEUR);
        verger = verger();
        tracteur = ressource("Tracteur MF-01", CategorieRessource.TRACTEUR, EtatRessource.OPERATIONNELLE, List.of());
    }

    private Utilisateur utilisateur(Role role) {
        return utilisateurs.insert(Utilisateur.builder().nom("Test").prenom("M6")
                .email("m6-" + role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.com")
                .role(role).actif(true).build());
    }

    private Verger verger() {
        return vergers.insert(Verger.builder().nom("Verger M6").superficieHa(5.0).variete("Chemlali")
                .statut(StatutVerger.DISPONIBLE).localisation(new GeoJsonPoint(10.76, 34.74))
                .proprietaireId(agriculteur.getId()).build());
    }

    private Ressource ressource(String nom, CategorieRessource categorie, EtatRessource etat,
                                List<Creneau> indisponibilites) {
        return ressources.insert(Ressource.builder().nom(nom).categorie(categorie).etat(etat)
                .indisponibilites(indisponibilites).build());
    }

    private JwtRequestPostProcessor jeton(Utilisateur utilisateur) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + utilisateur.getRole().name()))
                .jwt(j -> j.claim("email", utilisateur.getEmail()).claim("email_verified", true));
    }

    private String ressourceJson(String nom, String categorie, String etat, String indisponibilites) {
        return "{\"nom\":\"" + nom + "\",\"categorie\":\"" + categorie + "\""
                + (etat == null ? "" : ",\"etat\":\"" + etat + "\"")
                + (indisponibilites == null ? "" : ",\"indisponibilites\":" + indisponibilites) + "}";
    }

    private String tourneeJson(String chefId, String vergerId, String ressourceId,
                               String debut, String fin) {
        String planning = ressourceId == null ? "" : "{\"ressourceId\":\"" + ressourceId + "\""
                + (debut == null ? "" : ",\"debut\":\"" + debut + "\",\"fin\":\"" + fin + "\"")
                + "}";
        return "{\"dateDebut\":\"" + DEBUT + "\",\"dateFin\":\"" + FIN + "\","
                + "\"chefEquipeId\":\"" + chefId + "\","
                + "\"vergers\":[{\"vergerId\":\"" + vergerId + "\",\"ordre\":1}],"
                + "\"ressources\":[" + planning + "]}";
    }

    private String idDepuis(String json) {
        return JsonPath.parse(json).read("$.id");
    }

    private String premierIdDepuisListe(String json) {
        return JsonPath.parse(json).read("$[0].id");
    }

    // ---------- F3.1 Ressources ----------

    @Test
    void creerRessource_parLogisticienUniquement() throws Exception {
        String corps = ressourceJson("Tracteur MF-02", "TRACTEUR", null, null);

        mvc.perform(post("/api/ressources").with(jeton(logisticien))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nom").value("Tracteur MF-02"))
                .andExpect(jsonPath("$.etat").value("OPERATIONNELLE"))
                .andExpect(jsonPath("$.version").value(0));

        mvc.perform(post("/api/ressources").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/ressources").contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void listerFiltrerModifierEtSupprimerRessource() throws Exception {
        ressource("Benne B-01", CategorieRessource.BENNE, EtatRessource.OPERATIONNELLE, List.of());

        mvc.perform(get("/api/ressources").with(jeton(responsable)).param("categorie", "TRACTEUR"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nom").value("Tracteur MF-01"));

        mvc.perform(get("/api/ressources").with(jeton(responsable)).param("categorie", "INCONNU"))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/ressources/" + tracteur.getId()).with(jeton(chef)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(tracteur.getId().toHexString()));

        mvc.perform(put("/api/ressources/" + tracteur.getId()).with(jeton(logisticien))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"etat\":\"EN_MAINTENANCE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.etat").value("EN_MAINTENANCE"))
                .andExpect(jsonPath("$.disponible").value(false));

        mvc.perform(delete("/api/ressources/" + tracteur.getId()).with(jeton(logisticien)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/ressources/" + tracteur.getId()).with(jeton(logisticien)))
                .andExpect(status().isNotFound());
    }

    // ---------- F3.2 Tournees ----------

    @Test
    void planifierTournee_reserverRessourceEtNotifierLeChef() throws Exception {
        String corps = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(),
                tracteur.getId().toHexString(), DEBUT.plusSeconds(3600).toString(),
                DEBUT.plusSeconds(5 * 3600).toString());

        String reponse = mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.statut").value("PLANIFIEE"))
                .andExpect(jsonPath("$.chefEquipeId").value(chef.getId().toHexString()))
                .andExpect(jsonPath("$.etapes.length()").value(1))
                .andExpect(jsonPath("$.avancementGlobal").value(0.0))
                .andReturn().getResponse().getContentAsString();

        String tourneeId = idDepuis(reponse);
        assertEquals(1, affectations.findByTourneeId(
                new org.bson.types.ObjectId(tourneeId)).size());
        assertTrue(mongo.findById(new org.bson.types.ObjectId(tourneeId), Tournee.class).getVersion() >= 0);
        assertTrue(notifications.findByDestinataireIdAndLuFalse(chef.getId()).stream()
                .anyMatch(n -> n.getType() == TypeNotification.TOURNEE_AFFECTEE));
    }

    @Test
    void chevauchementRefuse_creneauContiguAutorise() throws Exception {
        String chefId = chef.getId().toHexString();
        String vergerId = verger.getId().toHexString();
        String tracteurId = tracteur.getId().toHexString();

        // 08:00-12:00 accepte
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tourneeJson(chefId, vergerId, tracteurId,
                                DEBUT.toString(), DEBUT.plusSeconds(4 * 3600).toString())))
                .andExpect(status().isCreated());

        // 11:00-15:00 chevauche -> 409
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tourneeJson(chefId, vergerId, tracteurId,
                                DEBUT.plusSeconds(3 * 3600).toString(),
                                DEBUT.plusSeconds(7 * 3600).toString())))
                .andExpect(status().isConflict());

        // 12:00-16:00 contigu -> accepte
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tourneeJson(chefId, vergerId, tracteurId,
                                DEBUT.plusSeconds(4 * 3600).toString(),
                                DEBUT.plusSeconds(8 * 3600).toString())))
                .andExpect(status().isCreated());
    }

    @Test
    void indisponibiliteEtRessourceEnMaintenance_refusees() throws Exception {
        Ressource indisponible = ressource("Benne B-02", CategorieRessource.BENNE,
                EtatRessource.OPERATIONNELLE,
                List.of(Creneau.builder().debut(DEBUT).fin(DEBUT.plusSeconds(6 * 3600)).build()));
        String corps = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(),
                indisponible.getId().toHexString(), DEBUT.plusSeconds(3600).toString(),
                DEBUT.plusSeconds(5 * 3600).toString());
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isConflict());

        Ressource maintenance = ressource("Benne B-03", CategorieRessource.BENNE,
                EtatRessource.EN_MAINTENANCE, List.of());
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corps.replace(indisponible.getId().toHexString(),
                                maintenance.getId().toHexString())))
                .andExpect(status().isConflict());
    }

    @Test
    void planifierTournee_rolesEtDonneesInvalides() throws Exception {
        String corps = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(),
                null, null, null);

        mvc.perform(post("/api/tournees").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/tournees").with(jeton(agriculteur))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/tournees").contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isUnauthorized());

        String mauvaisChef = corps.replace(chef.getId().toHexString(), agriculteur.getId().toHexString());
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(mauvaisChef))
                .andExpect(status().isBadRequest());

        String mauvaisVerger = corps.replace(verger.getId().toHexString(),
                new org.bson.types.ObjectId().toHexString());
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(mauvaisVerger))
                .andExpect(status().isNotFound());

        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corps.replace(verger.getId().toHexString(), "pas-un-id")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void avancement_chefAffecteSeulement_etVerrouOptimiste() throws Exception {
        String corps = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(), null, null, null);
        String reponse = mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = idDepuis(reponse);
        String av = "{\"vergerId\":\"" + verger.getId().toHexString() + "\",\"avancement\":50,"
                + "\"quantiteRecolteeKg\":320.5}";

        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON).content(av))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("EN_COURS"))
                .andExpect(jsonPath("$.avancementGlobal").value(50.0))
                .andExpect(jsonPath("$.etapes[0].quantiteRecolteeKg").value(320.5));

        // Version perimee (0 alors que la tournee est desormais en version 1) -> 409
        String avPerime = av.replace("\"quantiteRecolteeKg\":320.5",
                "\"version\":0,\"quantiteRecolteeKg\":320.5");
        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON).content(avPerime))
                .andExpect(status().isConflict());

        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef2))
                        .contentType(MediaType.APPLICATION_JSON).content(av))
                .andExpect(status().isForbidden());

        String idVergerInconnu = new org.bson.types.ObjectId().toHexString();
        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(av.replace(verger.getId().toHexString(), idVergerInconnu)))
                .andExpect(status().isNotFound());

        // 120 % : hors bornes -> 400 (remplacement CIBLE : "50" peut exister
        // dans l'ObjectId hex du verger et le corrompre).
        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(av.replace("\"avancement\":50", "\"avancement\":120")))
                .andExpect(status().isBadRequest());

        // 100 % sur l'unique etape -> TERMINEE (sans version : version courante utilisee)
        mvc.perform(put("/api/tournees/" + id + "/avancement").with(jeton(chef))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(av.replace("\"avancement\":50", "\"avancement\":100")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statut").value("TERMINEE"));
    }

    @Test
    void consultationSelonLeRole_chefVoitSesTourneesUniquement() throws Exception {
        String corps = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(), null, null, null);
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(corps))
                .andExpect(status().isCreated());
        String id = premierIdDepuisListe(mvc.perform(get("/api/tournees").with(jeton(chef)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        mvc.perform(get("/api/tournees/" + id).with(jeton(chef)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/tournees/" + id).with(jeton(chef2)))
                .andExpect(status().isForbidden());
        // Audit suivi recolte : l'agriculteur proprietaire du verger visite
        // lit les tournees de SES vergers (ici, la tournee creee ci-dessus).
        mvc.perform(get("/api/tournees").with(jeton(agriculteur)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/tournees/" + id).with(jeton(responsable)))
                .andExpect(status().isOk());

        // Une ressource affectee ne peut pas etre supprimee.
        String avecRessource = tourneeJson(chef.getId().toHexString(), verger.getId().toHexString(),
                tracteur.getId().toHexString(), DEBUT.plusSeconds(3600).toString(),
                DEBUT.plusSeconds(7 * 3600).toString());
        mvc.perform(post("/api/tournees").with(jeton(responsable))
                        .contentType(MediaType.APPLICATION_JSON).content(avecRessource))
                .andExpect(status().isCreated());
        mvc.perform(delete("/api/ressources/" + tracteur.getId()).with(jeton(logisticien)))
                .andExpect(status().isConflict());
    }
}
