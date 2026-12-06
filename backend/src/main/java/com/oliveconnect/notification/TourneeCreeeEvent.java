package com.oliveconnect.notification;

import org.bson.types.ObjectId;

import java.time.Instant;
import java.util.List;

/**
 * Publie a la creation d'une tournee : les vergers visites determinent les
 * agriculteurs a prevenir (une collecte est organisee sur LEUR verger).
 */
public record TourneeCreeeEvent(ObjectId tourneeId,
                                List<ObjectId> vergersIds,
                                Instant dateDebut,
                                Instant dateFin) {
}
