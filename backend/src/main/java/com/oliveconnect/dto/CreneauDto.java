package com.oliveconnect.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Creneau [debut, fin[ exprime en ISO-8601 UTC (ex. 2026-12-01T08:00:00Z). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Creneau de disponibilite ou d'affectation (UTC, ISO-8601)")
public class CreneauDto {

    @NotBlank(message = "Le debut du creneau est obligatoire")
    @Schema(description = "Debut du creneau (ISO-8601 UTC)", example = "2026-12-01T08:00:00Z",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String debut;

    @NotBlank(message = "La fin du creneau est obligatoire")
    @Schema(description = "Fin du creneau (ISO-8601 UTC)", example = "2026-12-01T12:00:00Z",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String fin;
}
