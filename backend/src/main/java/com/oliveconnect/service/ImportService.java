package com.oliveconnect.service;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.oliveconnect.dto.ImportLectureResult;
import com.oliveconnect.dto.ImportLectureResult.FichierLu;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** M9.1 : lecture des deux sources Extended JSON. Aucun acces en ecriture a la base. */
@Service
public class ImportService {
    private static final Logger log = LoggerFactory.getLogger(ImportService.class);
    private final ObjectMapper mapper;
    private final Path repertoire;

    public ImportService(ObjectMapper mapper,
                         @Value("${oliveconnect.imports.directory:../data/seed}") String repertoire) {
        // Ne pas modifier le mapper partage par les autres API.
        this.mapper = mapper.copy()
                .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
                .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
        this.repertoire = Path.of(repertoire).toAbsolutePath().normalize();
    }

    public ImportLectureResult lireSources() {
        Instant debut = Instant.now();
        FichierLu reference = lire("reference.json", List.of("vergers", "ressources", "pressoirs"));
        FichierLu dynamique = lire("dynamic.json", List.of("mesures_externes"));
        ImportLectureResult resultat = new ImportLectureResult(debut, List.of(reference, dynamique));
        log.info("M9 lecture terminee : {} documents lus, statut={}",
                resultat.totalDocuments(), resultat.reussi() ? "OK" : "ERREURS");
        return resultat;
    }

    private FichierLu lire(String nom, List<String> attendues) {
        Path chemin = repertoire.resolve(nom);
        // Jackson detecte UTF-8 et son BOM depuis un flux binaire.
        try (InputStream entree = Files.newInputStream(chemin)) {
            JsonNode racine = mapper.readTree(entree);
            if (racine == null || !racine.isObject()) {
                return echec(nom, "La racine JSON doit etre un objet");
            }
            Set<String> autorisees = Set.copyOf(attendues);
            var noms = racine.fieldNames();
            while (noms.hasNext()) {
                if (!autorisees.contains(noms.next())) {
                    return echec(nom, "Collection inconnue dans la racine");
                }
            }
            Map<String, List<JsonNode>> collections = new LinkedHashMap<>();
            for (String collection : attendues) {
                JsonNode tableau = racine.get(collection);
                if (tableau == null || !tableau.isArray()) {
                    return echec(nom, "Tableau obligatoire absent ou invalide : " + collection);
                }
                List<JsonNode> documents = new ArrayList<>();
                // Conserver les valeurs brutes : la validation par document vient en M9.2.
                tableau.forEach(documents::add);
                collections.put(collection, List.copyOf(documents));
            }
            FichierLu resultat = new FichierLu(nom, collections, null);
            log.info("M9 lecture {} : {} documents", nom, resultat.nombreDocuments());
            return resultat;
        } catch (JsonProcessingException ex) {
            // Ne jamais journaliser le contenu brut du fichier.
            return echec(nom, "JSON invalide (syntaxe, cle dupliquee ou contenu supplementaire)");
        } catch (IOException | SecurityException ex) {
            return echec(nom, "Fichier absent, inaccessible ou illisible");
        }
    }

    private FichierLu echec(String nom, String erreur) {
        log.warn("M9 lecture {} : {}", nom, erreur);
        return new FichierLu(nom, Map.of(), erreur);
    }
}
