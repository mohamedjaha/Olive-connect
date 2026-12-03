package com.oliveconnect.controller;

import com.oliveconnect.dto.ImportResult;
import com.oliveconnect.service.ImportOrchestrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Administration des imports (M9 Jahha #1-2). Le declenchement manuel permet
 * de verifier qu'une valeur invalide est rejetee et journalisee sans bloquer
 * les documents valides, qui sont persistes dans MongoDB.
 */
@RestController
@RequestMapping("/api/admin/imports")
@Tag(name = "M9 Administration", description = "Gestion des utilisateurs et suivi des imports")
public class AdminImportController {

    private final ImportOrchestrationService imports;

    public AdminImportController(ImportOrchestrationService imports) {
        this.imports = imports;
    }

    @GetMapping("/statut")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Dernier bilan d'import", description = "Retourne null si aucun import n'a encore ete execute.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Bilan du dernier import")
    @ApiResponse(responseCode = "403", description = "Role administrateur requis")
    public ImportResult statut() {
        return imports.dernierResultat().orElse(null);
    }

    @PostMapping("/executer")
    @ResponseStatus(HttpStatus.OK)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Declenche un import manuel", description = "Lit reference.json et dynamic.json, valide, "
            + "journalise les erreurs et persiste uniquement les documents valides. "
            + "Reponse : lus, valides, inseres, ignores, rejetes et erreurs.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiResponse(responseCode = "200", description = "Bilan de l'import")
    @ApiResponse(responseCode = "403", description = "Role administrateur requis")
    public ImportResult executer() {
        return imports.importer();
    }
}
