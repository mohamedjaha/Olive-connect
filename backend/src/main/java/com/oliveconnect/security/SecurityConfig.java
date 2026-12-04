package com.oliveconnect.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Securite de l'API OliveConnect (M2 Jahha).
 * <p>
 * - API sans etat protégee comme ressource OAuth2 : le frontend obtient un
 *   jeton aupres de Google et le transmet via l'en-tete Authorization
 *   (schema Bearer). Aucune session cote serveur.
 * - La validation du jeton (signature Google, expiration, emetteur) est
 *   assuree par spring-security-oauth2-resource-server a partir de
 *   spring.security.oauth2.resourceserver.jwt (application.yml).
 * - Les autorites proviennent de JwtAuthConverter : role de l'utilisateur
 *   stocke dans la collection users.
 * - @EnableMethodSecurity active @PreAuthorize sur les controllers.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
public class SecurityConfig {

    private static final List<String> DEV_ORIGINS = List.of(
            "http://localhost:5173", // Vite dev server (Fedi)
            "http://localhost:3000", // alternative CRA
            "http://127.0.0.1:5173");

    /**
     * Origines autorisees pour CORS. En production, l'origine du site deploye
     * est fournie par la variable d'environnement CORS_ORIGINS (liste
     * separee par des virgules) : le navigateur envoie l'entete Origin meme
     * en same-origin sur les POST, et le CorsFilter rejette toute origine
     * inconnue avec un 403.
     */
    @Value("${CORS_ORIGINS:http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173}")
    private String corsOrigins;

    @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri}")
    private String jwkSetUri;

    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}")
    private String issuerUri;

    private final JwtAuthConverter jwtAuthConverter;
    private final GoogleJwtValidators validateurs;
    private final AuthenticationEntryPoint entreeNonAuthentifiee;
    private final AccessDeniedHandler accesRefuse;
    private final CarteSecurityFilter carteSecurityFilter;

    public SecurityConfig(JwtAuthConverter jwtAuthConverter,
                          GoogleJwtValidators validateurs,
                          AuthenticationEntryPoint entreeNonAuthentifiee,
                          AccessDeniedHandler accesRefuse,
                          CarteSecurityFilter carteSecurityFilter) {
        this.jwtAuthConverter = jwtAuthConverter;
        this.validateurs = validateurs;
        this.entreeNonAuthentifiee = entreeNonAuthentifiee;
        this.accesRefuse = accesRefuse;
        this.carteSecurityFilter = carteSecurityFilter;
    }

    /** Decodeur : signature JWKS Google + validateurs iss/exp/aud centralises. */
    @Bean
    public JwtDecoder jwtDecoder() {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build();
        decoder.setJwtValidator(validateurs.validateurs());
        return decoder;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(
                    "/swagger-ui.html",
                    "/swagger-ui/**",
                    "/v3/api-docs/**",
                    "/api-docs",
                    "/api-docs/**",
                    "/api-docs.yaml",
                    "/actuator/**"
                ).permitAll()
                .requestMatchers("/api/public/**").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(
                jwt -> jwt.jwtAuthenticationConverter(jwtAuthConverter)))
            // M8 Jahha : separation publique/privee de la carte, apres le decodage
            // du jeton mais avant toute decision d'autorisation.
            .addFilterBefore(carteSecurityFilter, AuthorizationFilter.class)
            .exceptionHandling(erreurs -> erreurs
                .authenticationEntryPoint(entreeNonAuthentifiee)
                .accessDeniedHandler(accesRefuse));

        return http.build();
    }

    /**
     * CORS de developpement : le frontend React tourne sur un autre port.
     * HTTPS et politique d'origines en production sont traites au M10.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(originesAutorisees());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of(
                "Authorization", "Content-Type", "Accept", "X-Requested-With"));
        configuration.setExposedHeaders(List.of("Authorization", "WWW-Authenticate"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /** Origines autorisees : variable CORS_ORIGINS (prod) ou liste de dev. */
    private List<String> originesAutorisees() {
        if (corsOrigins != null && !corsOrigins.isBlank()) {
            return List.of(corsOrigins.split(","));
        }
        return DEV_ORIGINS;
    }
}