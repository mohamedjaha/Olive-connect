package com.oliveconnect.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Declaration d'une reception en attente : elle reserve la capacite du pressoir (M7). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Declaration d'une reception en attente")
public class ReceptionRequest {

    @NotBlank(message = "Le pressoir est obligatoire")
    @Schema(description = "ObjectId du pressoir", example = "674a1f2e8c4b5d6e7f8a9b0c",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private String pressoirId;

    @Schema(description = "ObjectId de la tournee a l'origine de la reception (facultatif)")
    private String tourneeId;

    @NotNull(message = "Le poids prevu est obligatoire")
    @DecimalMin(value = "0.0", inclusive = false, message = "Le poids prevu doit etre > 0")
    @Schema(description = "Poids prevu en kg (doit etre > 0 et tenir dans la capacite disponible)",
            example = "3000", requiredMode = Schema.RequiredMode.REQUIRED)
    private Double poidsPrevuKg;

    @Schema(description = "Origine de la reception si aucune tournee (ex. apport direct)", example = "Apport direct")
    private String origine;
}
