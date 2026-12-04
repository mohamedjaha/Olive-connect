# OliveConnect — image nginx (J2, rôle B — Web)
#
# Deux étapes : build du front avec Node, puis nginx:alpine qui sert le dist/
# et reverse-proxy l'API. Contexte de build = racine du dépôt.

# ---------- Étape 1 : build du front ----------
FROM node:22-alpine AS front

WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --legacy-peer-deps

COPY frontend/ .

# Variables figées au build (contrat §6.3) — surchargées par --build-arg.
ARG VITE_API_URL=/api
ARG VITE_AUTH_MODE=oidc
ARG VITE_ENABLE_MOCKS=false
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_MAPBOX_TOKEN
ENV VITE_API_URL=$VITE_API_URL \
    VITE_AUTH_MODE=$VITE_AUTH_MODE \
    VITE_ENABLE_MOCKS=$VITE_ENABLE_MOCKS \
    VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID \
    VITE_MAPBOX_TOKEN=$VITE_MAPBOX_TOKEN

RUN npm run build

# ---------- Étape 2 : nginx ----------
FROM nginx:1.27-alpine

COPY docker/nginx/nginx.conf      /etc/nginx/nginx.conf
COPY docker/nginx/default.conf    /etc/nginx/conf.d/default.conf
COPY docker/nginx/site-commun.inc /etc/nginx/conf.d/site-commun.inc
COPY --from=front /app/dist      /var/www/oliveconnect

EXPOSE 80 443

# Healthcheck : via le port interne 8080 (sert le contenu sans redirection,
# contrairement au port 80 qui renvoie en HTTPS).
HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD wget -q --spider http://localhost:8080/ || exit 1
