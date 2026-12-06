package com.oliveconnect.controller;

import com.oliveconnect.dto.ReceptionConfirmationRequest;
import com.oliveconnect.dto.ReceptionRequest;
import com.oliveconnect.dto.ReceptionResponse;
import com.oliveconnect.dto.ReceptionUpdateRequest;
import com.oliveconnect.model.Reception;
import com.oliveconnect.model.enums.StatutReception;
import com.oliveconnect.service.ReceptionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Endpoints M7 Jahha #1 : confirmations de reception et mise a jour. */
@RestController
@RequestMapping("/api/receptions")
@Tag(name = "M7 Receptions", description = "Receptions des pressoirs : declaration, confirmation, capacite")
public class ReceptionController {

    private final ReceptionService receptionService;

    public ReceptionController(ReceptionService receptionService) {
        this.receptionService = receptionService;
    }

    @GetMapping("/destinations")
    @PreAuthorize("hasRole('CHEF_EQUIPE')")
    public List<ReceptionService.Destination> destinations() {
        return receptionService.destinations();
    }

    @PostMapping("/transferts/{tourneeId}")
    @PreAuthorize("hasRole('CHEF_EQUIPE')")
    public ReceptionResponse transmettre(@PathVariable("tourneeId") String tourneeId,
                                          @Valid @RequestBody TransfertRequest demande) {
        return ReceptionResponse.of(receptionService.transmettre(objectId(tourneeId), demande.pressoirId(),
                demande.responsableId(), demande.poidsPrevuKg()));
    }

    public record TransfertRequest(@NotBlank String pressoirId, @NotBlank String responsableId,
                                   @Positive Double poidsPrevuKg) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('RESPONSABLE_PRESSOIR', 'ADMIN')")
    @Operation(summary = "Declarer une reception en attente",
            description = "Reserve le poids prevu sur la capacite disponible du pressoir. "
                    + "Le responsable du pressoir (ou l'administrateur) peut ensuite la confirmer.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "201", description = "Reception creee au statut EN_ATTENTE")
    @ApiResponse(responseCode = "400", description = "Poids invalide ou ni tournee ni origine")
    @ApiResponse(responseCode = "403", description = "Role ou responsable du pressoir non autorise")
    @ApiResponse(responseCode = "409", description = "Capacite disponible insuffisante")
    public ReceptionResponse creer(@io.swagger.v3.oas.annotations.parameters.RequestBody(
            description = "Reception a declarer",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                    schema = @Schema(implementation = ReceptionRequest.class),
                    examples = @ExampleObject(value = "{\"pressoirId\":\"674a1f2e8c4b5d6e7f8a9b0c\","
                            + "\"tourneeId\":\"674a1f2e8c4b5d6e7f8a9b10\","
                            + "\"poidsPrevuKg\":3000}"))) @Valid @RequestBody ReceptionRequest request) {
        return ReceptionResponse.of(receptionService.creer(request));
    }

    @PutMapping("/{id}/confirmer")
    @PreAuthorize("hasAnyRole('RESPONSABLE_PRESSOIR', 'ADMIN')")
    @Operation(summary = "Confirmer une reception",
            description = "Remplace le poids prevu par le poids reel, enregistre la qualite et la date, "
                    + "libere la capacite reservee et notifie le responsable et les proprietaires des vergers de la tournee. "
                    + "Une seconde confirmation retourne 409.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Reception confirmee")
    @ApiResponse(responseCode = "400", description = "Poids ou qualite invalide")
    @ApiResponse(responseCode = "403", description = "Responsable d'un autre pressoir")
    @ApiResponse(responseCode = "404", description = "Reception introuvable")
    @ApiResponse(responseCode = "409", description = "Deja confirmee ou modification concurrente")
    public ReceptionResponse confirmer(
            @Parameter(description = "Identifiant de la reception (ObjectId)") @PathVariable("id") String id,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Poids reel, qualite, date et responsable",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ReceptionConfirmationRequest.class),
                            examples = @ExampleObject(value = "{\"poidsKg\":2850,\"qualite\":\"BONNE\","
                                    + "\"dateReception\":\"2026-12-05T14:30:00Z\"}")))
            @Valid @RequestBody ReceptionConfirmationRequest request) {
        return ReceptionResponse.of(receptionService.confirmer(objectId(id), request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_PRESSOIR', 'ADMIN')")
    @Operation(summary = "Modifier une reception en attente",
            description = "Change le poids prevu, l'origine ou la tournee tant que la reception "
                    + "n'est pas confirmee. Verifie la capacite disponible.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Reception mise a jour")
    @ApiResponse(responseCode = "409", description = "Confirmee ou capacite insuffisante")
    public ReceptionResponse modifier(
            @Parameter(description = "Identifiant de la reception (ObjectId)") @PathVariable("id") String id,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Champs a modifier",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ReceptionUpdateRequest.class),
                            examples = @ExampleObject(value = "{\"poidsPrevuKg\":3500}")))
            @Valid @RequestBody ReceptionUpdateRequest request) {
        return ReceptionResponse.of(receptionService.modifier(objectId(id), request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN')")
    @Operation(summary = "Lister les receptions",
            description = "Filtres optionnels : ?pressoirId=...&statut=EN_ATTENTE. "
                    + "Un responsable de pressoir ne voit que les receptions de ses pressoirs.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Liste des receptions visibles")
    @ApiResponse(responseCode = "400", description = "Filtre invalide")
    @ApiResponse(responseCode = "403", description = "Role sans acces aux receptions")
    public List<ReceptionResponse> lister(
            @Parameter(description = "ObjectId du pressoir") @RequestParam(value = "pressoirId", required = false)
            String pressoirId,
            @Parameter(description = "Statut (EN_ATTENTE, CONFIRMEE)", example = "EN_ATTENTE")
            @RequestParam(value = "statut", required = false) String statut) {
        return receptionService.lister(
                pressoirId == null || pressoirId.isBlank() ? null : objectId(pressoirId), statut(statut)).stream()
                .map(ReceptionResponse::of)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN')")
    @Operation(summary = "Consulter une reception")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Reception trouvee")
    @ApiResponse(responseCode = "403", description = "Reception d'un autre pressoir")
    @ApiResponse(responseCode = "404", description = "Reception introuvable")
    public ReceptionResponse consulter(@Parameter(description = "Identifiant de la reception (ObjectId)")
                                       @PathVariable("id") String id) {
        Reception reception = receptionService.consulter(objectId(id));
        return ReceptionResponse.of(reception);
    }

    private StatutReception statut(String valeur) {
        if (valeur == null || valeur.isBlank()) {
            return null;
        }
        try {
            return StatutReception.valueOf(valeur);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Statut de reception inconnu : " + valeur);
        }
    }

    private ObjectId objectId(String id) {
        if (!ObjectId.isValid(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return new ObjectId(id);
    }
}
