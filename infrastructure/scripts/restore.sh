#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — Safe PostgreSQL Database Restoration Script
# Usage: ./infrastructure/scripts/restore.sh <path_to_backup_file.sql.gz>
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"

if [ $# -lt 1 ]; then
    echo "[-] Error: Please specify the backup file to restore."
    echo "Usage: $0 /path/to/minicrm_backup_YYYYMMDD_HHMMSS.sql.gz"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "[-] Error: Backup file '${BACKUP_FILE}' does not exist!"
    exit 1
fi

echo "=================================================="
echo " CAUTION: Mini CRM Database Restore"
echo " Target Backup: ${BACKUP_FILE}"
echo " THIS WILL OVERWRITE CURRENT DATA IN 'minicrm_db'!"
echo "=================================================="

read -p "Are you sure you want to proceed with restore? (yes/no): " CONFIRM
if [ "${CONFIRM}" != "yes" ]; then
    echo "[-] Restoration cancelled by user."
    exit 0
fi

# Stop API to avoid active transactions or lock contention during restore
echo "[+] Stopping API container to prevent database locks..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" stop api

echo "[+] Terminating existing database connections and restoring..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${POSTGRES_USER:-minicrm_user}" -d postgres -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${POSTGRES_DB:-minicrm_db}' AND pid <> pg_backend_pid();"

# Recreate clean database
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${POSTGRES_USER:-minicrm_user}" -d postgres -c \
    "DROP DATABASE IF EXISTS ${POSTGRES_DB:-minicrm_db};"
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${POSTGRES_USER:-minicrm_user}" -d postgres -c \
    "CREATE DATABASE ${POSTGRES_DB:-minicrm_db} OWNER ${POSTGRES_USER:-minicrm_user};"

# Restore from compressed sql
echo "[+] Importing database dump..."
gunzip -c "${BACKUP_FILE}" | docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${POSTGRES_USER:-minicrm_user}" -d "${POSTGRES_DB:-minicrm_db}"

# Restart API
echo "[+] Restarting API container..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" start api

# Wait for health
echo "[+] Waiting for API health check..."
sleep 5
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T api wget -qO- http://localhost:8080/health || echo "API is starting..."

echo "=================================================="
echo " Restore completed successfully!"
echo "=================================================="
