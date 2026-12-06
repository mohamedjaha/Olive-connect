package com.oliveconnect.dto;

import com.oliveconnect.model.EtapeCollecte;
import com.oliveconnect.model.Tournee;
import com.oliveconnect.model.enums.StatutTournee;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import org.bson.types.ObjectId;

import java.util.List;
import java.util.Map;

/** Reponse API pour une tournee (F3.2). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Tournee de collecte renvoyee par l'API")
public class TourneeResponse {

    @Schema(description = "Identifiant de la tournee (ObjectId)", example = "674a1f2e8c4b5d6e7f8a9b10")
    private String id;

    @Schema(description = "Debut de la tournee (ISO-8601 UTC)", example = "2026-12-01T08:00:00Z")
    private String dateDebut;

    @Schema(description = "Fin de la tournee (ISO-8601 UTC)", example = "2026-12-01T18:00:00Z")
    private String dateFin;

    @Schema(description = "Statut courant", example = "PLANIFIEE")
    private StatutTournee statut;

    @Schema(description = "ObjectId du chef d'equipe", example = "674a1f2e8c4b5d6e7f8a9b0d")
    private String chefEquipeId;

    private String chefEquipeNom;

    @Schema(description = "Avancement global derive (moyenne des etapes)", example = "32.75")
    private Double avancementGlobal;

    @Schema(description = "Version optimiste (M6.4)")
    private Long version;

    private boolean receptionTransmise;

    @Schema(description = "Etapes imbriquees (vergers de la tournee)")
    private List<EtapeResponse> etapes;

    /** Etape exposee par l'API. */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "Etape d'une tournee")
    public static class EtapeResponse {

        @Schema(description = "ObjectId du verger", example = "674a1f2e8c4b5d6e7f8a9b0c")
        private String vergerId;

        private String vergerNom;

        @Schema(description = "Ordre de passage", example = "1")
        private Integer ordre;

        @Schema(description = "Avancement de l'etape (%)", example = "65.5")
        private Double avancement;

        @Schema(description = "Quantite recoltee (kg)", example = "320.5")
        private Double quantiteRecolteeKg;

        @Schema(description = "ObjectId de la demande associee")
        private String demandeId;
    }

    public static TourneeResponse of(Tournee tournee, Map<ObjectId, String> nomsVergers,
                                    String chefEquipeNom, boolean receptionTransmise) {
        List<EtapeResponse> etapes = tournee.getEtapes() == null
                ? List.of()
                : tournee.getEtapes().stream().map(e -> etape(e, nomsVergers.get(e.getVergerId()))).toList();
        double moyenne = etapes.isEmpty() ? 0.0 : etapes.stream()
                .mapToDouble(e -> e.getAvancement() == null ? 0.0 : e.getAvancement())
                .average().orElse(0.0);
        return TourneeResponse.builder()
                .id(tournee.getId().toHexString())
                .dateDebut(tournee.getDateDebut() == null ? null : tournee.getDateDebut().toString())
                .dateFin(tournee.getDateFin() == null ? null : tournee.getDateFin().toString())
                .statut(tournee.getStatut())
                .chefEquipeId(tournee.getChefEquipeId() == null ? null : tournee.getChefEquipeId().toHexString())
                .chefEquipeNom(chefEquipeNom)
                .avancementGlobal(moyenne)
                .version(tournee.getVersion())
                .receptionTransmise(receptionTransmise)
                .etapes(etapes)
                .build();
    }

    private static EtapeResponse etape(EtapeCollecte etape, String nom) {
        return EtapeResponse.builder()
                .vergerId(etape.getVergerId() == null ? null : etape.getVergerId().toHexString())
                .vergerNom(nom)
                .ordre(etape.getOrdre())
                .avancement(etape.getAvancement())
                .quantiteRecolteeKg(etape.getQuantiteRecolteeKg())
                .demandeId(etape.getDemandeId() == null ? null : etape.getDemandeId().toHexString())
                .build();
    }
}
