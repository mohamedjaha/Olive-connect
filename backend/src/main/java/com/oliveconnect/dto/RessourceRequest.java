package com.oliveconnect.dto;

import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Corps de creation d'une ressource (F3.1). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Ressource a creer (ouvrier, tracteur, benne ou materiel)")
public class RessourceRequest {

    @NotBlank(message = "Le nom de la ressource est obligatoire")
    @Schema(description = "Nom de la ressource", example = "Tracteur MF-01", requiredMode = Schema.RequiredMode.REQUIRED)
    private String nom;

    @NotNull(message = "La categorie est obligatoire")
    @Schema(description = "Categorie : OUVRIER, TRACTEUR, BENNE ou MATERIEL", example = "TRACTEUR",
            requiredMode = Schema.RequiredMode.REQUIRED)
    private CategorieRessource categorie;

    @Schema(description = "Etat initial (OPERATIONNELLE par defaut)", example = "OPERATIONNELLE")
    private EtatRessource etat;

    @Valid
    @Schema(description = "Indisponibilites imbriquees (facultatif)")
    private List<CreneauDto> indisponibilites;
}
