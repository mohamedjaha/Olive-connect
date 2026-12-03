# OliveConnect — image backend (J2, rôle C — Auto/Qualité)
#
# Build multi-étapes : Maven et le JDK ne sont jamais installés sur la VM,
# tout se passe dans des conteneurs. Contexte de build = racine du dépôt.

# ---------- Étape 1 : compilation Maven ----------
FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /src
COPY backend/pom.xml .
# Cache des dépendances : couche stable tant que le pom ne change pas.
RUN mvn -q dependency:go-offline || true

COPY backend/src ./src
RUN mvn -q package -DskipTests

# ---------- Étape 2 : exécution (JRE seul, image légère) ----------
FROM eclipse-temurin:21-jre-alpine

WORKDIR /app
COPY --from=build /src/target/*.jar app.jar

# Utilisateur non-root.
RUN addgroup -S spring && adduser -S spring -G spring
USER spring

EXPOSE 8081

# Santé lue par le healthcheck du compose.
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD wget -q --spider http://localhost:8081/actuator/health || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
