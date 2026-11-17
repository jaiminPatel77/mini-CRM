#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — Automated PostgreSQL Database Backup Script
# Usage: ./infrastructure/scripts/backup.sh
# ==============================================================================

set -euo pipefail

# Determine script directory and project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${INFRA_DIR}/backups"

# Ensure backup directory exists
mkdir -p "${BACKUP_DIR}"

# Timestamp for unique backup file name
TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"
BACKUP_FILE="${BACKUP_DIR}/minicrm_backup_${TIMESTAMP}.sql.gz"

echo "=================================================="
echo " Starting Mini CRM PostgreSQL Database Backup"
echo " Timestamp: ${TIMESTAMP}"
echo " Destination: ${BACKUP_FILE}"
echo "=================================================="

# Check if Docker compose service is running
if ! docker compose -f "${INFRA_DIR}/docker-compose.yml" ps postgres | grep -q "Up"; then
    echo "[-] Error: postgres container is not running!"
    exit 1
fi

# Execute pg_dump inside container and compress with gzip
echo "[+] Dumping PostgreSQL database 'minicrm_db'..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres \
    pg_dump -U "${POSTGRES_USER:-minicrm_user}" "${POSTGRES_DB:-minicrm_db}" | gzip -9 > "${BACKUP_FILE}"

# Verify backup size
FILESIZE=$(stat -c%s "${BACKUP_FILE}" 2>/dev/null || stat -f%z "${BACKUP_FILE}" 2>/dev/null || wc -c < "${BACKUP_FILE}")

if [ "${FILESIZE}" -gt 1024 ]; then
    echo "[+] Backup SUCCESSFUL! File size: ${FILESIZE} bytes."
else
    echo "[-] Warning: Backup file is suspiciously small (${FILESIZE} bytes). Please inspect ${BACKUP_FILE}."
    exit 1
fi

# Rotate backups: keep only last 14 daily backups to preserve disk space on Oracle Cloud
echo "[+] Cleaning up backups older than 14 days..."
find "${BACKUP_DIR}" -name "minicrm_backup_*.sql.gz" -type f -mtime +14 -exec rm -f {} + || true

echo "=================================================="
echo " Backup complete: ${BACKUP_FILE}"
echo " Recommended: Copy this file off-server via SCP to your local machine:"
echo "   scp -i your_key.key ubuntu@<SERVER_IP>:${BACKUP_FILE} ."
echo "=================================================="
