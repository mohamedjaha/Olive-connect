# OliveConnect — configuration commune aux deux blocs HTTPS
# (oliveconnect.cloud et l'ancien domaine Azure). Inclus par default.conf.

ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 1d;

# ---------- En-têtes de sécurité ----------
add_header X-Frame-Options DENY always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
# CSP : React + Leaflet/Mapbox + polices locales. 'unsafe-inline' sur les
# styles : Tailwind injecte des styles à l'exécution. Le bouton Google
# (Google Identity Services) charge accounts.google.com (script + iframe).
# COOP permissive : obligatoire pour que la popup Google Identity
# Services puisse renvoyer le jeton via window.postMessage.
add_header Cross-Origin-Opener-Policy "same-origin-allow-popups" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://api.mapbox.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://api.mapbox.com https://events.mapbox.com; frame-src https://accounts.google.com; worker-src 'self' blob:;" always;

# ---------- Fichiers du front (build Vite) ----------
root  /var/www/oliveconnect;
index index.html;

# Assets fingerprintés : cache immuable d'un an.
location /assets/ {
    try_files $uri =404;
    add_header Cache-Control "public, max-age=31536000, immutable";
}

# Fallback SPA : toute route React renvoie index.html.
location / {
    try_files $uri $uri/ /index.html;
}

# ---------- API publique : cachée 30 s ----------
location /api/public/ {
    limit_req zone=api burst=40 nodelay;

    proxy_pass http://backend:8081;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    proxy_cache api_public;
    proxy_cache_valid 200 30s;
    proxy_cache_valid 404 10s;
    proxy_cache_use_stale error timeout updating;
    add_header X-Cache-Status $upstream_cache_status;
}

# ---------- API privée : pas de cache ----------
location /api/ {
    limit_req zone=api burst=40 nodelay;

    proxy_pass http://backend:8081;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    proxy_read_timeout 60s;
    # Jamais de cache sur les données privées.
    add_header Cache-Control "no-store";
}

# ---------- Santé du backend (pour les scripts d'exploitation) ----------
location = /actuator/health {
    proxy_pass http://backend:8081/actuator/health;
    access_log off;
}
