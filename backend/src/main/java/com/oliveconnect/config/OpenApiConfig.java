package com.oliveconnect.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.oliveconnect.dto.AvancementRequest;
import com.oliveconnect.dto.CarteVergerPublicResponse;
import com.oliveconnect.dto.CreneauDto;
import com.oliveconnect.dto.DemandeRecolteRequest;
import com.oliveconnect.dto.DemandeRecolteResponse;
import com.oliveconnect.dto.LocalisationDto;
import com.oliveconnect.dto.RessourceRequest;
import com.oliveconnect.dto.RessourceResponse;
import com.oliveconnect.dto.RessourceUpdateRequest;
import com.oliveconnect.dto.ReceptionConfirmationRequest;
import com.oliveconnect.dto.ReceptionRequest;
import com.oliveconnect.dto.ReceptionResponse;
import com.oliveconnect.dto.ReceptionUpdateRequest;
import com.oliveconnect.dto.TourneeRequest;
import com.oliveconnect.dto.TourneeResponse;
import com.oliveconnect.dto.VergerRequest;
import com.oliveconnect.dto.VergerResponse;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.core.jackson.ModelResolver;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.SpecVersion;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Configuration OpenAPI.
 * <p>
 * Les schemas des objets d'echange F1 (vergers et collectes) sont publies des le M1
 * pour que le frontend puisse coder contre le contrat d'API. Les endpoints F1
 * arrivent au M3 et referenceront ces memes DTO.
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER_AUTH = "bearerAuth";

    private static final List<Class<?>> DOCUMENTED_DTOS = List.of(
            LocalisationDto.class,
            VergerRequest.class,
            VergerResponse.class,
            DemandeRecolteRequest.class,
            DemandeRecolteResponse.class,
            // F3 (M6) : schemas des ressources et tournees.
            CreneauDto.class,
            RessourceRequest.class,
            RessourceResponse.class,
            RessourceUpdateRequest.class,
            TourneeRequest.class,
            TourneeResponse.class,
            AvancementRequest.class,
            // M7 : receptions des pressoirs.
            ReceptionRequest.class,
            ReceptionConfirmationRequest.class,
            ReceptionUpdateRequest.class,
            ReceptionResponse.class,
            CarteVergerPublicResponse.class);

    @Bean
    public OpenAPI oliveConnectOpenAPI() {
        SecurityScheme bearerAuth = new SecurityScheme()
                .type(SecurityScheme.Type.HTTP)
                .scheme("bearer")
                .bearerFormat("JWT")
                .description("Jeton Google OAuth2/OIDC a transmettre dans l'en-tete Authorization: Bearer <jeton>");

        return new OpenAPI(SpecVersion.V30)
                .info(new Info()
                        .title("OliveConnect API")
                        .version("0.1.0")
                        .description("API de gestion de la collecte des olives - cooperative de Sfax"))
                .servers(List.of(new Server().url("/").description("Serveur local")))
                // Exigence globale : chaque operation protegee herite du cadenas
                // et Swagger UI joint l'en-tete Authorization apres "Authorize".
                // Les endpoints publics se desactivent via @SecurityRequirements().
                .addSecurityItem(new SecurityRequirement().addList(BEARER_AUTH))
                .components(new Components()
                        .addSecuritySchemes(BEARER_AUTH, bearerAuth));
    }

    @Bean
    public OpenApiCustomizer f1SchemaCustomizer(ObjectMapper objectMapper) {
        ModelResolver modelResolver = new ModelResolver(objectMapper);
        ModelConverters.getInstance().addConverter(modelResolver);
        return openApi -> {
            var existing = openApi.getComponents();
            var components = existing != null ? existing : new Components();
            if (existing == null) {
                openApi.setComponents(components);
            }
            for (Class<?> dtoClass : DOCUMENTED_DTOS) {
                var schemas = ModelConverters.getInstance().readAll(new AnnotatedType(dtoClass));
                schemas.forEach(components::addSchemas);
            }
        };
    }
}