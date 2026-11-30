package com.oliveconnect.notification;

import org.bson.types.ObjectId;

/**
 * Evenement a emettre lorsqu'une reception est confirmee au pressoir
 * (M5 Jahha #1). L'emission sera ajoutee au service des receptions (M7),
 * ce service n'existe pas encore dans le code ; l'evenement et son
 * ecouteur sont des a present en place.
 *
 * @param receptionId   identifiant de la reception (objet cible de la notification)
 * @param destinataireId destinataire (agriculteur ou responsable selon le flux)
 */
public record ReceptionConfirmeeEvent(ObjectId receptionId, ObjectId destinataireId) {
}