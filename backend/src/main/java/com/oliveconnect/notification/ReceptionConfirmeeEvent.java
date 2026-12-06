package com.oliveconnect.notification;

import org.bson.types.ObjectId;

/**
 * Confirmation d'une reception au pressoir. Pour une reception rattachee
 * a une tournee, les proprietaires des vergers sont aussi informes.
 *
 * @param receptionId   identifiant de la reception (objet cible de la notification)
 * @param destinataireId responsable destinataire de la confirmation
 * @param tourneeId tournée liée à la réception, si connue
 * @param pressoirNom nom du pressoir qui confirme
 */
public record ReceptionConfirmeeEvent(ObjectId receptionId, ObjectId destinataireId,
                                      ObjectId tourneeId, String pressoirNom) {
}
