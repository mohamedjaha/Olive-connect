package com.oliveconnect.service;

import com.oliveconnect.dto.CarteVergerDonnees;
import com.oliveconnect.dto.CarteVergerPublicResponse;
import com.oliveconnect.dto.CarteVergerResponse;
import com.oliveconnect.repository.CarteAggregationRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.List;

@Service
public class CarteService {
    private final CarteAggregationRepository carte;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;

    public CarteService(CarteAggregationRepository carte, UtilisateurRepository utilisateurs,
                        UtilisateurAuthentifie authentifie) {
        this.carte = carte;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
    }

    public List<CarteVergerResponse> lister(String debut, String fin) {
        ObjectId scope = proprietaireAutorise();
        Periode p = periode(debut, fin);
        return carte.chercher(scope, null, p.debut(), p.fin(), p.maintenant()).stream()
                .map(v -> reponse(v, scope != null)).toList();
    }

    /**
     * Projection publique : aucun appel a {@link #proprietaireAutorise()}, aucun
     * filtre par utilisateur, aucun champ de propriete. Meme un jeton valide ne
     * peut pas influencer cette reponse (voir CarteSecurityFilter).
     */
    public List<CarteVergerPublicResponse> listerPublic() {
        Periode p = periode(null, null);
        return carte.chercher(null, null, p.debut(), p.fin(), p.maintenant()).stream()
                .map(this::reponsePublique)
                .toList();
    }

    private CarteVergerPublicResponse reponsePublique(CarteVergerDonnees v) {
        CarteVergerDonnees.Rendement r = v.rendement();
        CarteVergerPublicResponse.RendementPublic rendement = r == null ? null
                : new CarteVergerPublicResponse.RendementPublic(
                        r.kgHa(), r.indication(), r.debut(), r.fin());
        return new CarteVergerPublicResponse(v.id(), v.nom(), v.variete(),
                new CarteVergerPublicResponse.Localisation(v.longitude(), v.latitude()),
                v.statut(), v.maturite(), rendement);
    }

    public CarteVergerDonnees.Rendement rendement(String id, String debut, String fin) {
        ObjectId scope = proprietaireAutorise();
        if (!ObjectId.isValid(id)) throw erreur(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        Periode p = periode(debut, fin);
        return carte.chercher(scope, new ObjectId(id), p.debut(), p.fin(), p.maintenant()).stream()
                .findFirst().orElseThrow(() -> erreur(HttpStatus.NOT_FOUND, "Verger introuvable")).rendement();
    }

    /** Null uniquement pour un role explicitement autorise a lire tous les vergers. */
    private ObjectId proprietaireAutorise() {
        if (!authentifie.aLeRole("ADMIN") && !authentifie.aLeRole("RESPONSABLE_COLLECTE")
                && !authentifie.aLeRole("AGRICULTEUR")) {
            throw erreur(HttpStatus.FORBIDDEN, "Acces a la carte privee interdit");
        }
        ObjectId acteur = authentifie.identifiant(utilisateurs);
        if (acteur == null) throw erreur(HttpStatus.FORBIDDEN, "Utilisateur introuvable");
        if (authentifie.aLeRole("ADMIN") || authentifie.aLeRole("RESPONSABLE_COLLECTE")) return null;
        return acteur;
    }

    private record Periode(Instant debut, Instant fin, Instant maintenant) {}

    private Periode periode(String debut, String fin) {
        Instant maintenant = Instant.now();
        if (debut == null && fin == null) {
            LocalDate premier = LocalDate.ofInstant(maintenant, ZoneOffset.UTC).withDayOfYear(1);
            return new Periode(premier.atStartOfDay().toInstant(ZoneOffset.UTC),
                    premier.plusYears(1).atStartOfDay().toInstant(ZoneOffset.UTC), maintenant);
        }
        if (debut == null || fin == null) throw erreur(HttpStatus.BAD_REQUEST, "Fournir debut et fin ensemble");
        try {
            Instant d = Instant.parse(debut), f = Instant.parse(fin);
            if (d.toEpochMilli() >= f.toEpochMilli()) throw erreur(HttpStatus.BAD_REQUEST, "Periode invalide : debut < fin");
            return new Periode(d, f, maintenant);
        } catch (DateTimeParseException | ArithmeticException e) {
            throw erreur(HttpStatus.BAD_REQUEST, "Dates ISO-8601 invalides");
        }
    }

    private CarteVergerResponse reponse(CarteVergerDonnees v, boolean proprietaire) {
        return new CarteVergerResponse(v.id(), v.nom(), v.superficieHa(), v.variete(),
                new CarteVergerResponse.Localisation(v.longitude(), v.latitude()), v.statut(),
                v.maturite(), v.sourceMaturite(), v.dateMaturite(), proprietaire, v.rendement());
    }

    private ResponseStatusException erreur(HttpStatus statut, String message) {
        return new ResponseStatusException(statut, message);
    }
}
