package com.oliveconnect.controller;

import com.oliveconnect.dto.CarteVergerDonnees;
import com.oliveconnect.dto.CarteVergerPublicResponse;
import com.oliveconnect.dto.CarteVergerResponse;
import com.oliveconnect.service.CarteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "F4 Carte interactive")
public class CarteController {
    private final CarteService service;
    public CarteController(CarteService service) { this.service = service; }

    @GetMapping("/api/carte/vergers")
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR')")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Carte privee", description = "Agriculteur : ses vergers uniquement. Periode UTC [debut, fin[, annee civile UTC par defaut.")
    @ApiResponse(responseCode = "200", description = "Vergers autorises")
    @ApiResponse(responseCode = "400", description = "Periode invalide")
    @ApiResponse(responseCode = "401", description = "Authentification requise")
    @ApiResponse(responseCode = "403", description = "Role non autorise")
    public List<CarteVergerResponse> lister(@RequestParam(name = "debut", required = false) String debut,
                                            @RequestParam(name = "fin", required = false) String fin) {
        return service.lister(debut, fin);
    }

    @GetMapping("/api/carte/vergers/{id}/rendement")
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR')")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Rendement en kg/ha", description = "Quantites des etapes terminees. Non renseigne si donnees insuffisantes. Periode UTC [debut, fin[.")
    @ApiResponse(responseCode = "200", description = "Rendement, source et periode")
    @ApiResponse(responseCode = "400", description = "Identifiant ou periode invalide")
    @ApiResponse(responseCode = "401", description = "Authentification requise")
    @ApiResponse(responseCode = "403", description = "Role non autorise")
    @ApiResponse(responseCode = "404", description = "Verger absent ou hors perimetre")
    public CarteVergerDonnees.Rendement rendement(@PathVariable("id") String id,
            @RequestParam(name = "debut", required = false) String debut,
            @RequestParam(name = "fin", required = false) String fin) {
        return service.rendement(id, debut, fin);
    }

    @GetMapping("/api/public/carte/vergers")
    @PreAuthorize("permitAll()")
    @SecurityRequirements
    @Operation(summary = "Carte publique", description = "Projection publique distincte : nom, variete, localisation, "
            + "statut, maturite et rendement kg/ha. Aucun identifiant de proprietaire, aucun surlignage, "
            + "aucune donnee privee. L'en-tete Authorization est ignore (CarteSecurityFilter).")
    @ApiResponse(responseCode = "200", description = "Vergers publics (champs non sensibles uniquement)")
    public List<CarteVergerPublicResponse> publique() {
        return service.listerPublic();
    }
}
