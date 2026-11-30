package com.oliveconnect.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Chaine de validation des jetons Google (M2/M5), isolee du decoder pour
 * pouvoir etre testee sans acces au JWKS public de Google.
 * <p>
 * - JwtValidators : signature (via le decoder), emetteur (iss) et expiration
 *   (exp) ;
 * - audience : le jeton doit etre emis pour le client OAuth2 configure
 *   (GOOGLE_CLIENT_ID). Sans variable d'environnement, l'audience n'est pas
 *   verifiee (developpement/tests) et un avertissement est trouble au demarrage.
 */
@Component
public class GoogleJwtValidators {

    private final String issuerUri;
    private final String clientId;

    public GoogleJwtValidators(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuerUri,
            @Value("${GOOGLE_CLIENT_ID:}") String clientId) {
        this.issuerUri = issuerUri;
        this.clientId = clientId;
    }

    /** Indique si l'audience est verifiee (variable GOOGLE_CLIENT_ID presente). */
    public boolean audienceVerifiee() {
        return clientId != null && !clientId.isBlank();
    }

    public OAuth2TokenValidator<Jwt> validateurs() {
        OAuth2TokenValidator<Jwt> base = JwtValidators.createDefaultWithIssuer(issuerUri);
        if (!audienceVerifiee()) {
            return base;
        }
        return new DelegatingOAuth2TokenValidator<>(base,
                new JwtClaimValidator<List<String>>("aud",
                        audiences -> audiences != null && audiences.contains(clientId)));
    }
}