#!/bin/bash
# OliveConnect — sauvegarde MongoDB (rôle A — Infra)
#
# Déclenché chaque soir par cron (voir scripts/cron-oliveconnect), avant
# l'arrêt automatique de la VM. Conserve les 7 dernières archives.
#
# Restauration : scripts/restauration.sh [fichier]

set -euo pipefail

REPERTOIRE="/opt/oliveconnect/backups"
CONTENEUR="oliveconnect-mongo"
CONSERVATION=7

mkdir -p "$REPERTOIRE"
HORODATAGE="$(date +%Y%m%d-%H%M%S)"
CIBLE="$REPERTOIRE/sauvegarde-$HORODATAGE.archive"

docker exec "$CONTENEUR" mongodump --archive --gzip --db oliveconnect > "$CIBLE"

# Rotation : garder les N dernières archives.
ls -1t "$REPERTOIRE"/sauvegarde-*.archive | tail -n +$((CONSERVATION + 1)) | xargs -r rm --

TAILLE="$(du -h "$CIBLE" | cut -f1)"
echo "$(date '+%F %T') Sauvegarde OK : $CIBLE ($TAILLE)"
