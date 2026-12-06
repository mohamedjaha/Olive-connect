package com.oliveconnect.notification;

import org.bson.types.ObjectId;

/**
 * Publie a chaque mise a jour de l'avancement d'une etape par le chef
 * d'equipe : le proprietaire du verger suit sa recolte au fil de l'eau
 * (quantiteRecolteeKg peut etre null si le chef ne la saisit pas).
 */
public record AvancementMajEvent(ObjectId tourneeId,
                                 ObjectId vergerId,
                                 double avancement,
                                 Double quantiteRecolteeKg) {
}
