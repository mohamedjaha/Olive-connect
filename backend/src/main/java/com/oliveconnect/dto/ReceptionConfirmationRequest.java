package com.oliveconnect.dto;

import com.oliveconnect.model.enums.QualiteOlive;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Confirmation d'une reception : poids reel, qualite, date et responsable (M7). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Confirmation d'une reception en attente")
public class ReceptionConfirmationRequest {

    @NotNull(message = "Le poids reel est obligatoire")
    @DecimalMin(value = "0.0", inclusive = false, message = "Le poids doit etre > 0")
    @Schema(description = "Poids reel en kg", example = "2850", requiredMode = Schema.RequiredMode.REQUIRED)
    private Double poidsKg;

    @NotNull(message = "La qualite est obligatoire")
    @Schema(description = "Qualite des olives : BONNE, MOYENNE ou MAUVAISE", example = "BONNE",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private QualiteOlive qualite;

    @Schema(description = "Date de reception (ISO-8601 UTC). Defaut : instant present.",
            example = "2026-12-05T14:30:00Z")
    private String dateReception;

    @Schema(description = "ObjectId du responsable ayant confirme (defaut : appelant)")
    private String responsableId;
}
