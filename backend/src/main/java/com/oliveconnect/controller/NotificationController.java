package com.oliveconnect.controller;

import com.oliveconnect.model.Notification;
import com.oliveconnect.model.enums.TypeNotification;
import com.oliveconnect.repository.NotificationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notifications;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;

    public NotificationController(NotificationRepository notifications,
                                  UtilisateurRepository utilisateurs,
                                  UtilisateurAuthentifie authentifie) {
        this.notifications = notifications;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
    }

    @GetMapping("/non-lues")
    public List<NotificationResponse> nonLues() {
        ObjectId destinataire = authentifie.identifiant(utilisateurs);
        return notifications.findByDestinataireIdAndLuFalse(destinataire)
                .stream().map(NotificationResponse::from).toList();
    }

    @GetMapping
    public List<NotificationResponse> historique() {
        ObjectId destinataire = authentifie.identifiant(utilisateurs);
        return notifications.findByDestinataireId(destinataire)
                .stream().map(NotificationResponse::from).toList();
    }

    @PutMapping("/{id}/lue")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marquerCommeLue(@PathVariable("id") String id) {
        ObjectId destinataire = authentifie.identifiant(utilisateurs);
        if (!ObjectId.isValid(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        ObjectId notificationId = new ObjectId(id);
        long modifiees = notifications.markAsRead(notificationId, destinataire);
        // Operation idempotente ; ne pas reveler l'existence des notifications d'autrui.
        if (modifiees == 0 && !notifications.existsByIdAndDestinataireId(notificationId, destinataire)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification introuvable");
        }
    }

    // DTO : les ObjectId BSON sont exposes sous forme de chaines JSON.
    public record NotificationResponse(String id, TypeNotification type, String message,
                                       Instant dateCreation, Boolean lu, String objetId,
                                       String destinataireId) {
        static NotificationResponse from(Notification n) {
            return new NotificationResponse(n.getId().toHexString(), n.getType(), n.getMessage(),
                    n.getDateCreation(), n.getLu(), n.getObjetId().toHexString(),
                    n.getDestinataireId().toHexString());
        }
    }
}
