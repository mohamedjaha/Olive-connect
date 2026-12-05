package com.oliveconnect.service;

import com.oliveconnect.dto.ReceptionConfirmationRequest;
import com.oliveconnect.dto.ReceptionRequest;
import com.oliveconnect.dto.ReceptionUpdateRequest;
import com.oliveconnect.model.Pressoir;
import com.oliveconnect.model.Reception;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutReception;
import com.oliveconnect.notification.ReceptionConfirmeeEvent;
import com.oliveconnect.repository.PressoirRepository;
import com.oliveconnect.repository.ReceptionRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.types.ObjectId;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

/**
 * Receptions des pressoirs (M7 Jahha #1-2).
 * <p>
 * Cycle : une reception est d'abord EN_ATTENTE avec un poids prevu qui
 * resserve la capacite calculee par {@link PressoirService}, puis elle est
 * CONFIRMEE avec le poids reel, la qualite et la date. La capacite disponible
 * augmente alors automatiquement (la somme des en-attente diminue).
 * Le verrou optimiste findAndModify garantit qu'une confirmation concurrente
 * ou une double confirmation est rejetee (409).
 */
@Service
public class ReceptionService {

    private final ReceptionRepository receptions;
    private final PressoirRepository pressoirs;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;
    private final PressoirService pressoirService;
    private final MongoTemplate mongo;
    private final ApplicationEventPublisher evenements;

    public ReceptionService(ReceptionRepository receptions,
                            PressoirRepository pressoirs,
                            UtilisateurRepository utilisateurs,
                            UtilisateurAuthentifie authentifie,
                            PressoirService pressoirService,
                            MongoTemplate mongo,
                            ApplicationEventPublisher evenements) {
        this.receptions = receptions;
        this.pressoirs = pressoirs;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
        this.pressoirService = pressoirService;
        this.mongo = mongo;
        this.evenements = evenements;
    }

    /** Declare une reception EN_ATTENTE et resserve la capacite du pressoir. */
    public Reception creer(ReceptionRequest request) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        exigerEcriture();
        if (request == null) {
            throw erreur(HttpStatus.BAD_REQUEST, "Corps de requete obligatoire");
        }
        Pressoir pressoir = pressoir(objectId(request.getPressoirId()));
        verifierResponsable(pressoir, acteur);

        double poids = poidsPositif(request.getPoidsPrevuKg(), "poidsPrevuKg");
        if (request.getTourneeId() == null
                && (request.getOrigine() == null || request.getOrigine().isBlank())) {
            throw erreur(HttpStatus.BAD_REQUEST, "Tournee ou origine obligatoire");
        }
        if (poids > pressoirService.capaciteDisponibleKg(pressoir.getId())) {
            throw erreur(HttpStatus.CONFLICT, "Capacite disponible insuffisante");
        }

        // C5 : verrou optimiste sur le pressoir pour serialiser les reservations
        // concurrentes de capacite (standalone Mongo : pas de @Transactional).
        Query verrou = new Query(Criteria.where("_id").is(pressoir.getId()));
        if (pressoir.getVersion() != null) {
            verrou.addCriteria(Criteria.where("version").is(pressoir.getVersion()));
        }
        Pressoir apresVerrou = mongo.findAndModify(verrou, new Update().inc("version", 1),
                FindAndModifyOptions.options().returnNew(true), Pressoir.class);
        if (apresVerrou == null) {
            throw erreur(HttpStatus.CONFLICT, "Pressoir modifie simultanement");
        }

        Reception inseree = receptions.insert(Reception.builder()
                .statut(StatutReception.EN_ATTENTE)
                .pressoirId(pressoir.getId())
                .poidsPrevuKg(poids)
                .tourneeId(request.getTourneeId() == null ? null : objectId(request.getTourneeId()))
                .origine(request.getOrigine() == null || request.getOrigine().isBlank()
                        ? null : request.getOrigine().trim())
                .build());

