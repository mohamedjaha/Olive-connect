package com.oliveconnect.controller;

import com.oliveconnect.model.Utilisateur;
import com.oliveconnect.model.enums.Role;
import com.oliveconnect.repository.UtilisateurRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

/**
 * Referentiel legers pour les formulaires (audit contrats : la route
 * /api/chefs-equipe utilisee par le formulaire des tournees n'existait pas
 * cote backend, le menu chef d'equipe restait vide en production).
 *
 * Aucune donnee sensible : identifiant, nom et prenom des chefs d'equipe
 * actifs, pour remplir un menu deroulant.
 */
@RestController
@RequestMapping("/api/referentiel")
@SecurityRequirement(name = "bearerAuth")
public class ReferentielController {

    private final UtilisateurRepository utilisateurs;

    public ReferentielController(UtilisateurRepository utilisateurs) {
        this.utilisateurs = utilisateurs;
    }

    @GetMapping("/chefs-equipe")
    @PreAuthorize("hasAnyRole('RESPONSABLE_COLLECTE', 'ADMIN')")
    @Operation(summary = "Referentiel des chefs d'equipe actifs",
            description = "Liste legere (id, nom, prenom) pour le formulaire "
                    + "de creation de tournees. Reserve au responsable de "
                    + "collecte et a l'administrateur.")
    public List<ChefEquipeReferentiel> chefsEquipe() {
        return utilisateurs.findByRole(Role.CHEF_EQUIPE).stream()
                .filter(u -> Boolean.TRUE.equals(u.getActif()))
                .sorted(Comparator.comparing(Utilisateur::getNom))
                .map(ReferentielController::referentiel)
                .toList();
    }

    private static ChefEquipeReferentiel referentiel(Utilisateur u) {
        return new ChefEquipeReferentiel(u.getId().toHexString(), u.getNom(), u.getPrenom());
    }

    public record ChefEquipeReferentiel(String id, String nom, String prenom) {
    }
}
