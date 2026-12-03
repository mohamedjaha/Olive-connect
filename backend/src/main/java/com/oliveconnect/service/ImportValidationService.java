package com.oliveconnect.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.oliveconnect.dto.ImportLectureResult;
import com.oliveconnect.dto.ImportValidationResult;
import com.oliveconnect.dto.ImportValidationResult.DocumentValide;
import com.oliveconnect.dto.ImportValidationResult.Erreur;
import com.oliveconnect.model.enums.CategorieRessource;
import com.oliveconnect.model.enums.EtatRessource;
import com.oliveconnect.model.enums.StatutVerger;
import com.oliveconnect.model.enums.TypeMesure;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** M9.2 : validation structurelle et metier locale, avant toute ecriture. */
@Service
public class ImportValidationService {
    private static final Logger log = LoggerFactory.getLogger(ImportValidationService.class);

    public ImportValidationResult valider(ImportLectureResult lecture) {
        List<DocumentValide> valides = new ArrayList<>();
        List<Erreur> erreurs = new ArrayList<>();
        for (var fichier : lecture.fichiers()) {
            if (!fichier.reussi()) {
                erreurs.add(new Erreur(fichier.nom(), null, 0, fichier.erreur()));
                continue;
            }
            for (var entree : fichier.collections().entrySet()) {
                Set<ObjectId> ids = new HashSet<>();
                int ligne = 0;
                for (JsonNode d : entree.getValue()) {
                    ligne++;
                    try {
                        exiger(d != null && d.isObject(), "Document : objet attendu");
                        ObjectId id = identifiant(d, "_id");
                        switch (entree.getKey()) {
                            case "vergers" -> verger(d);
                            case "ressources" -> ressource(d);
                            case "pressoirs" -> pressoir(d);
                            case "mesures_externes" -> mesure(d, lecture.dateLecture());
                            default -> throw new IllegalArgumentException("Collection inconnue");
                        }
                        exiger(ids.add(id), "_id duplique dans le fichier");
                        valides.add(new DocumentValide(fichier.nom(), entree.getKey(), ligne, d.deepCopy()));
                    } catch (IllegalArgumentException e) {
                        // Messages produits par nos regles, jamais le contenu brut du document.
                        erreurs.add(new Erreur(fichier.nom(), entree.getKey(), ligne, e.getMessage()));
                        log.warn("M9 validation {} / {} document {} : {}",
                                fichier.nom(), entree.getKey(), ligne, e.getMessage());
                    }
                }
            }
        }
        var resultat = new ImportValidationResult(lecture.dateLecture(), lecture.totalDocuments(), valides, erreurs);
        log.info("M9 validation terminee : {} lus, {} valides, {} rejetes, {} erreurs, statut={}",
                resultat.documentsLus(), valides.size(), resultat.documentsRejetes(), erreurs.size(),
                resultat.reussi() ? "OK" : "ERREURS");
        return resultat;
    }

    private void verger(JsonNode d) {
        texte(d, "nom"); texte(d, "variete");
        identifiant(d, "proprietaireId");
        exiger(nombre(d, "superficieHa") > 0, "superficieHa : doit etre > 0");
        enumeration(d, "statut", StatutVerger.class);
        point(d, "localisation");
        if (d.has("maturite")) pourcentage(d, "maturite");
    }

    private void ressource(JsonNode d) {
        texte(d, "nom");
        enumeration(d, "categorie", CategorieRessource.class);
        enumeration(d, "etat", EtatRessource.class);
        for (JsonNode c : tableau(d, "indisponibilites")) {
            exiger(c.isObject(), "indisponibilites : objet attendu");
            exiger(date(c, "debut").isBefore(date(c, "fin")), "indisponibilites : debut doit preceder fin");
        }
    }

    private void pressoir(JsonNode d) {
        texte(d, "nom"); point(d, "localisation");
        positifOuNul(d, "capaciteTotaleKg");
        Set<ObjectId> ids = new HashSet<>();
        for (JsonNode n : tableau(d, "responsablesIds")) {
            exiger(ids.add(oid(n, "responsablesIds")), "responsablesIds : doublon");
        }
        if (d.has("statut")) exiger(Set.of("OPERATIONNEL", "EN_MAINTENANCE", "FERME")
                .contains(texte(d, "statut")), "statut : valeur invalide");
    }

