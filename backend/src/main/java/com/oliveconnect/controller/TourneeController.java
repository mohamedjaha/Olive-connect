package com.oliveconnect.controller;

import com.oliveconnect.dto.AvancementRequest;
import com.oliveconnect.dto.TourneeRequest;
import com.oliveconnect.dto.TourneeResponse;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.enums.StatutTournee;
import com.oliveconnect.service.TourneeService;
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

/** Endpoints F3.2 - tournees de collecte (M6 Jahha #2-5). */
@RestController
@RequestMapping("/api/tournees")
@Tag(name = "F3.2 Tournees", description = "Planification des tournees, affectation des ressources et avancement")
public class TourneeController {

    private final TourneeService tourneeService;

    public TourneeController(TourneeService tourneeService) {
        this.tourneeService = tourneeService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('RESPONSABLE_COLLECTE', 'ADMIN')")
    @Operation(summary = "Planifier une tournee", description = "Cree une tournee avec ses etapes (vergers), "
            + "reserve les ressources sur les creneaux fournis et notifie le chef d'equipe. "
            + "Un chevauchement de creneaux pour une meme ressource retourne 409.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "201", description = "Tournee planifiee")
    @ApiResponse(responseCode = "400", description = "Dates, chef d'equipe, vergers ou creneaux invalides")
    @ApiResponse(responseCode = "403", description = "Role responsable de collecte ou admin requis")
    @ApiResponse(responseCode = "404", description = "Chef, verger ou ressource introuvable")
    @ApiResponse(responseCode = "409", description = "Creneau deja reserve ou ressource modifiee simultanement")
    public TourneeResponse creer(@io.swagger.v3.oas.annotations.parameters.RequestBody(
            description = "Tournee a planifier",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                    schema = @Schema(implementation = TourneeRequest.class),
                    examples = @ExampleObject(value = "{\"dateDebut\":\"2026-12-01T08:00:00Z\","
                            + "\"dateFin\":\"2026-12-01T18:00:00Z\","
                            + "\"chefEquipeId\":\"674a1f2e8c4b5d6e7f8a9b0d\","
                            + "\"vergers\":[{\"vergerId\":\"674a1f2e8c4b5d6e7f8a9b0c\",\"ordre\":1}],"
                            + "\"ressources\":[{\"ressourceId\":\"674a1f2e8c4b5d6e7f8a9b0e\","
                            + "\"debut\":\"2026-12-01T08:00:00Z\",\"fin\":\"2026-12-01T12:00:00Z\"}]}")))
            @Valid @RequestBody TourneeRequest request) {
        return tourneeService.reponses(List.of(tourneeService.creer(request))).getFirst();
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'RESPONSABLE_LOGISTIQUE', 'AGRICULTEUR', 'ADMIN')")
    @Operation(summary = "Lister les tournees", description = "Le chef d'equipe voit uniquement ses tournees ; "
            + "l'agriculteur voit uniquement les tournees de ses vergers (suivi de recolte) ; "
            + "le responsable de collecte, le logisticien et l'admin voient toutes les tournees. "
            + "Filtres : ?statut=PLANIFIEE&chefEquipeId=...")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Liste des tournees visibles")
    @ApiResponse(responseCode = "400", description = "Filtre invalide")
    @ApiResponse(responseCode = "403", description = "Role sans acces aux tournees")
    public List<TourneeResponse> lister(
            @Parameter(description = "Statut (PLANIFIEE, EN_COURS, TERMINEE)", example = "PLANIFIEE")
            @RequestParam(value = "statut", required = false) String statut,
            @Parameter(description = "Filtre par chef d'equipe (ObjectId)")
            @RequestParam(value = "chefEquipeId", required = false) String chefEquipeId) {
        return tourneeService.reponses(tourneeService.lister(statut(statut), chefEquipeId == null || chefEquipeId.isBlank()
                ? null : objectId(chefEquipeId)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'RESPONSABLE_LOGISTIQUE', 'AGRICULTEUR', 'ADMIN')")
    @Operation(summary = "Consulter une tournee", description = "Un chef d'equipe ne peut consulter que "
            + "les tournees qui lui sont affectees (403 sinon) ; un agriculteur, celles de ses vergers.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Tournee trouvee")
    @ApiResponse(responseCode = "400", description = "Identifiant invalide")
    @ApiResponse(responseCode = "403", description = "Tournee d'un autre chef d'equipe")
    @ApiResponse(responseCode = "404", description = "Tournee introuvable")
    public TourneeResponse consulter(@Parameter(description = "Identifiant de la tournee (ObjectId)")
                                     @PathVariable("id") String id) {
        return tourneeService.reponses(List.of(tourneeService.consulter(objectId(id)))).getFirst();
    }

    @PutMapping("/{id}/avancement")
    @PreAuthorize("hasAnyRole('CHEF_EQUIPE', 'RESPONSABLE_COLLECTE', 'ADMIN')")
    @Operation(summary = "Mettre a jour l'avancement", description = "Mise a jour atomique de l'avancement "
            + "d'une etape (verger). Le statut passe en EN_COURS des que l'avancement depasse 0 et en "
            + "TERMINEE quand toutes les etapes atteignent 100. Une version perimee retourne 409.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Avancement mis a jour")
    @ApiResponse(responseCode = "400", description = "Avancement hors de [0, 100]")
    @ApiResponse(responseCode = "403", description = "Chef d'equipe non affecte a cette tournee")
    @ApiResponse(responseCode = "404", description = "Tournee ou etape introuvable")
    @ApiResponse(responseCode = "409", description = "Tournee modifiee simultanement")
    public TourneeResponse avancement(
            @Parameter(description = "Identifiant de la tournee (ObjectId)") @PathVariable("id") String id,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Etape, avancement (0 a 100) et quantite recoltee",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = AvancementRequest.class),
                            examples = @ExampleObject(value = "{\"vergerId\":\"674a1f2e8c4b5d6e7f8a9b0c\","
                                    + "\"avancement\":65.5,\"quantiteRecolteeKg\":320.5}")))
            @Valid @RequestBody AvancementRequest request) {
        Tournee tournee = tourneeService.mettreAJourAvancement(objectId(id), request);
        return tourneeService.reponses(List.of(tournee)).getFirst();
    }

    private StatutTournee statut(String valeur) {
        if (valeur == null || valeur.isBlank()) {
            return null;
        }
        try {
            return StatutTournee.valueOf(valeur);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Statut de tournee inconnu : " + valeur);
        }
    }

    private ObjectId objectId(String id) {
        if (!ObjectId.isValid(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return new ObjectId(id);
    }
}
