package com.oliveconnect.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Validateurs du jeton Google (scenarios 3 et 4) : expiration, emetteur,
 * audience. Ces regles sont appliquees par le JwtDecoder avant tout controller
 * (les tests MockMvc utilisent des jetons simules qui contournent le decoder).
 */
class JwtValidationTest {

    private static final String ISSUER = "https://accounts.google.com";
    private static final String CLIENT_ID = "client-oliveconnect.apps.googleusercontent.com";

    private final OAuth2TokenValidator<Jwt> validateurs =
            new GoogleJwtValidators(ISSUER, CLIENT_ID).validateurs();

    private Jwt jeton(String iss, List<String> aud, Instant expiration) {
        return Jwt.withTokenValue("jeton-de-test")
                .header("alg", "none")
                .claim("iss", iss)
                .claim("aud", aud)
                .claim("iat", expiration.minusSeconds(60))
                .claim("exp", expiration)
                .build();
    }

    @Test
    void jetonValide_estAccepte() {
        Jwt jwt = jeton(ISSUER, List.of(CLIENT_ID), Instant.now().plusSeconds(600));
        assertFalse(validateurs.validate(jwt).hasErrors());
    }

    @Test
    void jetonExpire_estRejete() {
        Jwt jwt = jeton(ISSUER, List.of(CLIENT_ID), Instant.now().minusSeconds(600));
        assertTrue(validateurs.validate(jwt).hasErrors());
    }

    @Test
    void mauvaisEmetteur_estRejete() {
        Jwt jwt = jeton("https://evil.example", List.of(CLIENT_ID), Instant.now().plusSeconds(600));
        assertTrue(validateurs.validate(jwt).hasErrors());
    }

    @Test
    void mauvaiseAudience_estRejetee() {
        Jwt jwt = jeton(ISSUER, List.of("un-autre-client.apps.googleusercontent.com"),
                Instant.now().plusSeconds(600));
        assertTrue(validateurs.validate(jwt).hasErrors());
    }

    @Test
    void audienceAbsente_estRejetee() {
        Jwt jwt = jeton(ISSUER, List.of(), Instant.now().plusSeconds(600));
        assertTrue(validateurs.validate(jwt).hasErrors());
    }

    @Test
    void sansClientConfigure_laudienceNestPasVerifiee() {
        OAuth2TokenValidator<Jwt> sansAudience = new GoogleJwtValidators(ISSUER, "").validateurs();
        Jwt jwt = jeton(ISSUER, List.of("un-autre-client"), Instant.now().plusSeconds(600));
        assertFalse(sansAudience.validate(jwt).hasErrors());
    }
}