package com.oliveconnect.controller;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/public")
public class HealthController {

    @GetMapping("/health")
    @SecurityRequirements
    public Map<String, String> health() {
        return Map.of("status", "UP", "service", "oliveconnect-backend");
    }
}