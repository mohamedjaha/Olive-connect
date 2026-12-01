package com.oliveconnect.service;

import com.oliveconnect.model.Affectation;
import com.oliveconnect.dto.CreneauDto;
import com.oliveconnect.dto.RessourceRequest;
import com.oliveconnect.dto.RessourceUpdateRequest;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.*;
import com.oliveconnect.repository.*;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/oliveconnect_m6_integration_test",
        "spring.data.mongodb.database=oliveconnect_m6_integration_test",
        "spring.data.mongodb.auto-index-creation=false"
})
class RessourceServiceTest {
    private static final String BASE = "oliveconnect_m6_integration_test";
    private static final Instant DEBUT = Instant.parse("2030-12-01T08:00:00Z");
    @Autowired MongoTemplate mongo;
    @Autowired RessourceService service;
    @Autowired RessourceRepository ressources;
    @Autowired AffectationRepository affectations;
    @Autowired TourneeRepository tournees;
    @Autowired UtilisateurRepository utilisateurs;
    private final Map<String, List<ObjectId>> crees = new LinkedHashMap<>();
    private Utilisateur logisticien, collecte, agriculteur, chef, admin;
    private ObjectId verger, tournee;

    @BeforeEach void preparer() {
        assertEquals(BASE, mongo.getDb().getName());
        for (String nom : List.of("users", "vergers", "tournees", "ressources", "affectations")) {
            Document info = mongo.getDb().listCollections().filter(new Document("name", nom)).first();
            assertNotNull(info, "Initialiser la base M6 : " + nom);
            assertTrue(info.get("options", Document.class).containsKey("validator"), "Validateur absent : " + nom);
        }
        Document index = mongo.getCollection("affectations").listIndexes().into(new ArrayList<>()).stream()
                .filter(i -> "idx_affectations_ressource_creneau".equals(i.getString("name"))).findFirst().orElseThrow();
        assertEquals(new Document("ressourceId", 1).append("debut", 1).append("fin", 1), index.get("key"));
        logisticien = utilisateur(Role.RESPONSABLE_LOGISTIQUE, true);
        collecte = utilisateur(Role.RESPONSABLE_COLLECTE, true);
        agriculteur = utilisateur(Role.AGRICULTEUR, true);
        chef = utilisateur(Role.CHEF_EQUIPE, true);
        admin = utilisateur(Role.ADMIN, true);
        verger = inserer("vergers", new Document("nom", "Verger test M6").append("superficieHa", 5.0)
                .append("variete", "Chemlali").append("localisation", new Document("type", "Point")
                        .append("coordinates", List.of(10.76, 34.74)))
                .append("proprietaireId", agriculteur.getId()).append("statut", "DISPONIBLE"));
        tournee = inserer("tournees", new Document("dateDebut", Date.from(h(0)))
                .append("dateFin", Date.from(h(12))).append("statut", "PLANIFIEE").append("chefEquipeId", chef.getId())
                .append("etapes", List.of(new Document("vergerId", verger).append("ordre", 1)
                        .append("avancement", 0.0).append("quantiteRecolteeKg", 0.0))));
        connecter(logisticien);
    }

    @AfterEach void nettoyer() {
        SecurityContextHolder.clearContext();
        if (!BASE.equals(mongo.getDb().getName())) return;
        for (String nom : List.of("affectations", "tournees", "ressources", "vergers", "users")) {
            for (ObjectId id : crees.getOrDefault(nom, List.of())) {
                mongo.getCollection(nom).deleteOne(new Document("_id", id));
            }
        }
    }

