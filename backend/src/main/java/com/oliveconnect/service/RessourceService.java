package com.oliveconnect.service;

import com.oliveconnect.dto.CreneauDto;
import com.oliveconnect.dto.RessourceRequest;
import com.oliveconnect.dto.RessourceUpdateRequest;
import com.oliveconnect.model.Creneau;
import com.oliveconnect.model.Ressource;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.model.enums.StatutAffectation;
import com.oliveconnect.repository.AffectationRepository;
import com.oliveconnect.repository.RessourceRepository;
import com.oliveconnect.repository.UtilisateurRepository;
import com.oliveconnect.security.UtilisateurAuthentifie;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Gestion des ressources mobilisables (F3.1, M6 Sof #3 et Jahha #1).
 * <p>
 * Quatre categories : OUVRIER, TRACTEUR, BENNE, MATERIEL. La disponibilite
 * est derivee de l'etat, des indisponibilites imbriquees et des affectations
 * actives ; aucune colonne "disponible" n'est persistee (regle UML V3).
 */
@Service
public class RessourceService {

    private final RessourceRepository ressources;
    private final AffectationRepository affectations;
    private final UtilisateurRepository utilisateurs;
    private final UtilisateurAuthentifie authentifie;

    public RessourceService(RessourceRepository ressources,
                            AffectationRepository affectations,
                            UtilisateurRepository utilisateurs,
                            UtilisateurAuthentifie authentifie) {
        this.ressources = ressources;
        this.affectations = affectations;
        this.utilisateurs = utilisateurs;
        this.authentifie = authentifie;
    }

    public Ressource creer(RessourceRequest request) {
        exigerGestionnaire();
        if (request == null || request.getNom() == null || request.getNom().isBlank()
                || request.getCategorie() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Nom et categorie obligatoires");
        }
        Ressource ressource = Ressource.builder()
                .nom(request.getNom().trim())
                .categorie(request.getCategorie())
                .etat(request.getEtat() == null ? EtatRessource.OPERATIONNELLE : request.getEtat())
                .indisponibilites(creneaux(request.getIndisponibilites()))
                .build();
        return ressources.insert(ressource);
    }

    public List<Ressource> lister(CategorieRessource categorie, EtatRessource etat, Boolean disponible) {
        exigerLecteur();
        List<Ressource> resultat;
        if (categorie != null && etat != null) {
            resultat = ressources.findByCategorieAndEtat(categorie, etat);
        } else if (categorie != null) {
            resultat = ressources.findByCategorie(categorie);
        } else if (etat != null) {
            resultat = ressources.findByEtat(etat);
        } else {
            resultat = ressources.findAll();
        }
        if (disponible != null) {
            resultat = resultat.stream()
                    .filter(r -> estDisponibleMaintenant(r) == disponible)
                    .toList();
        }
        return resultat;
    }

    public Ressource consulter(ObjectId ressourceId) {
        exigerLecteur();
        return charger(ressourceId);
    }

    public Ressource modifier(ObjectId ressourceId, RessourceUpdateRequest request) {
        exigerGestionnaire();
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Corps de requete obligatoire");
        }
        Ressource ressource = charger(ressourceId);
        if (request.getEtat() != null) {
            ressource.setEtat(request.getEtat());
        }
        if (request.getIndisponibilites() != null) {
            ressource.setIndisponibilites(creneaux(request.getIndisponibilites()));
        }
        // @Version : ecriture rejetee si une autre requete a modifie la ressource.
        return ressources.save(ressource);
    }

    public void supprimer(ObjectId ressourceId) {
        exigerGestionnaire();
        Ressource ressource = charger(ressourceId);
        List<StatutAffectation> actifs = List.of(StatutAffectation.RESERVEE, StatutAffectation.EN_COURS);
        if (!affectations.findByRessourceIdAndStatutIn(ressource.getId(), actifs).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ressource encore affectee a une tournee active");
        }
        ressources.delete(ressource);
    }

    /** Disponibilite a l'instant present, a la precision BSON (milliseconde). */
    public boolean estDisponibleMaintenant(Ressource ressource) {
        Instant maintenant = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        return disponibleSur(ressource, maintenant, maintenant.plusMillis(1));
    }

    /** Disponibilite sur un intervalle semi-ouvert [debut, fin). */
    public boolean estDisponible(ObjectId id, Instant debut, Instant fin) {
        exigerLecteur();
        verifierPeriode(debut, fin);
        return disponibleSur(charger(id), debut, fin);
    }

    private boolean disponibleSur(Ressource ressource, Instant debut, Instant fin) {
        if (ressource.getEtat() != EtatRessource.OPERATIONNELLE) {
            return false;
        }
        if (ressource.getIndisponibilites() != null) {
            for (Creneau c : ressource.getIndisponibilites()) {
                // Une ancienne indisponibilite malformee ne doit pas annoncer une ressource libre.
                if (c == null || c.getDebut() == null || c.getFin() == null
                        || !c.getDebut().isBefore(c.getFin())) {
                    return false;
                }
                if (c.getDebut().isBefore(fin) && debut.isBefore(c.getFin())) {
                    return false;
                }
            }
        }
        return !affectations.existeChevauchement(ressource.getId(), debut, fin);
    }

    private Ressource charger(ObjectId ressourceId) {
        if (ressourceId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        }
        return ressources.findById(ressourceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Ressource introuvable"));
    }

    private List<Creneau> creneaux(List<CreneauDto> dto) {
        if (dto == null) {
            return List.of();
        }
        return dto.stream().map(c -> {
            if (c == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Creneau invalide");
            }
            Instant debut = instant(c.getDebut(), "debut");
            Instant fin = instant(c.getFin(), "fin");
            verifierPeriode(debut, fin);
            return Creneau.builder().debut(debut).fin(fin).build();
        }).toList();
    }

    private static void verifierPeriode(Instant debut, Instant fin) {
        if (debut == null || fin == null || !debut.isBefore(fin)
                || !debut.equals(debut.truncatedTo(ChronoUnit.MILLIS))
                || !fin.equals(fin.truncatedTo(ChronoUnit.MILLIS))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Debut et fin valides, debut < fin, precision milliseconde maximale");
        }
    }

    /** Parse une date ISO-8601, a la precision BSON. */
    static Instant instant(String valeur, String champ) {
        if (valeur == null || valeur.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, champ + " obligatoire");
        }
        Instant date;
        try {
            date = Instant.parse(valeur);
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    champ + " invalide (format ISO-8601 attendu)");
        }
        if (!date.equals(date.truncatedTo(ChronoUnit.MILLIS))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    champ + " : precision milliseconde maximale");
        }
        return date;
    }

    private void exigerGestionnaire() {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("RESPONSABLE_LOGISTIQUE") && !authentifie.aLeRole("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Role responsable logistique ou admin requis");
        }
    }

    private void exigerLecteur() {
        authentifie.identifiant(utilisateurs);
        if (!authentifie.aLeRole("RESPONSABLE_LOGISTIQUE")
                && !authentifie.aLeRole("RESPONSABLE_COLLECTE")
                && !authentifie.aLeRole("CHEF_EQUIPE")
                && !authentifie.aLeRole("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Acces aux ressources interdit");
        }
    }
}
