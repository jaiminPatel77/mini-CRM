#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — Enterprise Safe & Encrypted Database Backup Script
# Usage: ./infrastructure/scripts/backup.sh
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${INFRA_DIR}/backups"

# Ensure backup directory exists with restricted permissions (owner read/write/exec only)
mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

# Source environment variables if .env exists
if [ -f "${INFRA_DIR}/.env" ]; then
    # shellcheck disable=SC1091
    set -a
    source "${INFRA_DIR}/.env"
    set +a
fi

TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"
TARGET_DB="${POSTGRES_DB:-minicrm_db}"
TARGET_USER="${POSTGRES_USER:-minicrm_user}"

echo "=================================================="
echo " Starting Mini CRM PostgreSQL Database Backup"
echo " Timestamp:   ${TIMESTAMP}"
echo " Database:    ${TARGET_DB}"
echo "=================================================="

# Check if Docker compose postgres container is running
if ! docker compose -f "${INFRA_DIR}/docker-compose.yml" ps postgres | grep -q "Up"; then
    echo "[-] Error: postgres container is not running!"
    exit 1
fi

if [ -n "${BACKUP_ENCRYPTION_KEY:-}" ]; then
    BACKUP_FILE="${BACKUP_DIR}/minicrm_backup_${TIMESTAMP}.sql.gz.enc"
    echo "[+] AES-256 encryption ENABLED."
    echo "[+] Dumping, compressing, and encrypting database..."
    
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres \
        pg_dump -U "${TARGET_USER}" "${TARGET_DB}" \
        | gzip -9 \
        | openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -out "${BACKUP_FILE}" -pass "pass:${BACKUP_ENCRYPTION_KEY}"
else
    BACKUP_FILE="${BACKUP_DIR}/minicrm_backup_${TIMESTAMP}.sql.gz"
    echo "[!] Notice: BACKUP_ENCRYPTION_KEY not set in .env. Creating standard compressed backup."
    echo "[+] Dumping and compressing database..."
    
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres \
        pg_dump -U "${TARGET_USER}" "${TARGET_DB}" \
        | gzip -9 > "${BACKUP_FILE}"
fi

# Set restrictive permissions on the generated backup file (rw-------)
chmod 600 "${BACKUP_FILE}"

# Verify backup size
FILESIZE=$(stat -c%s "${BACKUP_FILE}" 2>/dev/null || stat -f%z "${BACKUP_FILE}" 2>/dev/null || wc -c < "${BACKUP_FILE}")

if [ "${FILESIZE}" -gt 1024 ]; then
    echo "[+] Backup SUCCESSFUL! File size: ${FILESIZE} bytes."
else
    echo "[-] Warning: Backup file is suspiciously small (${FILESIZE} bytes). Please inspect ${BACKUP_FILE}."
    exit 1
fi

# Rotate local backups: keep only last 14 daily backups to preserve disk space on Oracle Cloud
echo "[+] Cleaning up local backups older than 14 days..."
find "${BACKUP_DIR}" \( -name "minicrm_backup_*.sql.gz" -o -name "minicrm_backup_*.sql.gz.enc" \) -type f -mtime +14 -exec rm -f {} + || true

echo "=================================================="
echo " Backup created: ${BACKUP_FILE}"
echo " File Permissions: 600 (owner only)"
echo ""
echo " To transfer this backup off-server to your Windows machine via SCP:"
echo "   scp -i /path/to/oracle_key.key ubuntu@<ORACLE_VM_IP>:${BACKUP_FILE} C:\\Users\\TusharQA\\Backups\\"
echo "=================================================="
