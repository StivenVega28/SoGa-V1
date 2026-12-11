#!/usr/bin/env bash
# Respaldo comprimido de MySQL usando el contenedor de producción.
# Uso: ./scripts/backup-db.sh
# Cron sugerido (2:00 a. m.):
#   0 2 * * * cd /opt/soga && ./scripts/backup-db.sh >> /var/log/soga-backup.log 2>&1
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/soga-$STAMP.sql.gz"

docker compose -f "$COMPOSE_FILE" exec -T mysql sh -c \
  'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE"' \
  | gzip > "$FILE"

find "$BACKUP_DIR" -name 'soga-*.sql.gz' -type f -mtime +"$RETENTION_DAYS" -delete

echo "Backup creado: $FILE"
