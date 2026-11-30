package com.oliveconnect.controller;

import com.oliveconnect.dto.CreneauDto;
import com.oliveconnect.dto.RessourceRequest;
import com.oliveconnect.dto.RessourceResponse;
import com.oliveconnect.dto.RessourceUpdateRequest;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.service.RessourceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Endpoints F3.1 - gestion des ressources (M6 Jahha #1, Sof #3). */
@RestController
@RequestMapping("/api/ressources")
@Tag(name = "F3.1 Ressources", description = "Gestion des ouvriers, tracteurs, bennes et materiels")
public class RessourceController {

    private final RessourceService ressourceService;

    public RessourceController(RessourceService ressourceService) {
        this.ressourceService = ressourceService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('RESPONSABLE_LOGISTIQUE', 'ADMIN')")
    @Operation(summary = "Creer une ressource", description = "Cree un ouvrier, tracteur, benne ou materiel. "
            + "L'etat par defaut est OPERATIONNELLE et les indisponibilites sont imbriquees.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "201", description = "Ressource creee")
    @ApiResponse(responseCode = "400", description = "Nom, categorie ou creneau invalide")
    @ApiResponse(responseCode = "403", description = "Role responsable logistique ou admin requis")
    public RessourceResponse creer(@io.swagger.v3.oas.annotations.parameters.RequestBody(
            description = "Ressource a creer",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                    schema = @Schema(implementation = RessourceRequest.class),
                    examples = @ExampleObject(value = "{\"nom\":\"Tracteur MF-01\","
                            + "\"categorie\":\"TRACTEUR\",\"etat\":\"OPERATIONNELLE\","
                            + "\"indisponibilites\":[{\"debut\":\"2026-12-05T08:00:00Z\","
                            + "\"fin\":\"2026-12-05T10:00:00Z\"}]}"))) @Valid @RequestBody RessourceRequest request) {
        Ressource ressource = ressourceService.creer(request);
        return RessourceResponse.of(ressource, ressourceService.estDisponibleMaintenant(ressource));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('RESPONSABLE_LOGISTIQUE', 'RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'ADMIN')")
    @Operation(summary = "Lister les ressources", description = "Filtres facultatifs par categorie, etat et "
            + "disponibilite a l'instant present. Exemple : ?categorie=TRACTEUR&disponible=true.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Liste des ressources visibles")
    @ApiResponse(responseCode = "400", description = "Filtre invalide")
    @ApiResponse(responseCode = "403", description = "Role sans acces aux ressources")
    public List<RessourceResponse> lister(
            @Parameter(description = "Categorie (OUVRIER, TRACTEUR, BENNE, MATERIEL)", example = "TRACTEUR")
            @RequestParam(value = "categorie", required = false) String categorie,
            @Parameter(description = "Etat (OPERATIONNELLE, EN_MAINTENANCE)", example = "OPERATIONNELLE")
            @RequestParam(value = "etat", required = false) String etat,
            @Parameter(description = "Disponible maintenant", example = "true")
            @RequestParam(value = "disponible", required = false) Boolean disponible) {
        return ressourceService.lister(categorie(categorie), etat(etat), disponible).stream()
                .map(r -> RessourceResponse.of(r, ressourceService.estDisponibleMaintenant(r)))
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_LOGISTIQUE', 'RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'ADMIN')")
    @Operation(summary = "Consulter une ressource")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Ressource trouvee")
    @ApiResponse(responseCode = "400", description = "Identifiant invalide")
    @ApiResponse(responseCode = "404", description = "Ressource introuvable")
    public RessourceResponse consulter(
            @Parameter(description = "Identifiant de la ressource (ObjectId)") @PathVariable("id") String id) {
        Ressource ressource = ressourceService.consulter(objectId(id));
        return RessourceResponse.of(ressource, ressourceService.estDisponibleMaintenant(ressource));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_LOGISTIQUE', 'ADMIN')")
    @Operation(summary = "Modifier une ressource", description = "Change l'etat et/ou remplace les "
            + "indisponibilites. Ecriture protegee par la version optimiste (409 si concurrence).")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Ressource mise a jour")
    @ApiResponse(responseCode = "403", description = "Role non autorise")
    @ApiResponse(responseCode = "404", description = "Ressource introuvable")
    @ApiResponse(responseCode = "409", description = "Ressource modifiee simultanement")
    public RessourceResponse modifier(
            @Parameter(description = "Identifiant de la ressource (ObjectId)") @PathVariable("id") String id,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Nouvel etat et/ou indisponibilites",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = RessourceUpdateRequest.class),
                            examples = @ExampleObject(value = "{\"etat\":\"EN_MAINTENANCE\"}")))
            @Valid @RequestBody RessourceUpdateRequest request) {
        Ressource ressource = ressourceService.modifier(objectId(id), request);
        return RessourceResponse.of(ressource, ressourceService.estDisponibleMaintenant(ressource));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_LOGISTIQUE', 'ADMIN')")
    @Operation(summary = "Supprimer une ressource", description = "Refuse la suppression si une affectation "
            + "active (RESERVEE ou EN_COURS) utilise encore la ressource.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "204", description = "Ressource supprimee")
    @ApiResponse(responseCode = "403", description = "Role non autorise")
    @ApiResponse(responseCode = "404", description = "Ressource introuvable")
    @ApiResponse(responseCode = "409", description = "Ressource encore affectee")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@Parameter(description = "Identifiant de la ressource (ObjectId)")
                          @PathVariable("id") String id) {
        ressourceService.supprimer(objectId(id));
    }

    private CategorieRessource categorie(String valeur) {
        if (valeur == null || valeur.isBlank()) {
            return null;
        }
        try {
            return CategorieRessource.valueOf(valeur);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Categorie inconnue : " + valeur);
        }
    }

    private EtatRessource etat(String valeur) {
        if (valeur == null || valeur.isBlank()) {
            return null;
        }
        try {
            return EtatRessource.valueOf(valeur);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Etat inconnu : " + valeur);
        }
    }

    private ObjectId objectId(String id) {
        if (!ObjectId.isValid(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return new ObjectId(id);
    }
}
