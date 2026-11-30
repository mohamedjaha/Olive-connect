package com.oliveconnect.notification;

import org.bson.types.ObjectId;

/**
 * Evenement a emettre lorsqu'une tournee est affectee a un chef d'equipe
 * (M5 Jahha #1). L'emission sera ajoutee au service des tournees (M6), ce
 * service n'existe pas encore dans le code ; l'evenement et son ecouteur
 * sont des a present en place.
 *
 * @param tourneeId     identifiant de la tournee (objet cible de la notification)
 * @param chefEquipeId  destinataire : le chef d'equipe affecte
 */
public record TourneeAffecteeEvent(ObjectId tourneeId, ObjectId chefEquipeId) {
}