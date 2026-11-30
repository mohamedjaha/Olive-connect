package com.oliveconnect.dto;

import com.oliveconnect.model.Creneau;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Reponse API pour une ressource (F3.1). Les ObjectId sont exposes en chaine. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Ressource renvoyee par l'API")
public class RessourceResponse {

    @Schema(description = "Identifiant de la ressource (ObjectId)", example = "674a1f2e8c4b5d6e7f8a9b0c")
    private String id;

    @Schema(description = "Nom de la ressource", example = "Tracteur MF-01")
    private String nom;

    @Schema(description = "Categorie", example = "TRACTEUR")
    private CategorieRessource categorie;

    @Schema(description = "Etat courant", example = "OPERATIONNELLE")
    private EtatRessource etat;

    @Schema(description = "Disponible maintenant (operationnelle et sans affectation active)")
    private Boolean disponible;

    @Schema(description = "Version optimiste (M6.4)")
    private Long version;

    @Schema(description = "Indisponibilites imbriquees")
    private List<CreneauDto> indisponibilites;

    public static RessourceResponse of(Ressource ressource, boolean disponible) {
        List<CreneauDto> creneaux = ressource.getIndisponibilites() == null
                ? List.of()
                : ressource.getIndisponibilites().stream()
                        .map(RessourceResponse::creneau)
                        .toList();
        return RessourceResponse.builder()
                .id(ressource.getId().toHexString())
                .nom(ressource.getNom())
                .categorie(ressource.getCategorie())
                .etat(ressource.getEtat())
                .disponible(disponible)
                .version(ressource.getVersion())
                .indisponibilites(creneaux)
                .build();
    }

    private static CreneauDto creneau(Creneau creneau) {
        return CreneauDto.builder()
                .debut(creneau.getDebut() == null ? null : creneau.getDebut().toString())
                .fin(creneau.getFin() == null ? null : creneau.getFin().toString())
                .build();
    }
}
