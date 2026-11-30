package com.oliveconnect.notification;

import org.bson.types.ObjectId;

import java.time.LocalDate;

/**
 * Evenement emis lorsqu'une demande de recolte passe au statut PLANIFIEE
 * (M5 Jahha #1). L'agriculteur concerné doit etre informe (F1.4).
 *
 * @param demandeId       identifiant de la demande planifiee (objet cible de la notification)
 * @param agriculteurId   destinataire : l'agriculteur proprietaire de la demande
 * @param vergerId        verger concerne
 * @param dateSouhaitee   date de recolte souhaitee
 */
public record CollectePlanifieeEvent(ObjectId demandeId,
                                     ObjectId agriculteurId,
                                     ObjectId vergerId,
                                     LocalDate dateSouhaitee) {
}