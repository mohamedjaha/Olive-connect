package com.oliveconnect.controller;

import com.oliveconnect.model.Pressoir;
import com.oliveconnect.service.PressoirService;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/api/pressoirs")
public class PressoirController {
    private final PressoirService service;
    public PressoirController(PressoirService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_COLLECTE', 'RESPONSABLE_PRESSOIR')")
    public List<PressoirResponse> lister() { return service.lister().stream().map(this::reponse).toList(); }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_COLLECTE', 'RESPONSABLE_PRESSOIR')")
    public PressoirResponse consulter(@PathVariable("id") String id) { return reponse(service.consulter(objectId(id))); }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public PressoirResponse creer(@RequestBody PressoirRequest r) {
        return reponse(service.creer(r.nom(), point(r.localisation()), r.capaciteTotaleKg(), ids(r.responsablesIds())));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public PressoirResponse modifier(@PathVariable("id") String id, @RequestBody PressoirRequest r) {
        return reponse(service.modifier(objectId(id), r.nom(), point(r.localisation()), r.capaciteTotaleKg(), ids(r.responsablesIds())));
    }

    @PatchMapping("/{id}/capacite")
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_PRESSOIR')")
    public PressoirResponse modifierCapacite(@PathVariable("id") String id, @RequestBody CapaciteRequest r) {
        return reponse(service.modifierCapacite(objectId(id), r.capaciteTotaleKg()));
    }

    @GetMapping("/{id}/capacite")
    @PreAuthorize("hasAnyRole('ADMIN', 'RESPONSABLE_COLLECTE', 'RESPONSABLE_PRESSOIR')")
    public CapaciteResponse capacite(@PathVariable("id") String id) {
        PressoirResponse p = reponse(service.consulter(objectId(id)));
        return new CapaciteResponse(p.id(), p.capaciteTotaleKg(), p.capaciteDisponibleKg());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id) { service.supprimer(objectId(id)); }

    private PressoirResponse reponse(Pressoir p) {
        return new PressoirResponse(p.getId().toHexString(), p.getNom(),
                new Localisation(p.getLocalisation().getX(), p.getLocalisation().getY()),
                p.getCapaciteTotaleKg(), service.capaciteDisponibleKg(p.getId()),
                p.getResponsablesIds().stream().map(ObjectId::toHexString).toList());
    }
    private static ObjectId objectId(String s) {
        if (s == null || !ObjectId.isValid(s)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant invalide");
        return new ObjectId(s);
    }
    private static List<ObjectId> ids(List<String> liste) {
        return liste == null ? null : liste.stream().map(PressoirController::objectId).toList();
    }
    private static GeoJsonPoint point(Localisation p) {
        if (p == null || p.longitude() == null || p.latitude() == null || !Double.isFinite(p.longitude())
                || !Double.isFinite(p.latitude()) || Math.abs(p.longitude()) > 180 || Math.abs(p.latitude()) > 90)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coordonnees invalides");
        return new GeoJsonPoint(p.longitude(), p.latitude());
    }
    public record Localisation(Double longitude, Double latitude) {}
    public record PressoirRequest(String nom, Localisation localisation, Double capaciteTotaleKg, List<String> responsablesIds) {}
    public record CapaciteRequest(Double capaciteTotaleKg) {}
    public record PressoirResponse(String id, String nom, Localisation localisation, Double capaciteTotaleKg,
                                  double capaciteDisponibleKg, List<String> responsablesIds) {}
    public record CapaciteResponse(String pressoirId, Double capaciteTotaleKg, double capaciteDisponibleKg) {}
}