    private void mesure(JsonNode d, Instant maintenant) {
        texte(d, "source");
        TypeMesure type = enumeration(d, "type", TypeMesure.class);
        String unite = texte(d, "unite");
        double valeur = nombre(d, "valeur");
        Instant dateMesure = date(d, "dateMesure");
        exiger(!dateMesure.isAfter(maintenant), "dateMesure : date future");
        if (d.has("dateImport")) exiger(!date(d, "dateImport").isBefore(dateMesure), "dateImport : precede dateMesure");
        if (d.has("vergerId")) identifiant(d, "vergerId");
        if (d.has("pressoirId")) identifiant(d, "pressoirId");
        if (d.has("localisation")) point(d, "localisation");
        exiger(!(d.has("vergerId") && d.has("pressoirId")), "Rattachements verger et pressoir incompatibles");
        switch (type) {
            case TEMPERATURE -> { // Les temperatures negatives sont physiquement valides.
                exiger(unite.equals("\u00b0C"), "TEMPERATURE : unite attendue degre Celsius");
                meteo(d);
            }
            case HUMIDITE -> { exiger(unite.equals("%"), "HUMIDITE : unite attendue %"); pourcentage(d, "valeur"); meteo(d); }
            case PRECIPITATION -> { exiger(unite.equals("mm"), "PRECIPITATION : unite attendue mm"); exiger(valeur >= 0, "PRECIPITATION : valeur negative"); meteo(d); }
            case MATURITE -> { exiger(unite.equals("%"), "MATURITE : unite attendue %"); pourcentage(d, "valeur"); identifiant(d, "vergerId"); }
            case CAPACITE_PRESSOIR -> { exiger(unite.equals("kg"), "CAPACITE_PRESSOIR : unite attendue kg"); exiger(valeur >= 0, "CAPACITE_PRESSOIR : valeur negative"); identifiant(d, "pressoirId"); }
        }
    }

    private void meteo(JsonNode d) {
        point(d, "localisation");
        exiger(!d.has("pressoirId"), "Meteo : pressoirId interdit");
    }
    private void point(JsonNode d, String champ) {
        JsonNode p = d.path(champ);
        exiger(p.isObject() && "Point".equals(p.path("type").asText()), champ + " : GeoJSON Point requis");
        JsonNode c = tableau(p, "coordinates");
        exiger(c.size() == 2, champ + " : deux coordonnees requises");
        double lon = nombreBrut(c.get(0), "longitude"), lat = nombreBrut(c.get(1), "latitude");
        exiger(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90, champ + " : coordonnees hors limites");
    }
    private JsonNode tableau(JsonNode d, String champ) {
        JsonNode n = d.path(champ); exiger(n.isArray(), champ + " : tableau requis"); return n;
    }
    private String texte(JsonNode d, String champ) {
        JsonNode n = d.path(champ); exiger(n.isTextual() && !n.textValue().isBlank(), champ + " : texte obligatoire"); return n.textValue();
    }
    private ObjectId identifiant(JsonNode d, String champ) { return oid(d.path(champ), champ); }
    private ObjectId oid(JsonNode n, String champ) {
        exiger(n.isObject() && n.size() == 1 && n.path("$oid").isTextual()
                && ObjectId.isValid(n.path("$oid").asText()), champ + " : $oid invalide ou absent");
        return new ObjectId(n.path("$oid").asText());
    }
    private Instant date(JsonNode d, String champ) {
        JsonNode n = d.path(champ);
        exiger(n.isObject() && n.size() == 1 && n.path("$date").isTextual(), champ + " : $date ISO obligatoire");
        try { return Instant.parse(n.path("$date").asText()); }
        catch (DateTimeParseException e) { throw new IllegalArgumentException(champ + " : date ISO invalide"); }
    }
    private double nombre(JsonNode d, String champ) { return nombreBrut(d.path(champ), champ); }
    private double nombreBrut(JsonNode n, String champ) {
        exiger(n.isNumber() && Double.isFinite(n.doubleValue()), champ + " : nombre fini obligatoire"); return n.doubleValue();
    }
    private void positifOuNul(JsonNode d, String champ) { exiger(nombre(d, champ) >= 0, champ + " : valeur negative"); }
    private void pourcentage(JsonNode d, String champ) {
        double n = nombre(d, champ); exiger(n >= 0 && n <= 100, champ + " : pourcentage hors [0,100]");
    }
    private <E extends Enum<E>> E enumeration(JsonNode d, String champ, Class<E> type) {
        String s = texte(d, champ);
        try { return Enum.valueOf(type, s); }
        catch (IllegalArgumentException e) { throw new IllegalArgumentException(champ + " : valeur invalide"); }
    }
    private void exiger(boolean condition, String message) { if (!condition) throw new IllegalArgumentException(message); }
}
