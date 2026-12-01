#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — Non-Destructive Backup Verification Script
# Usage: ./infrastructure/scripts/verify-backup.sh <path_to_backup_file>
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"

# Source environment variables if .env exists
if [ -f "${INFRA_DIR}/.env" ]; then
    # shellcheck disable=SC1091
    set -a
    source "${INFRA_DIR}/.env"
    set +a
fi

if [ $# -lt 1 ]; then
    echo "[-] Error: Please specify the backup file to verify."
    echo "Usage: $0 /path/to/minicrm_backup_YYYYMMDD_HHMMSS.sql.gz[.enc]"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "[-] Error: Backup file '${BACKUP_FILE}' does not exist!"
    exit 1
fi

FILESIZE=$(stat -c%s "${BACKUP_FILE}" 2>/dev/null || stat -f%z "${BACKUP_FILE}" 2>/dev/null || wc -c < "${BACKUP_FILE}")
if [ "${FILESIZE}" -le 1024 ]; then
    echo "[-] Error: Backup file is too small (${FILESIZE} bytes). Possible corrupted or empty dump."
    exit 1
fi

echo "=================================================="
echo " Verifying Backup: ${BACKUP_FILE}"
echo " Size: ${FILESIZE} bytes"
echo " (This operation does NOT touch or modify any database)"
echo "=================================================="

# Check if file is encrypted
if [[ "${BACKUP_FILE}" == *.enc ]]; then
    if [ -z "${BACKUP_ENCRYPTION_KEY:-}" ]; then
        echo "[-] Error: File is encrypted (.enc) but BACKUP_ENCRYPTION_KEY is not set in .env or environment!"
        exit 1
    fi
    echo "[+] Testing AES-256 decryption key and gzip integrity..."
    if ! openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "${BACKUP_FILE}" -pass "pass:${BACKUP_ENCRYPTION_KEY}" | gzip -t; then
        echo "[-] FAILED: Decryption or gzip test failed. Key may be incorrect or archive is corrupt."
        exit 1
    fi
    
    echo "[+] Testing SQL header validity..."
    HEADER_SAMPLE=$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "${BACKUP_FILE}" -pass "pass:${BACKUP_ENCRYPTION_KEY}" | gzip -dc | head -n 25)
else
    echo "[+] Testing gzip archive integrity..."
    if ! gzip -t "${BACKUP_FILE}"; then
        echo "[-] FAILED: Gzip integrity check failed. Archive is corrupt."
        exit 1
    fi
    
    echo "[+] Testing SQL header validity..."
    HEADER_SAMPLE=$(gzip -dc "${BACKUP_FILE}" | head -n 25)
fi

if echo "${HEADER_SAMPLE}" | grep -q -i -E "PostgreSQL database dump|SET statement_timeout|CREATE TABLE|ALTER TABLE"; then
    echo "[+] Valid PostgreSQL dump signature detected."
else
    echo "[-] Warning: SQL header does not match expected PostgreSQL signature."
    exit 1
fi

echo "=================================================="
echo " [+] SUCCESS: Backup verification passed!"
echo " The backup is structurally valid, decryptable, and safe to restore."
echo "=================================================="

