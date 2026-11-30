package com.oliveconnect.dto;

import com.oliveconnect.model.enums.EtatRessource;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Mise a jour de l'etat et/ou des indisponibilites d'une ressource (F3.1). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Mise a jour d'une ressource")
public class RessourceUpdateRequest {

    @Schema(description = "Nouvel etat (OPERATIONNELLE ou EN_MAINTENANCE)", example = "EN_MAINTENANCE")
    private EtatRessource etat;

    @Valid
    @Schema(description = "Nouvelle liste d'indisponibilites (remplace l'ancienne)")
    private List<CreneauDto> indisponibilites;
}
