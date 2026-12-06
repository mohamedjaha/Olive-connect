package com.oliveconnect.service;

import com.oliveconnect.model.Pressoir;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.repository.PressoirRepository;
import com.oliveconnect.repository.ReceptionRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.HashSet;
import java.util.List;

@Service
public class PressoirService {
    private final PressoirRepository pressoirs;
    private final ReceptionRepository receptions;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;
    private final MongoTemplate mongo;

    public PressoirService(PressoirRepository pressoirs, ReceptionRepository receptions,
                           UtilisateurRepository utilisateurs, UtilisateurAuthentifie authentifie,
                           MongoTemplate mongo) {
        this.pressoirs = pressoirs;
        this.receptions = receptions;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
        this.mongo = mongo;
    }

    public List<Pressoir> lister() {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        if (role("ADMIN") || role("RESPONSABLE_COLLECTE")) return pressoirs.findAll();
        if (role("RESPONSABLE_PRESSOIR")) return pressoirs.findByResponsablesIdsContaining(acteur);
        throw erreur(HttpStatus.FORBIDDEN, "Acces aux pressoirs interdit");
    }

    public Pressoir consulter(ObjectId id) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        if (role("ADMIN") || role("RESPONSABLE_COLLECTE")) return trouver(id);
        if (!role("RESPONSABLE_PRESSOIR")) throw erreur(HttpStatus.FORBIDDEN, "Acces interdit");
        Pressoir p = trouver(id);
        if (!p.getResponsablesIds().contains(acteur)) throw erreur(HttpStatus.NOT_FOUND, "Pressoir introuvable");
        return p;
    }

    public Pressoir creer(String nom, GeoJsonPoint localisation, Double capacite, List<ObjectId> responsables) {
        exigerAdmin();
        verifier(nom, localisation, capacite, responsables);
        return pressoirs.insert(Pressoir.builder().nom(nom.trim()).localisation(localisation)
                .capaciteTotaleKg(capacite).responsablesIds(responsables).build());
    }

    public Pressoir modifier(ObjectId id, String nom, GeoJsonPoint localisation, Double capacite,
                              List<ObjectId> responsables) {
        exigerAdmin();
        trouver(id);
        verifier(nom, localisation, capacite, responsables);
        verifierReservation(id, capacite);
        // Modification ciblee : preserve les champs MongoDB facultatifs non mappes.
        return appliquer(Query.query(Criteria.where("_id").is(id)), new Update().set("nom", nom.trim())
                .set("localisation", localisation).set("capaciteTotaleKg", capacite)
                .set("responsablesIds", responsables));
    }

    public Pressoir modifierCapacite(ObjectId id, Double capacite) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        if (!role("ADMIN") && !role("RESPONSABLE_PRESSOIR")) throw erreur(HttpStatus.FORBIDDEN, "Modification interdite");
        consulter(id);
        verifierCapacite(capacite);
        verifierReservation(id, capacite);
        Criteria critere = Criteria.where("_id").is(id);
        if (!role("ADMIN")) critere.and("responsablesIds").is(acteur);
        return appliquer(Query.query(critere), new Update().set("capaciteTotaleKg", capacite));
    }

    public void supprimer(ObjectId id) {
        exigerAdmin();
        trouver(id);
        if (receptions.existsByPressoirId(id) || mongo.exists(Query.query(Criteria.where("pressoirId").is(id)), "mesures_externes"))
            throw erreur(HttpStatus.CONFLICT, "Pressoir reference : suppression interdite");
        pressoirs.deleteById(id);
    }

    // Calcul derive, jamais stocke. Le responsable de collecte peut consulter la capacite pour planifier.
    public double capaciteDisponibleKg(ObjectId id) {
        return capaciteDisponibleKg(consulter(id));
    }

    double capaciteDisponibleKg(Pressoir p) {
        return p.getCapaciteTotaleKg() - sommeEnAttente(p.getId());
    }

    private double sommeEnAttente(ObjectId id) {
        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(Criteria.where("pressoirId").is(id).and("statut").is("EN_ATTENTE")),
                Aggregation.group().sum("poidsPrevuKg").as("total"));
        Document resultat = mongo.aggregate(aggregation, "receptions", Document.class).getUniqueMappedResult();
        return resultat == null ? 0.0 : ((Number) resultat.get("total")).doubleValue();
    }

    private void verifierReservation(ObjectId id, double capacite) {
        if (capacite < sommeEnAttente(id)) throw erreur(HttpStatus.CONFLICT, "Capacite inferieure aux receptions en attente");
    }

    private void verifier(String nom, GeoJsonPoint point, Double capacite, List<ObjectId> ids) {
        if (nom == null || nom.isBlank() || point == null || !Double.isFinite(point.getX()) || !Double.isFinite(point.getY())
                || Math.abs(point.getX()) > 180 || Math.abs(point.getY()) > 90)
            throw erreur(HttpStatus.BAD_REQUEST, "Nom et localisation valides obligatoires");
        verifierCapacite(capacite);
        if (ids == null || ids.stream().anyMatch(java.util.Objects::isNull) || new HashSet<>(ids).size() != ids.size())
            throw erreur(HttpStatus.BAD_REQUEST, "Liste de responsables sans doublons obligatoire");
        for (ObjectId id : ids) {
            var u = utilisateurs.findById(id).orElseThrow(() -> erreur(HttpStatus.BAD_REQUEST, "Responsable introuvable"));
            if (u.getRole() != Role.RESPONSABLE_PRESSOIR || !Boolean.TRUE.equals(u.getActif()))
                throw erreur(HttpStatus.BAD_REQUEST, "Responsable du pressoir actif requis");
        }
    }

    private void verifierCapacite(Double capacite) {
        if (capacite == null || !Double.isFinite(capacite) || capacite < 0)
            throw erreur(HttpStatus.BAD_REQUEST, "Capacite totale finie et positive ou nulle obligatoire");
    }

    private Pressoir trouver(ObjectId id) {
        if (id == null) throw erreur(HttpStatus.BAD_REQUEST, "Identifiant obligatoire");
        return pressoirs.findById(id).orElseThrow(() -> erreur(HttpStatus.NOT_FOUND, "Pressoir introuvable"));
    }

    private Pressoir appliquer(Query query, Update update) {
        Pressoir p = mongo.findAndModify(query, update, FindAndModifyOptions.options().returnNew(true), Pressoir.class);
        if (p == null) throw erreur(HttpStatus.NOT_FOUND, "Pressoir introuvable");
        return p;
    }

    private boolean role(String nom) { return authentifie.aLeRole(nom); }
    private void exigerAdmin() {
        authentifie.identifiant(utilisateurs);
        if (!role("ADMIN")) throw erreur(HttpStatus.FORBIDDEN, "Gestion reservee a l'administrateur");
    }
    private ResponseStatusException erreur(HttpStatus code, String message) {
        return new ResponseStatusException(code, message);
    }
}
