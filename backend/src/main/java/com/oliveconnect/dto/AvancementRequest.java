package com.oliveconnect.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Mise a jour de l'avancement d'une etape de tournee (M6.2). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Avancement d'une etape (0 a 100)")
public class AvancementRequest {

    @NotBlank(message = "Le verger de l'etape est obligatoire")
    @Schema(description = "ObjectId du verger de l'etape a modifier", example = "674a1f2e8c4b5d6e7f8a9b0c",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String vergerId;

    @NotNull(message = "L'avancement est obligatoire")
    @DecimalMin(value = "0", message = "L'avancement doit etre >= 0")
    @DecimalMax(value = "100", message = "L'avancement doit etre <= 100")
    @Schema(description = "Pourcentage d'avancement de l'etape", example = "65.5",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private Double avancement;

    @DecimalMin(value = "0", message = "La quantite recoltee doit etre >= 0")
    @Schema(description = "Quantite recoltee sur l'etape en kg (facultatif)", example = "320.5")
    private Double quantiteRecolteeKg;

    @Schema(description = "Version attendue de la tournee (facultatif). Si elle ne correspond plus, "
            + "la mise a jour est rejetee avec 409 (verrou optimiste).", example = "0")
    private Long version;
}
