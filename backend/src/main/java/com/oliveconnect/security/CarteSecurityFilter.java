package com.oliveconnect.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

/**
 * Separation centralisee carte publique / carte privee (M8 Jahha #1).
 * <p>
 * - {@code /api/carte/**} : seuls ADMIN, RESPONSABLE_COLLECTE et AGRICULTEUR
 *   peuvent lire la carte privee ; les autres roles sont rejetes ici, avant
 *   le controleur, avec une reponse JSON 403. Un appel sans jeton reste
 *   gere par la chaine de securite (401).
 * - {@code /api/public/carte/**} : l'en-tete Authorization est ignore et un
 *   attribut "carte.public" est pose. Meme avec un jeton valide, aucun contexte
 *   utilisateur ne peut influencer les donnees publique : le service ne
 *   retourne jamais le DTO prive ni l'indicateur estProprietaire.
 */
@Component
public class CarteSecurityFilter extends OncePerRequestFilter {

    private static final String PRIVE = "/api/carte/";
    private static final String PUBLIC = "/api/public/carte/";

    private static final Set<String> ROLES_PRIVES = Set.of(
            "ROLE_ADMIN", "ROLE_RESPONSABLE_COLLECTE", "ROLE_AGRICULTEUR");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String chemin = request.getRequestURI();

        if (chemin.startsWith(PUBLIC)) {
            request.setAttribute("carte.public", Boolean.TRUE);
            // L'anonymat est force : un jeton eventuellement present ne doit pas
            // modifier la projection publique ni activer le surlignage.
            SecurityContextHolder.clearContext();
            chain.doFilter(new RequetePublique(request), response);
            return;
        }

        if (chemin.startsWith(PRIVE)) {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication instanceof JwtAuthenticationToken && authentication.isAuthenticated()
                    && authentication.getAuthorities().stream()
                            .map(GrantedAuthority::getAuthority)
                            .noneMatch(ROLES_PRIVES::contains)) {
                refuser(response);
                return;
            }
        }

        chain.doFilter(request, response);
    }

    private void refuser(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"Forbidden\","
                + "\"message\":\"Acces a la carte privee interdit\",\"status\":403}");
    }

    /** Cache l'en-tete Authorization pour la carte publique uniquement. */
    private static final class RequetePublique extends HttpServletRequestWrapper {
        private RequetePublique(HttpServletRequest request) {
            super(request);
        }

        @Override
        public String getHeader(String name) {
            if (HttpHeaders.AUTHORIZATION.equalsIgnoreCase(name)) {
                return null;
            }
            return super.getHeader(name);
        }

        @Override
        public java.util.Enumeration<String> getHeaders(String name) {
            if (HttpHeaders.AUTHORIZATION.equalsIgnoreCase(name)) {
                return java.util.Collections.emptyEnumeration();
            }
            return super.getHeaders(name);
        }
    }
}
