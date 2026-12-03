package com.oliveconnect.config;

import com.oliveconnect.service.ImportOrchestrationService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(prefix = "oliveconnect.imports", name = "enabled", havingValue = "true")
public class ImportConfig {
    private final ImportOrchestrationService imports;
    public ImportConfig(ImportOrchestrationService imports) { this.imports = imports; }
    @Scheduled(fixedDelayString = "${oliveconnect.imports.interval-ms:300000}",
               initialDelayString = "${oliveconnect.imports.initial-delay-ms:0}")
    public void lecturePeriodique() { imports.importer(); }
}
