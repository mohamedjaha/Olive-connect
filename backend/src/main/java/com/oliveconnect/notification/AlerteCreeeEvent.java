package com.oliveconnect.notification;

import com.oliveconnect.model.enums.TypeAlerte;
import org.bson.types.ObjectId;

/**
 * Evenement emis lors du signalement d'une alerte terrain (M5 Jahha #1).
 * Les responsables de collecte sont destinataires : ils examinent et
 * traitent les alertes (F2.2).
 *
 * @param alerteId    identifiant de l'alerte (objet cible de la notification)
 * @param auteurId    agriculteur auteur du signalement
 * @param vergerId    verger concerne
 * @param type        type d'alerte (MATURITE ou PROBLEME)
 * @param description description du signalement
 */
public record AlerteCreeeEvent(ObjectId alerteId,
                               ObjectId auteurId,
                               ObjectId vergerId,
                               TypeAlerte type,
                               String description) {
}