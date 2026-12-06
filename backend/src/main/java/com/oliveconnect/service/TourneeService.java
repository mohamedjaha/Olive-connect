package com.oliveconnect.service;

import com.oliveconnect.dto.AvancementRequest;
import com.oliveconnect.dto.TourneeRequest;
import com.oliveconnect.dto.TourneeResponse;
import com.oliveconnect.model.Affectation;
import com.oliveconnect.model.Creneau;
import com.oliveconnect.model.EtapeCollecte;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.Reception;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.StatutAffectation;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.model.enums.StatutReception;
import com.oliveconnect.notification.AvancementMajEvent;
import com.oliveconnect.notification.TourneeAffecteeEvent;
import com.oliveconnect.notification.TourneeCreeeEvent;
import com.oliveconnect.repository.AffectationRepository;
import com.oliveconnect.repository.RessourceRepository;
import com.oliveconnect.repository.ReceptionRepository;
import com.oliveconnect.repository.DemandeRecolteRepository;
import com.oliveconnect.repository.TourneeRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Planification des tournees de collecte et affectation des ressources
 * (F3.2 / M6 Jahha #2-4).
 * <p>
 * Regles clefs :
 * - les creneaux sont inclus dans la tournee, debut &lt; fin ;
 * - chevauchement interdit : {@code debutA < finB && debutB < finA} sur une
 *   meme ressource, y compris ses indisponibilites imbriquees ;
 * - verrou optimiste : {@code findAndModify} avec la version courante pour
 *   l'affectation et l'avancement, sinon 409 (concurrent modify).
 */
@Service
public class TourneeService {

    private final TourneeRepository tournees;
    private final AffectationRepository affectations;
    private final RessourceRepository ressources;
    private final UtilisateurRepository utilisateurs;
    private final VergerRepository vergers;
    private final UtilisateurAuthentifie authentifie;
    private final MongoTemplate mongo;
    private final ApplicationEventPublisher evenements;
    private final ReceptionRepository receptions;
    private final DemandeRecolteRepository demandes;

    public TourneeService(TourneeRepository tournees,
                          AffectationRepository affectations,
                          RessourceRepository ressources,
                          UtilisateurRepository utilisateurs,
                          VergerRepository vergers,
                          UtilisateurAuthentifie authentifie,
                          MongoTemplate mongo,
                          ApplicationEventPublisher evenements,
                          ReceptionRepository receptions,
                          DemandeRecolteRepository demandes) {
        this.tournees = tournees;
        this.affectations = affectations;
        this.ressources = ressources;
        this.utilisateurs = utilisateurs;
        this.vergers = vergers;
        this.authentifie = authentifie;
        this.mongo = mongo;
        this.evenements = evenements;
        this.receptions = receptions;
        this.demandes = demandes;
    }

    /** Creation d'une tournee : etapes, reservations, evenement de notification. */
    public Tournee creer(TourneeRequest request) {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("RESPONSABLE_COLLECTE") && !authentifie.aLeRole("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Role responsable de collecte ou admin requis");
        }
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Corps de requete obligatoire");
        }

        Instant debut = RessourceService.instant(request.getDateDebut(), "dateDebut");
        Instant fin = RessourceService.instant(request.getDateFin(), "dateFin");
        if (!debut.isBefore(fin)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La date de debut doit etre anterieure a la date de fin");
        }

        Utilisateur chef = utilisateurs.findById(objectId(request.getChefEquipeId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Chef d'equipe introuvable"));
        if (chef.getRole() != Role.CHEF_EQUIPE || !Boolean.TRUE.equals(chef.getActif())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "L'utilisateur designe doit etre un chef d'equipe actif");
        }
        if (request.getVergers() == null || request.getVergers().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Au moins un verger est obligatoire");
        }

        List<EtapeCollecte> etapes = new ArrayList<>();
        Set<ObjectId> vergersAjoutes = new HashSet<>();
        int ordreParDefaut = 1;
        for (TourneeRequest.EtapeRequest etape : request.getVergers()) {
            ObjectId vergerId = objectId(etape.getVergerId());
            if (!vergersAjoutes.add(vergerId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Un verger ne peut figurer qu'une fois dans la tournee");
            }
            if (!vergers.existsById(vergerId)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Verger introuvable");
            }
            ObjectId demandeId = etape.getDemandeId() == null ? null : objectId(etape.getDemandeId());
            if (demandeId != null && demandes.findById(demandeId)
                    .filter(d -> vergerId.equals(d.getVergerId())).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette demande ne correspond pas au verger.");
            }
            etapes.add(EtapeCollecte.builder()
                    .vergerId(vergerId)
                    .ordre(etape.getOrdre() == null ? ordreParDefaut : etape.getOrdre())
                    .avancement(0.0)
                    .quantiteRecolteeKg(0.0)
                    .demandeId(demandeId)
                    .build());
            ordreParDefaut++;
        }

        List<TourneeRequest.RessourcePlanningRequest> plannings = request.getRessources() == null
                ? List.of() : request.getRessources();
        // 1. Pre-controle : refuser un chevauchement avant d'ecrire la tournee.
        for (TourneeRequest.RessourcePlanningRequest planning : plannings) {
            verifierCreneau(debut, fin, planning);
        }

        Tournee tournee = tournees.insert(Tournee.builder()
                .dateDebut(debut)
                .dateFin(fin)
                .statut(StatutTournee.PLANIFIEE)
                .chefEquipeId(chef.getId())
                .etapes(etapes)
                .build());

        // 2. Reservations avec verrou optimiste sur chaque ressource.
        List<Affectation> creees = new ArrayList<>();
        try {
            for (TourneeRequest.RessourcePlanningRequest planning : plannings) {
                creees.add(reserver(tournee.getId(), planning));
            }
        } catch (RuntimeException exception) {
            creees.forEach(affectations::delete);
            tournees.delete(tournee);
            throw exception;
        }

        // 3. M5 : notification du chef d'equipe affecte, et des proprietaires
        // des vergers visites (une collecte est organisee sur LEUR verger).
        evenements.publishEvent(new TourneeAffecteeEvent(tournee.getId(), chef.getId()));
        evenements.publishEvent(new TourneeCreeeEvent(tournee.getId(),
                tournee.getEtapes().stream().map(EtapeCollecte::getVergerId).toList(),
                tournee.getDateDebut(), tournee.getDateFin()));
        return tournee;
    }

    public List<Tournee> lister(StatutTournee statut, ObjectId chefEquipeId) {
        ObjectId moi = authentifie.identifiant(utilisateurs);
        List<Tournee> resultat = tournees.findAll();
        if (estChef()) {
            resultat = resultat.stream()
                    .filter(t -> moi.equals(t.getChefEquipeId()))
                    .toList();
        } else if (authentifie.aLeRole("AGRICULTEUR")) {
            // Un agriculteur ne voit que les tournees qui passent par SES
            // vergers (lecture seule : suivi de la recolte de ses vergers).
            Set<ObjectId> mesVergers = vergersDe(moi);
            resultat = resultat.stream()
                    .map(t -> limiterAuxVergers(t, mesVergers))
                    .filter(t -> !t.getEtapes().isEmpty())
                    .toList();
        } else if (!authentifie.aLeRole("RESPONSABLE_COLLECTE") && !authentifie.aLeRole("ADMIN")
                && !authentifie.aLeRole("RESPONSABLE_LOGISTIQUE")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acces aux tournees interdit");
        }
        if (statut != null) {
            resultat = resultat.stream().filter(t -> t.getStatut() == statut).toList();
        }
        if (chefEquipeId != null) {
            resultat = resultat.stream()
                    .filter(t -> chefEquipeId.equals(t.getChefEquipeId()))
                    .toList();
        }
        return resultat;
    }

    public Tournee consulter(ObjectId tourneeId) {
        ObjectId moi = authentifie.identifiant(utilisateurs);
        Tournee tournee = tournees.findById(tourneeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Tournee introuvable"));
        if (authentifie.aLeRole("AGRICULTEUR")) {
            Tournee visible = limiterAuxVergers(tournee, vergersDe(moi));
            if (visible.getEtapes().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tournee d'un autre verger");
            }
            return visible;
        }
        verifierAcces(tournee);
        return tournee;
    }

    private Set<ObjectId> vergersDe(ObjectId proprietaire) {
        return vergers.findByProprietaireId(proprietaire).stream()
                .map(Verger::getId).collect(Collectors.toSet());
    }

    private Tournee limiterAuxVergers(Tournee tournee, Set<ObjectId> ids) {
        List<EtapeCollecte> etapes = tournee.getEtapes() == null ? List.of() : tournee.getEtapes().stream()
                .filter(e -> ids.contains(e.getVergerId()))
                .toList();
        return tournee.toBuilder().etapes(etapes).build();
    }

    public List<TourneeResponse> reponses(List<Tournee> liste) {
        Set<ObjectId> idsVergers = new HashSet<>();
        Set<ObjectId> idsChefs = new HashSet<>();
        for (Tournee tournee : liste) {
            if (tournee.getChefEquipeId() != null) idsChefs.add(tournee.getChefEquipeId());
            if (tournee.getEtapes() != null) {
                tournee.getEtapes().stream().map(EtapeCollecte::getVergerId)
                        .filter(Objects::nonNull).forEach(idsVergers::add);
            }
        }
        Map<ObjectId, String> nomsVergers = new HashMap<>();
        Map<ObjectId, String> nomsChefs = new HashMap<>();
        vergers.findAllById(idsVergers).forEach(v -> nomsVergers.put(v.getId(), v.getNom()));
        utilisateurs.findAllById(idsChefs).forEach(u -> nomsChefs.put(u.getId(),
                java.util.stream.Stream.of(u.getPrenom(), u.getNom()).filter(Objects::nonNull)
                        .collect(Collectors.joining(" "))));
        List<ObjectId> idsTournees = liste.stream().filter(t -> t.getStatut() == StatutTournee.TERMINEE)
                .map(Tournee::getId).toList();
        Set<ObjectId> transferees = idsTournees.isEmpty() || !estChef() ? Set.of() :
                receptions.findByTourneeIdInAndStatutNot(idsTournees, StatutReception.ANNULEE)
                        .stream().map(Reception::getTourneeId).collect(Collectors.toSet());
        return liste.stream()
                .map(t -> TourneeResponse.of(t, nomsVergers, nomsChefs.get(t.getChefEquipeId()),
                        transferees.contains(t.getId())))
                .toList();
    }

    /**
     * Mise a jour atomique de l'avancement d'une etape. La condition sur
     * {@code version} rejette une requete concurrente avec 409.
     */
    public Tournee mettreAJourAvancement(ObjectId tourneeId, AvancementRequest request) {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("CHEF_EQUIPE")
                && !authentifie.aLeRole("RESPONSABLE_COLLECTE")
                && !authentifie.aLeRole("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Mise a jour d'avancement interdite");
        }
        if (request == null || request.getVergerId() == null || request.getAvancement() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Verger et avancement obligatoires");
        }
        double avancement = request.getAvancement();
        if (!Double.isFinite(avancement) || avancement < 0 || avancement > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "L'avancement doit etre compris entre 0 et 100");
        }

        Tournee tournee = tournees.findById(tourneeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Tournee introuvable"));
        verifierAcces(tournee);
        if (tournee.getStatut() == StatutTournee.ANNULEE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette tournee est annulee");
        }

        ObjectId vergerId = objectId(request.getVergerId());
        int index = -1;
        for (int i = 0; i < tournee.getEtapes().size(); i++) {
            if (vergerId.equals(tournee.getEtapes().get(i).getVergerId())) {
                index = i;
                break;
            }
        }
        if (index < 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Etape introuvable dans cette tournee");
        }

        EtapeCollecte avant = tournee.getEtapes().get(index);
        Update update = new Update()
                .set("etapes." + index + ".avancement", avancement)
                .inc("version", 1);
        if (request.getQuantiteRecolteeKg() != null) {
            update.set("etapes." + index + ".quantiteRecolteeKg", request.getQuantiteRecolteeKg());
        }
        boolean toutTermine = tournee.getEtapes().stream()
                .mapToDouble(e -> e == avant ? avancement
                        : (e.getAvancement() == null ? 0.0 : e.getAvancement()))
                .allMatch(a -> a >= 100.0);
        if (toutTermine) {
            update.set("statut", StatutTournee.TERMINEE);
        } else if (tournee.getStatut() == StatutTournee.TERMINEE
                || (tournee.getStatut() == StatutTournee.PLANIFIEE && avancement > 0)) {
            update.set("statut", StatutTournee.EN_COURS);
        }

        Long versionAttendue = request.getVersion() != null
                ? request.getVersion() : tournee.getVersion();
        Query query = new Query(Criteria.where("_id").is(tourneeId));
        if (versionAttendue != null) {
            query.addCriteria(Criteria.where("version").is(versionAttendue));
        }
        Tournee miseAJour = mongo.findAndModify(query, update,
                FindAndModifyOptions.options().returnNew(true), Tournee.class);
        if (miseAJour == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Tournee modifiee simultanement");
        }

        // M5 : le proprietaire du verger suit sa recolte au fil de l'eau
        // (a chaque mise a jour, termine incluse).
        EtapeCollecte apres = miseAJour.getEtapes().get(index);
        if (!Objects.equals(avant.getAvancement(), apres.getAvancement())
                || !Objects.equals(avant.getQuantiteRecolteeKg(), apres.getQuantiteRecolteeKg())) {
            evenements.publishEvent(new AvancementMajEvent(tourneeId, vergerId, avancement,
                    apres.getQuantiteRecolteeKg()));
        }
        return miseAJour;
    }

    // ---------- Reservations et chevauchement ----------

    private void verifierCreneau(Instant debutTournee, Instant finTournee,
                                 TourneeRequest.RessourcePlanningRequest planning) {
        Ressource ressource = ressources.findById(objectId(planning.getRessourceId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Ressource introuvable"));
        Instant debut = RessourceService.instant(planning.getDebut(), "debut");
        Instant fin = RessourceService.instant(planning.getFin(), "fin");
        verifierChevauchement(ressource, debut, fin, debutTournee, finTournee);
    }

    private Affectation reserver(ObjectId tourneeId,
                                 TourneeRequest.RessourcePlanningRequest planning) {
        ObjectId ressourceId = objectId(planning.getRessourceId());
        Ressource ressource = ressources.findById(ressourceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Ressource introuvable"));
        Instant debut = RessourceService.instant(planning.getDebut(), "debut");
        Instant fin = RessourceService.instant(planning.getFin(), "fin");

        // findAndModify sur la version : serialize les reservations concurrentes.
        Query verrou = new Query(Criteria.where("_id").is(ressourceId));
        if (ressource.getVersion() != null) {
            verrou.addCriteria(Criteria.where("version").is(ressource.getVersion()));
        }
        Ressource apresVerrou = mongo.findAndModify(verrou,
                new Update().inc("version", 1),
                FindAndModifyOptions.options().returnNew(true), Ressource.class);
        if (apresVerrou == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ressource modifiee simultanement");
        }

        // Re-controle apres acquisition du verrou.
        verifierChevauchement(apresVerrou, debut, fin, null, null);

        Affectation inseree = affectations.insert(Affectation.builder()
                .debut(debut)
                .fin(fin)
                .statut(StatutAffectation.RESERVEE)
                .tourneeId(tourneeId)
                .ressourceId(ressourceId)
                .build());

        // C5 : verifie finale APRES insertion — si une affectation concurrente
        // s'est glissee entre le controle et l'ecriture, elle apparait ici et la
        // reservation est annulee (jamais deux reservations qui se chevauchent).
        if (affectations.existeChevauchementHorsAffectation(ressourceId, debut, fin, inseree.getId())) {
            affectations.delete(inseree);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Creneau deja reserve pour cette ressource");
        }
        return inseree;
    }

    private void verifierChevauchement(Ressource ressource, Instant debut, Instant fin,
                                       Instant debutTournee, Instant finTournee) {
        if (ressource.getEtat() != EtatRessource.OPERATIONNELLE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ressource indisponible (etat " + ressource.getEtat() + ")");
        }
        if (!debut.isBefore(fin)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Le debut du creneau doit etre anterieur a sa fin");
        }
        if (debutTournee != null && (debut.isBefore(debutTournee) || fin.isAfter(finTournee))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Le creneau doit etre inclus dans la tournee");
        }
        if (ressource.getIndisponibilites() != null
                && ressource.getIndisponibilites().stream()
                        .anyMatch(c -> chevauche(c, debut, fin))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Creneau chevauchant une indisponibilite de la ressource");
        }
        boolean conflit = affectations.existeChevauchement(ressource.getId(), debut, fin);
        if (conflit) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Creneau deja reserve pour cette ressource");
        }
    }

    /** debutA < finB && debutB < finA : deux creneaux contigus ne chevauchent pas. */
    private boolean chevauche(Creneau c, Instant debut, Instant fin) {
        return c.getDebut() != null && c.getFin() != null
                && c.getDebut().isBefore(fin) && debut.isBefore(c.getFin());
    }

    private void verifierAcces(Tournee tournee) {
        if (estChef() && !authentifie.identifiant(utilisateurs).equals(tournee.getChefEquipeId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Cette tournee n'est pas affectee a ce chef d'equipe");
        }
    }

    private boolean estChef() {
        return authentifie.aLeRole("CHEF_EQUIPE");
    }

    private ObjectId objectId(String valeur) {
        if (valeur == null || !ObjectId.isValid(valeur)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return new ObjectId(valeur);
    }
}
