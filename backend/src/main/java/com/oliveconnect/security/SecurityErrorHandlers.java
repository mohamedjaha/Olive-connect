package com.oliveconnect.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

import java.io.IOException;
import java.util.Map;

/**
 * Reponses d'erreur d'authentification centralisees et au format JSON.
 * <p>
 * Sans ces handlers, Spring Security renvoie un corps vide ou une page HTML
 * pour les 401/403. Tous les endpoints proteges utilisent les memes handlers
 * via SecurityConfig.exceptionHandling(), jamais un traitement par route.
 * Aucun jeton ni secret n'est ecrit dans la reponse ou les logs.
 */
@Configuration
public class SecurityErrorHandlers {

    @Bean
    public AuthenticationEntryPoint apiAuthenticationEntryPoint(ObjectMapper objectMapper) {
        return (request, response, exception) ->
                ecrire(objectMapper, request, response, 401, "Unauthorized", "Authentification requise");
    }

    @Bean
    public AccessDeniedHandler apiAccessDeniedHandler(ObjectMapper objectMapper) {
        return (request, response, exception) ->
                ecrire(objectMapper, request, response, 403, "Forbidden", "Acces refuse");
    }

    private void ecrire(ObjectMapper objectMapper, HttpServletRequest request,
                        HttpServletResponse response, int statut, String erreur, String message)
            throws IOException {
        if (response.isCommitted()) {
            return;
        }
        response.setStatus(statut);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        if (statut == 401) {
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        }
        objectMapper.writeValue(response.getWriter(), Map.of(
                "status", statut,
                "error", erreur,
                "message", message,
                "path", request.getRequestURI()));
    }
}