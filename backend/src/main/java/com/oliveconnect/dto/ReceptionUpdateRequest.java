package com.oliveconnect.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Modification d'une reception encore EN_ATTENTE (M7). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Modification d'une reception en attente")
public class ReceptionUpdateRequest {

    @DecimalMin(value = "0.0", inclusive = false, message = "Le poids prevu doit etre > 0")
    @Schema(description = "Nouveau poids prevu en kg", example = "3500")
    private Double poidsPrevuKg;

    @Schema(description = "Nouvelle origine")
    private String origine;

    @Schema(description = "Nouvelle tournee (ObjectId)")
    private String tourneeId;
}
