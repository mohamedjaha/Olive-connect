#!/bin/bash
# OliveConnect — restauration MongoDB (rôle A — Infra)
#
# Usage :
#   ./restauration.sh                      -> restaure la DERNIÈRE sauvegarde
#   ./restauration.sh sauvegarde-XXXX.archive -> restaure une archive précise
#
# --drop : les collections restaurées écrasent les existantes (état exact
# de la sauvegarde, jamais un mélange). Les collections absentes de
# l'archive sont conservées.

set -euo pipefail

REPERTOIRE="/opt/oliveconnect/backups"
CONTENEUR="oliveconnect-mongo"

FICHIER="${1:-}"
if [ -z "$FICHIER" ]; then
  FICHIER="$(ls -1t "$REPERTOIRE"/sauvegarde-*.archive | head -1)"
elif [ ! -f "$FICHIER" ] && [ -f "$REPERTOIRE/$FICHIER" ]; then
  FICHIER="$REPERTOIRE/$FICHIER"
fi

if [ ! -f "$FICHIER" ]; then
  echo "ERREUR : aucune sauvegarde trouvée" >&2
  exit 1
fi

echo "Restauration depuis : $FICHIER"
docker exec -i "$CONTENEUR" mongorestore --archive --gzip --drop < "$FICHIER"
echo "$(date '+%F %T') Restauration OK depuis $FICHIER"