        // C5 : verifie finale APRES insertion — si la somme en attente depasse
        // la capacite (concurrence glissee entre controle et ecriture), la
        // reception est annulee et la capacite jamais depassee.
        if (pressoirService.capaciteDisponibleKg(pressoir.getId()) < 0) {
            receptions.delete(inseree);
            throw erreur(HttpStatus.CONFLICT, "Capacite depassee : reservation annulee");
        }
        return inseree;
    }

    /** Confirme une reception : poids reel, qualite et notification du responsable. */
    public Reception confirmer(ObjectId receptionId, ReceptionConfirmationRequest request) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        exigerEcriture();
        if (request == null || request.getPoidsKg() == null || request.getQualite() == null) {
            throw erreur(HttpStatus.BAD_REQUEST, "Poids et qualite obligatoires");
        }
        Reception reception = charger(receptionId);
        Pressoir pressoir = pressoir(reception.getPressoirId());
        verifierResponsable(pressoir, acteur);
        if (reception.getStatut() != StatutReception.EN_ATTENTE) {
            throw erreur(HttpStatus.CONFLICT, "Reception deja confirmee ou annulee");
        }

        double poids = poidsPositif(request.getPoidsKg(), "poidsKg");
        Instant date = request.getDateReception() == null || request.getDateReception().isBlank()
                ? Instant.now() : instant(request.getDateReception());
        ObjectId responsable = request.getResponsableId() == null
                ? acteur : objectId(request.getResponsableId());

        Query query = new Query(Criteria.where("_id").is(receptionId)
                .and("statut").is(StatutReception.EN_ATTENTE));
        Update update = new Update()
                .set("statut", StatutReception.CONFIRMEE)
                .set("poidsKg", poids)
                .set("qualite", request.getQualite())
                .set("dateReception", date)
                .set("responsableId", responsable)
                .unset("poidsPrevuKg");

        Reception confirmee = mongo.findAndModify(query, update,
                FindAndModifyOptions.options().returnNew(true), Reception.class);
        if (confirmee == null) {
            throw erreur(HttpStatus.CONFLICT, "Reception modifiee simultanement");
        }
        evenements.publishEvent(new ReceptionConfirmeeEvent(confirmee.getId(), responsable));
        return confirmee;
    }

    /** Modifie le poids prevu d'une reception encore en attente. */
    public Reception modifier(ObjectId receptionId, ReceptionUpdateRequest request) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        exigerEcriture();
        if (request == null) {
            throw erreur(HttpStatus.BAD_REQUEST, "Corps de requete obligatoire");
        }
        Reception reception = charger(receptionId);
        Pressoir pressoir = pressoir(reception.getPressoirId());
        verifierResponsable(pressoir, acteur);
        if (reception.getStatut() != StatutReception.EN_ATTENTE) {
            throw erreur(HttpStatus.CONFLICT, "Reception confirmee : modification interdite");
        }

        Update update = new Update();
        double nouveauPoids = reception.getPoidsPrevuKg();
        if (request.getPoidsPrevuKg() != null) {
            nouveauPoids = poidsPositif(request.getPoidsPrevuKg(), "poidsPrevuKg");
            double disponibleAvecAncien = pressoirService.capaciteDisponibleKg(pressoir.getId())
                    + reception.getPoidsPrevuKg();
            if (nouveauPoids > disponibleAvecAncien) {
                throw erreur(HttpStatus.CONFLICT, "Capacite disponible insuffisante");
            }
            update.set("poidsPrevuKg", nouveauPoids);
        }
        if (request.getOrigine() != null) {
            update.set("origine", request.getOrigine().trim());
        }
        if (request.getTourneeId() != null) {
            update.set("tourneeId", objectId(request.getTourneeId()));
        }

        Query query = new Query(Criteria.where("_id").is(receptionId)
                .and("statut").is(StatutReception.EN_ATTENTE));
        Reception modifiee = mongo.findAndModify(query, update,
                FindAndModifyOptions.options().returnNew(true), Reception.class);
        if (modifiee == null) {
            throw erreur(HttpStatus.CONFLICT, "Reception modifiee simultanement");
        }

        // C5 : verifie finale apres modification — si la somme en attente
        // depasse la capacite (concurrence), on remet l'ancien poids.
        if (pressoirService.capaciteDisponibleKg(pressoir.getId()) < 0) {
            mongo.updateFirst(
                    new Query(Criteria.where("_id").is(receptionId).and("statut").is(StatutReception.EN_ATTENTE)),
                    new Update().set("poidsPrevuKg", reception.getPoidsPrevuKg()),
                    Reception.class);
            throw erreur(HttpStatus.CONFLICT, "Capacite depassee : modification annulee");
        }
        return modifiee;
    }

    public List<Reception> lister(ObjectId pressoirId, StatutReception statut) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        exigerLecture();
        Query query = new Query();
        // IDOR (audit C3) : un responsable pressoir ne peut JAMAIS sortir du
        // perimetre de ses pressoirs, meme en passant un pressoirId explicite
        // qui pointe vers le pressoir d'un autre responsable.
        boolean responsablePressoir =
                authentifie.aLeRole("RESPONSABLE_PRESSOIR") && !authentifie.aLeRole("ADMIN");
        if (responsablePressoir) {
            List<ObjectId> miens = pressoirs.findByResponsablesIdsContaining(acteur).stream()
                    .map(Pressoir::getId).toList();
            if (pressoirId != null) {
                if (!miens.contains(pressoirId)) {
                    throw erreur(HttpStatus.FORBIDDEN, "Reception d'un autre pressoir");
                }
                query.addCriteria(Criteria.where("pressoirId").is(pressoirId));
            } else {
                query.addCriteria(Criteria.where("pressoirId").in(miens));
            }
        } else if (pressoirId != null) {
            query.addCriteria(Criteria.where("pressoirId").is(pressoirId));
        }
        if (statut != null) {
            query.addCriteria(Criteria.where("statut").is(statut));
        }
        return mongo.find(query, Reception.class);
    }

    public Reception consulter(ObjectId receptionId) {
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        exigerLecture();
        Reception reception = charger(receptionId);
        if (authentifie.aLeRole("RESPONSABLE_PRESSOIR") && !authentifie.aLeRole("ADMIN")) {
            Pressoir pressoir = pressoir(reception.getPressoirId());
            if (!pressoir.getResponsablesIds().contains(acteur)) {
                throw erreur(HttpStatus.FORBIDDEN, "Reception d'un autre pressoir");
            }
        }
        return reception;
    }

    // ---------- helpers ----------

    private Reception charger(ObjectId id) {
        if (id == null) {
            throw erreur(HttpStatus.BAD_REQUEST, "Identifiant obligatoire");
        }
        return receptions.findById(id)
                .orElseThrow(() -> erreur(HttpStatus.NOT_FOUND, "Reception introuvable"));
    }

    private Pressoir pressoir(ObjectId id) {
        if (id == null) {
            throw erreur(HttpStatus.BAD_REQUEST, "Pressoir obligatoire");
        }
        return pressoirs.findById(id)
                .orElseThrow(() -> erreur(HttpStatus.NOT_FOUND, "Pressoir introuvable"));
    }

    private double poidsPositif(Double poids, String champ) {
        if (poids == null || !Double.isFinite(poids) || poids <= 0) {
            throw erreur(HttpStatus.BAD_REQUEST, champ + " doit etre strictement positif");
        }
        return poids;
    }

    private Instant instant(String valeur) {
        try {
            return Instant.parse(valeur);
        } catch (RuntimeException exception) {
            throw erreur(HttpStatus.BAD_REQUEST, "Date invalide (format ISO-8601 UTC attendu)");
        }
    }

    private void verifierResponsable(Pressoir pressoir, ObjectId acteur) {
        if (authentifie.aLeRole("ADMIN")) {
            return;
        }
        if (!pressoir.getResponsablesIds().contains(acteur)) {
            throw erreur(HttpStatus.FORBIDDEN, "Vous n'etes pas responsable de ce pressoir");
        }
    }

    private void exigerEcriture() {
        if (!authentifie.aLeRole("ADMIN") && !authentifie.aLeRole("RESPONSABLE_PRESSOIR")) {
            throw erreur(HttpStatus.FORBIDDEN, "Role responsable pressoir ou admin requis");
        }
    }

    private void exigerLecture() {
        if (!authentifie.aLeRole("ADMIN") && !authentifie.aLeRole("RESPONSABLE_COLLECTE")
                && !authentifie.aLeRole("RESPONSABLE_PRESSOIR")) {
            throw erreur(HttpStatus.FORBIDDEN, "Acces aux receptions interdit");
        }
    }

    private ObjectId objectId(String valeur) {
        if (valeur == null || !ObjectId.isValid(valeur)) {
            throw erreur(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return new ObjectId(valeur);
    }

    private ResponseStatusException erreur(HttpStatus code, String message) {
        return new ResponseStatusException(code, message);
    }
}
