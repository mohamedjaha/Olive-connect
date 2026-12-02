package com.oliveconnect.dto;

import com.oliveconnect.model.Reception;
import com.oliveconnect.model.enums.QualiteOlive;
import com.oliveconnect.model.enums.StatutReception;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Reponse API pour une reception (M7). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Reception renvoyee par l'API")
public class ReceptionResponse {

    @Schema(description = "Identifiant de la reception (ObjectId)")
    private String id;

    @Schema(description = "Statut : EN_ATTENTE ou CONFIRMEE", example = "EN_ATTENTE")
    private StatutReception statut;

    @Schema(description = "ObjectId du pressoir")
    private String pressoirId;

    @Schema(description = "Poids prevu en kg (present en EN_ATTENTE)", example = "3000")
    private Double poidsPrevuKg;

    @Schema(description = "Poids reel en kg (present apres confirmation)", example = "2850")
    private Double poidsKg;

    @Schema(description = "Qualite des olives", example = "BONNE")
    private QualiteOlive qualite;

    @Schema(description = "Date de reception (ISO-8601 UTC)")
    private String dateReception;

    @Schema(description = "Origine de la reception")
    private String origine;

    @Schema(description = "ObjectId de la tournee")
    private String tourneeId;

    @Schema(description = "ObjectId du responsable ayant confirme")
    private String responsableId;

    public static ReceptionResponse of(Reception r) {
        return ReceptionResponse.builder()
                .id(r.getId() == null ? null : r.getId().toHexString())
                .statut(r.getStatut())
                .pressoirId(r.getPressoirId() == null ? null : r.getPressoirId().toHexString())
                .poidsPrevuKg(r.getPoidsPrevuKg())
                .poidsKg(r.getPoidsKg())
                .qualite(r.getQualite())
                .dateReception(r.getDateReception() == null ? null : r.getDateReception().toString())
                .origine(r.getOrigine())
                .tourneeId(r.getTourneeId() == null ? null : r.getTourneeId().toHexString())
                .responsableId(r.getResponsableId() == null ? null : r.getResponsableId().toHexString())
                .build();
    }
}
