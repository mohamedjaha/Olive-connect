package com.oliveconnect.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Corps de creation d'une tournee de collecte (F3.2). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Tournee a planifier : dates, chef d'equipe, vergers et ressources")
public class TourneeRequest {

    @NotBlank(message = "La date de debut est obligatoire (ISO-8601 UTC)")
    @Schema(description = "Debut de la tournee (ISO-8601 UTC)", example = "2026-12-01T08:00:00Z",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String dateDebut;

    @NotBlank(message = "La date de fin est obligatoire (ISO-8601 UTC)")
    @Schema(description = "Fin de la tournee (ISO-8601 UTC)", example = "2026-12-01T18:00:00Z",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String dateFin;

    @NotBlank(message = "Le chef d'equipe est obligatoire")
    @Schema(description = "ObjectId d'un utilisateur ayant le role CHEF_EQUIPE", example = "674a1f2e8c4b5d6e7f8a9b0d",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String chefEquipeId;

    @Valid
    @NotEmpty(message = "Au moins un verger est obligatoire")
    @Schema(description = "Etapes de la tournee (au moins une)", requiredMode = Schema.RequiredMode.REQUIRED)
    private List<EtapeRequest> vergers;

    @Valid
    @Schema(description = "Ressources a reserver sur des creneaux (facultatif)")
    private List<RessourcePlanningRequest> ressources;

    /** Une etape = un verger a collecter. */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "Etape d'une tournee (verger a collecter)")
    public static class EtapeRequest {

        @NotBlank(message = "Le verger est obligatoire")
        @Schema(description = "ObjectId du verger", example = "674a1f2e8c4b5d6e7f8a9b0c",
                requiredMode = Schema.RequiredMode.REQUIRED)
        private String vergerId;

        @Schema(description = "Ordre de passage dans la tournee (1 par defaut)", example = "1")
        private Integer ordre;

        @Schema(description = "ObjectId de la demande de recolte associee (facultatif)")
        private String demandeId;
    }

    /** Reservation d'une ressource sur un creneau inclus dans la tournee. */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "Reservation d'une ressource sur un creneau")
    public static class RessourcePlanningRequest {

        @NotBlank(message = "La ressource est obligatoire")
        @Schema(description = "ObjectId de la ressource", example = "674a1f2e8c4b5d6e7f8a9b0e",
                requiredMode = Schema.RequiredMode.REQUIRED)
        private String ressourceId;

        @NotNull(message = "Le debut du creneau est obligatoire")
        @Schema(description = "Debut de l'affectation (ISO-8601 UTC)", example = "2026-12-01T08:00:00Z",
                requiredMode = Schema.RequiredMode.REQUIRED)
        private String debut;

        @NotNull(message = "La fin du creneau est obligatoire")
        @Schema(description = "Fin de l'affectation (ISO-8601 UTC)", example = "2026-12-01T12:00:00Z",
                requiredMode = Schema.RequiredMode.REQUIRED)
        private String fin;
    }
}
