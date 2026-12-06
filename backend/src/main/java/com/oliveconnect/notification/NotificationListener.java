package com.oliveconnect.notification;

import com.oliveconnect.model.Notification;
import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.Verger;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.model.enums.TypeDemande;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.repository.VergerRepository;
import org.bson.types.ObjectId;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;

/**
 * Ecouteur des evenements metier (M5 Jahha #3).
 * <p>
 * Pour chaque evenement, cree et persiste une ou plusieurs notifications
 * dans la collection notifications avec les conventions du contrat
 * uml-to-mongodb.md : type enum en chaine, objetId = _id de l'objet metier
 * cible (demandes, alertes, tournees, receptions), lu = false a la creation,
 * dateCreation = Instant.now() en UTC.
 * <p>
 * Destinataires :
 * - DEMANDE_CREEE : tous les responsables de collecte actifs (le declarant
 *   est l'agriculteur ; message renforce si URGENTE) ;
 * - COLLECTE_PLANIFIEE : l'agriculteur proprietaire de la demande (F1.4) ;
 * - ALERTE_CREEE : tous les responsables de collecte actifs (F2.2) ;
 * - TOURNEE_AFFECTEE : le chef d'equipe (emission M6) ;
 * - RECEPTION_CONFIRMEE : le destinataire porte par l'evenement (emission M7).
 */
@Component
public class NotificationListener {

    private final NotificationRepository notificationRepository;
    private final UtilisateurRepository utilisateurRepository;
    private final VergerRepository vergerRepository;

    public NotificationListener(NotificationRepository notificationRepository,
                                UtilisateurRepository utilisateurRepository,
                                VergerRepository vergerRepository) {
        this.notificationRepository = notificationRepository;
        this.utilisateurRepository = utilisateurRepository;
        this.vergerRepository = vergerRepository;
    }

    /**
     * Nouvelle demande declaree par un agriculteur : tous les responsables de
     * collecte actifs sont informes, avec un message renforce si URGENTE.
     */
    @EventListener
    public void surDemandeCreee(DemandeCreeeEvent evenement) {
        String nomVerger = vergerRepository.findById(evenement.vergerId())
                .map(Verger::getNom).orElse(evenement.vergerId().toHexString());
        boolean urgente = evenement.type() == TypeDemande.URGENTE;
        String message = (urgente ? "Recolte URGENTE declaree" : "Nouvelle demande de recolte declaree")
                + " sur le verger " + nomVerger
                + " (souhaitee le " + evenement.dateSouhaitee() + ").";
        List<Utilisateur> responsables = utilisateurRepository.findByRole(Role.RESPONSABLE_COLLECTE)
                .stream()
                .filter(u -> Boolean.TRUE.equals(u.getActif()))
                .toList();
        for (Utilisateur responsable : responsables) {
            enregistrer(responsable.getId(), TypeNotification.DEMANDE_CREEE,
                    evenement.demandeId(), message);
        }
    }

    @EventListener
    public void surCollectePlanifiee(CollectePlanifieeEvent evenement) {
        enregistrer(evenement.agriculteurId(), TypeNotification.COLLECTE_PLANIFIEE,
                evenement.demandeId(),
                "Votre demande de recolte du " + evenement.dateSouhaitee() + " a ete planifiee.");
    }

    @EventListener
    public void surAlerteCreee(AlerteCreeeEvent evenement) {
        List<Utilisateur> responsables = utilisateurRepository.findByRole(Role.RESPONSABLE_COLLECTE)
                .stream()
                .filter(u -> Boolean.TRUE.equals(u.getActif()))
                .toList();
        for (Utilisateur responsable : responsables) {
            enregistrer(responsable.getId(), TypeNotification.ALERTE_CREEE, evenement.alerteId(),
                    "Nouvelle alerte " + evenement.type() + " sur le verger : " + evenement.description());
        }
    }

    @EventListener
    public void surTourneeAffectee(TourneeAffecteeEvent evenement) {
        enregistrer(evenement.chefEquipeId(), TypeNotification.TOURNEE_AFFECTEE,
                evenement.tourneeId(), "Une tournee vous a ete affectee.");
    }

    @EventListener
    public void surReceptionConfirmee(ReceptionConfirmeeEvent evenement) {
        enregistrer(evenement.destinataireId(), TypeNotification.RECEPTION_CONFIRMEE,
                evenement.receptionId(), "Une reception a ete confirmee.");
    }

    private void enregistrer(ObjectId destinataireId, TypeNotification type,
                             ObjectId objetId, String message) {
        notificationRepository.insert(Notification.builder()
                .type(type)
                .message(message)
                .dateCreation(Instant.now())
                .lu(false)
                .objetId(objetId)
                .destinataireId(destinataireId)
                .build());
    }
}