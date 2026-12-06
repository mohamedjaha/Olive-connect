package com.oliveconnect.notification;

import com.oliveconnect.model.enums.TypeDemande;
import org.bson.types.ObjectId;

import java.time.LocalDate;

/**
 * Publie lors de la creation d'une demande de recolte (PLANIFIEE ou URGENTE).
 * Le responsable de collecte doit etre informe d'une nouvelle demande, avec
 * un signal renforce si elle est urgente (c'est lui qui la traite en premier).
 */
public record DemandeCreeeEvent(ObjectId demandeId,
                                ObjectId vergerId,
                                TypeDemande type,
                                LocalDate dateSouhaitee) {
}
