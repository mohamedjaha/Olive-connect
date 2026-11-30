package com.oliveconnect.service;

import com.oliveconnect.model.Creneau;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.repository.AffectationRepository;
import com.oliveconnect.repository.RessourceRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Service
public class RessourceService {
    private final RessourceRepository ressources;
    private final AffectationRepository affectations;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;
    private final MongoTemplate mongo;

    public RessourceService(RessourceRepository ressources, AffectationRepository affectations,
                            UtilisateurRepository utilisateurs, UtilisateurAuthentifie authentifie,
                            MongoTemplate mongo) {
        this.ressources = ressources;
        this.affectations = affectations;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
        this.mongo = mongo;
    }

    public Ressource creer(String nom, CategorieRessource categorie, EtatRessource etat) {
        return creer(nom, categorie, etat, List.of());
    }

    public Ressource creer(String nom, CategorieRessource categorie, EtatRessource etat,
                            List<Creneau> indisponibilites) {
        exigerGestion();
        verifierChamps(nom, categorie, etat);
        return ressources.insert(Ressource.builder().nom(nom.trim()).categorie(categorie)
                .etat(etat).indisponibilites(validerCreneaux(indisponibilites)).build());
    }

    public Ressource consulter(ObjectId id) {
        exigerLecture();
        return trouver(id);
    }

    public Ressource modifierEtat(ObjectId id, EtatRessource etat) {
        exigerGestion();
        if (etat == null) throw erreur(HttpStatus.BAD_REQUEST, "Etat obligatoire");
        return appliquer(id, new Update().set("etat", etat));
    }

    // Modification des informations de base sans effacer les indisponibilites.
    public Ressource modifier(ObjectId id, String nom, CategorieRessource categorie, EtatRessource etat) {
        exigerGestion();
        verifierChamps(nom, categorie, etat);
        return appliquer(id, new Update().set("nom", nom.trim()).set("categorie", categorie).set("etat", etat));
    }

    // Sans periode : liste par categorie (ou toutes). Avec disponible=true/false : periode obligatoire.
    public List<Ressource> lister(CategorieRessource categorie, Instant debut, Instant fin, Boolean disponible) {
        exigerLecture();
        if (debut != null || fin != null || disponible != null) verifierPeriode(debut, fin);
        List<Ressource> resultat = categorie == null ? ressources.findAll() : ressources.findByCategorie(categorie);
        if (disponible == null) return resultat;
        return resultat.stream().filter(r -> disponible.equals(disponibleSur(r, debut, fin, null))).toList();
    }

    public boolean estDisponible(ObjectId id, Instant debut, Instant fin) {
        return estDisponible(id, debut, fin, null);
    }

    // Pour la modification d'une affectation : ignorer uniquement cette affectation.
    // Le futur TourneeService doit verifier lui-meme que cette affectation est bien celle modifiee.
    public boolean estDisponible(ObjectId id, Instant debut, Instant fin, ObjectId affectationIgnoree) {
        exigerLecture();
        verifierPeriode(debut, fin);
        return disponibleSur(trouver(id), debut, fin, affectationIgnoree);
    }

    private boolean disponibleSur(Ressource r, Instant debut, Instant fin, ObjectId ignoree) {
        if (r.getEtat() != EtatRessource.OPERATIONNELLE) return false;
        if (r.getIndisponibilites() != null) {
            for (Creneau c : r.getIndisponibilites()) {
                // Donnees anciennes malformees : ne pas annoncer la ressource disponible.
                if (c == null || c.getDebut() == null || c.getFin() == null
                        || !c.getDebut().isBefore(c.getFin())) return false;
                if (c.getDebut().isBefore(fin) && debut.isBefore(c.getFin())) return false;
            }
        }
        return ignoree == null
                ? !affectations.existeChevauchement(r.getId(), debut, fin)
                : !affectations.existeChevauchementHorsAffectation(r.getId(), debut, fin, ignoree);
    }

    private Ressource trouver(ObjectId id) {
        if (id == null) throw erreur(HttpStatus.BAD_REQUEST, "Identifiant obligatoire");
        return ressources.findById(id).orElseThrow(() -> erreur(HttpStatus.NOT_FOUND, "Ressource introuvable"));
    }

    private Ressource appliquer(ObjectId id, Update update) {
        if (id == null) throw erreur(HttpStatus.BAD_REQUEST, "Identifiant obligatoire");
        Ressource r = mongo.findAndModify(Query.query(Criteria.where("_id").is(id)), update,
                FindAndModifyOptions.options().returnNew(true), Ressource.class);
        if (r == null) throw erreur(HttpStatus.NOT_FOUND, "Ressource introuvable");
        return r;
    }

    private void verifierChamps(String nom, CategorieRessource categorie, EtatRessource etat) {
        if (nom == null || nom.isBlank() || categorie == null || etat == null)
            throw erreur(HttpStatus.BAD_REQUEST, "Nom, categorie et etat obligatoires");
    }

    private List<Creneau> validerCreneaux(List<Creneau> liste) {
        if (liste == null) return new ArrayList<>();
        for (Creneau c : liste) {
            if (c == null) throw erreur(HttpStatus.BAD_REQUEST, "Creneau invalide");
            verifierPeriode(c.getDebut(), c.getFin());
        }
        return new ArrayList<>(liste);
    }

    private void verifierPeriode(Instant debut, Instant fin) {
        // MongoDB stocke les dates a la milliseconde.
        if (debut == null || fin == null || !debut.isBefore(fin)
                || !debut.equals(debut.truncatedTo(ChronoUnit.MILLIS))
                || !fin.equals(fin.truncatedTo(ChronoUnit.MILLIS)))
            throw erreur(HttpStatus.BAD_REQUEST, "Debut et fin valides, debut < fin, precision milliseconde maximale");
    }

    private void exigerGestion() {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("RESPONSABLE_LOGISTIQUE"))
            throw erreur(HttpStatus.FORBIDDEN, "Gestion reservee au responsable logistique");
    }

    private void exigerLecture() {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("RESPONSABLE_LOGISTIQUE") && !authentifie.aLeRole("RESPONSABLE_COLLECTE")
                && !authentifie.aLeRole("ADMIN"))
            throw erreur(HttpStatus.FORBIDDEN, "Acces aux ressources interdit");
    }

    private ResponseStatusException erreur(HttpStatus statut, String message) {
        return new ResponseStatusException(statut, message);
    }
}