    private Instant h(int heures) { return DEBUT.plusSeconds(heures * 3600L); }
    private void noter(String collection, ObjectId id) { crees.computeIfAbsent(collection, k -> new ArrayList<>()).add(id); }
    private ObjectId inserer(String collection, Document doc) {
        ObjectId id = new ObjectId();
        doc.put("_id", id);
        noter(collection, id);
        mongo.getCollection(collection).insertOne(doc);
        return id;
    }
    private Utilisateur utilisateur(Role role, boolean actif) {
        ObjectId id = new ObjectId();
        noter("users", id);
        return utilisateurs.insert(Utilisateur.builder().id(id).nom("Test").prenom("M6")
                .email("m6-" + UUID.randomUUID() + "@example.com").role(role).actif(actif).build());
    }
    private void connecter(Utilisateur u) {
        Jwt jwt = Jwt.withTokenValue("test-m6").header("alg", "RS256").claim("sub", u.getId().toHexString())
                .claim("email", u.getEmail()).claim("email_verified", true).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt,
                List.of(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()))));
    }
    private Ressource creer(CategorieRessource categorie) {
        Ressource r = service.creer(requete("  Ressource M6  ", categorie));
        noter("ressources", r.getId());
        return r;
    }
    private RessourceRequest requete(String nom, CategorieRessource categorie) {
        RessourceRequest req = new RessourceRequest();
        req.setNom(nom);
        req.setCategorie(categorie);
        req.setEtat(EtatRessource.OPERATIONNELLE);
        return req;
    }
    private Ressource modifierEtat(ObjectId id, EtatRessource etat) {
        RessourceUpdateRequest req = new RessourceUpdateRequest();
        req.setEtat(etat);
        return service.modifier(id, req);
    }
    private RessourceUpdateRequest indisponibilite(Instant debut, Instant fin) {
        CreneauDto c = new CreneauDto();
        c.setDebut(debut.toString());
        c.setFin(fin.toString());
        RessourceUpdateRequest req = new RessourceUpdateRequest();
        req.setIndisponibilites(List.of(c));
        return req;
    }
    private Affectation reserver(Ressource r, int debut, int fin, StatutAffectation statut) {
        return reserver(r, h(debut), h(fin), statut);
    }
    private Affectation reserver(Ressource r, Instant debut, Instant fin, StatutAffectation statut) {
        ObjectId id = new ObjectId();
        noter("affectations", id);
        return affectations.insert(Affectation.builder().id(id).ressourceId(r.getId()).tourneeId(tournee)
                .debut(debut).fin(fin).statut(statut).build());
    }
    private void refuser(HttpStatus statut, org.junit.jupiter.api.function.Executable action) {
        assertEquals(statut, assertThrows(ResponseStatusException.class, action).getStatusCode());
    }

    @Test void creerModifierEtConsulter() {
        for (CategorieRessource c : CategorieRessource.values()) {
            Ressource r = creer(c);
            assertEquals("Ressource M6", r.getNom());
            assertEquals(c, service.consulter(r.getId()).getCategorie());
            assertTrue(r.getIndisponibilites().isEmpty());
            assertEquals(EtatRessource.EN_MAINTENANCE, modifierEtat(r.getId(), EtatRessource.EN_MAINTENANCE).getEtat());
            assertEquals(EtatRessource.OPERATIONNELLE, modifierEtat(r.getId(), EtatRessource.OPERATIONNELLE).getEtat());
        }
    }

    @Test void chevauchementsEtBornes() {
        Ressource r = creer(CategorieRessource.TRACTEUR), autre = creer(CategorieRessource.TRACTEUR);
        Affectation a = reserver(r, 0, 4, StatutAffectation.RESERVEE);
        reserver(r, 4, 6, StatutAffectation.ANNULEE);
        reserver(r, 4, 6, StatutAffectation.TERMINEE);
        reserver(r, 6, 8, StatutAffectation.EN_COURS);
        assertTrue(affectations.existeChevauchement(r.getId(), h(2), h(5)));
        assertEquals(List.of(a.getId()), affectations.findChevauchements(r.getId(), h(2), h(5)).stream().map(Affectation::getId).toList());
        assertFalse(affectations.existeChevauchement(r.getId(), h(4), h(6)));
        assertTrue(affectations.existeChevauchement(r.getId(), h(7), h(9)));
        assertFalse(affectations.existeChevauchement(autre.getId(), h(2), h(5)));
        assertFalse(affectations.existeChevauchementHorsAffectation(r.getId(), h(0), h(4), a.getId()));
        assertEquals(4, affectations.findByTourneeId(tournee).size());
        assertEquals(4, affectations.findByRessourceId(r.getId()).size());
    }

    @Test void disponibiliteEtatIndisponibilitesEtReservations() {
        Ressource r = creer(CategorieRessource.BENNE);
        // Donnee imbriquee conforme au schema M1 ; verifie aussi le mapping Java Creneau.
        mongo.getCollection("ressources").updateOne(new Document("_id", r.getId()), new Document("$set",
                new Document("indisponibilites", List.of(new Document("debut", Date.from(h(1))).append("fin", Date.from(h(3)))))));
        reserver(r, 5, 7, StatutAffectation.RESERVEE);
        assertFalse(service.estDisponible(r.getId(), h(2), h(4)));
        assertTrue(service.estDisponible(r.getId(), h(3), h(5)));
        assertFalse(service.estDisponible(r.getId(), h(6), h(8)));
        modifierEtat(r.getId(), EtatRessource.HORS_SERVICE);
        assertFalse(service.estDisponible(r.getId(), h(8), h(9)));
        assertEquals(1, service.consulter(r.getId()).getIndisponibilites().size());
    }

    @Test void filtreCategorieEtDisponibilite() {
        Ressource libre = creer(CategorieRessource.TRACTEUR), occupee = creer(CategorieRessource.TRACTEUR);
        Ressource benne = creer(CategorieRessource.BENNE);
        Instant maintenant = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        reserver(occupee, maintenant.minusSeconds(600), maintenant.plusSeconds(600), StatutAffectation.RESERVEE);
        connecter(collecte);
        List<ObjectId> libres = service.lister(CategorieRessource.TRACTEUR, null, true).stream().map(Ressource::getId).toList();
        assertTrue(libres.contains(libre.getId()));
        assertFalse(libres.contains(occupee.getId()));
        assertFalse(libres.contains(benne.getId()));
        assertTrue(service.lister(CategorieRessource.TRACTEUR, null, false).stream().anyMatch(r -> r.getId().equals(occupee.getId())));
    }

    @Test void indisponibiliteActuelleEtValidation() {
        Ressource r = creer(CategorieRessource.MATERIEL);
        Instant maintenant = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        Ressource occupee = service.modifier(r.getId(), indisponibilite(
                maintenant.minusSeconds(600), maintenant.plusSeconds(600)));
        assertFalse(service.estDisponibleMaintenant(occupee));
        assertFalse(service.lister(CategorieRessource.MATERIEL, null, true).stream()
                .anyMatch(x -> x.getId().equals(r.getId())));
        assertTrue(service.lister(CategorieRessource.MATERIEL, null, false).stream()
                .anyMatch(x -> x.getId().equals(r.getId())));
        refuser(HttpStatus.BAD_REQUEST, () -> service.modifier(r.getId(), indisponibilite(h(3), h(2))));
        refuser(HttpStatus.BAD_REQUEST, () -> service.modifier(r.getId(), indisponibilite(h(2), h(2))));
        assertEquals(1, service.consulter(r.getId()).getIndisponibilites().size());
    }

    @Test void rechercheTournees() {
        assertTrue(tournees.findByChefEquipeId(chef.getId()).stream().anyMatch(t -> t.getId().equals(tournee)));
        assertTrue(tournees.findByVergerId(verger).stream().anyMatch(t -> t.getId().equals(tournee)));
        assertTrue(tournees.findByDate(h(1), h(2)).stream().anyMatch(t -> t.getId().equals(tournee)));
        assertFalse(tournees.findByDate(h(12), h(13)).stream().anyMatch(t -> t.getId().equals(tournee)));
    }

    @Test void donneesInvalidesEtAutorisations() {
        Ressource r = creer(CategorieRessource.MATERIEL);
        refuser(HttpStatus.BAD_REQUEST, () -> service.creer(requete(" ", CategorieRessource.TRACTEUR)));
        refuser(HttpStatus.BAD_REQUEST, () -> service.estDisponible(r.getId(), h(3), h(3)));
        refuser(HttpStatus.BAD_REQUEST, () -> service.modifier(r.getId(), indisponibilite(h(3), h(2))));
        refuser(HttpStatus.NOT_FOUND, () -> service.consulter(new ObjectId()));
        connecter(collecte);
        refuser(HttpStatus.FORBIDDEN, () -> modifierEtat(r.getId(), EtatRessource.HORS_SERVICE));
        connecter(chef);
        assertEquals(r.getId(), service.consulter(r.getId()).getId());
        refuser(HttpStatus.FORBIDDEN, () -> modifierEtat(r.getId(), EtatRessource.HORS_SERVICE));
        connecter(admin);
        assertEquals(EtatRessource.OPERATIONNELLE, modifierEtat(r.getId(), EtatRessource.OPERATIONNELLE).getEtat());
        connecter(agriculteur);
        refuser(HttpStatus.FORBIDDEN, () -> service.consulter(r.getId()));
        connecter(utilisateur(Role.RESPONSABLE_LOGISTIQUE, false));
        refuser(HttpStatus.FORBIDDEN, () -> service.consulter(r.getId()));
        SecurityContextHolder.clearContext();
        refuser(HttpStatus.UNAUTHORIZED, () -> service.consulter(r.getId()));
    }
}
