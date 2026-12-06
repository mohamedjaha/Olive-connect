package com.oliveconnect.controller;

import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(assignableTypes = {
        DemandeRecolteController.class, ReceptionController.class, TourneeController.class
})
public class CollecteErreurHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ProblemDetail> traiter(ResponseStatusException erreur) {
        return ResponseEntity.status(erreur.getStatusCode()).headers(erreur.getHeaders()).body(erreur.getBody());
    }
}
