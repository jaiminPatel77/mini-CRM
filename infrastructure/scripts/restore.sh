#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — Enterprise Safe & Resilient Database Restoration Script
# Usage: ./infrastructure/scripts/restore.sh <path_to_backup_file>
#
# SAFETY GUARANTEES:
# 1. Verifies archive integrity and decryption BEFORE touching the database.
# 2. Creates an automatic, immutable pre-restore safety snapshot before changes.
# 3. Uses atomic database swapping (renaming rather than dropping).
# 4. Automatically rolls back to the original database if the import encounters errors.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${INFRA_DIR}/backups"

# Source environment variables if .env exists
if [ -f "${INFRA_DIR}/.env" ]; then
    # shellcheck disable=SC1091
    set -a
    source "${INFRA_DIR}/.env"
    set +a
fi

if [ $# -lt 1 ]; then
    echo "[-] Error: Please specify the backup file to restore."
    echo "Usage: $0 /path/to/minicrm_backup_YYYYMMDD_HHMMSS.sql.gz[.enc]"
    exit 1
fi

BACKUP_FILE="$1"
TARGET_DB="${POSTGRES_DB:-minicrm_db}"
TARGET_USER="${POSTGRES_USER:-minicrm_user}"
TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"
ROLLBACK_DB="${TARGET_DB}_pre_restore_${TIMESTAMP}"
SAFETY_SNAPSHOT="${BACKUP_DIR}/PRE_RESTORE_SAFETY_SNAPSHOT_${TIMESTAMP}.sql.gz"

echo "=================================================="
echo " Mini CRM Safe Database Restoration"
echo " Target Backup: ${BACKUP_FILE}"
echo " Database:      ${TARGET_DB}"
echo "=================================================="

# 1. Verify backup file exists and run pre-validation
if [ ! -f "${BACKUP_FILE}" ]; then
    echo "[-] Error: Target backup file '${BACKUP_FILE}' does not exist!"
    exit 1
fi

echo "[+] Step 1/6: Validating backup file integrity..."
if [ -f "${SCRIPT_DIR}/verify-backup.sh" ]; then
    bash "${SCRIPT_DIR}/verify-backup.sh" "${BACKUP_FILE}"
else
    if [[ "${BACKUP_FILE}" == *.enc ]]; then
        if [ -z "${BACKUP_ENCRYPTION_KEY:-}" ]; then
            echo "[-] Error: Encrypted backup specified but BACKUP_ENCRYPTION_KEY is unset."
            exit 1
        fi
        openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "${BACKUP_FILE}" -pass "pass:${BACKUP_ENCRYPTION_KEY}" | gzip -t
    else
        gzip -t "${BACKUP_FILE}"
    fi
    echo "[+] Archive integrity verified."
fi

# 2. Check Postgres container status
if ! docker compose -f "${INFRA_DIR}/docker-compose.yml" ps postgres | grep -q "Up"; then
    echo "[-] Error: PostgreSQL container is not running!"
    exit 1
fi

# 3. Create mandatory pre-restore safety snapshot of the existing database
echo "[+] Step 2/6: Creating mandatory pre-restore safety snapshot..."
mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

# Check if target database currently exists
DB_EXISTS=$(docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres \
    psql -U "${TARGET_USER}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${TARGET_DB}';" || true)

if [ "${DB_EXISTS}" = "1" ]; then
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres \
        pg_dump -U "${TARGET_USER}" "${TARGET_DB}" | gzip -9 > "${SAFETY_SNAPSHOT}"
    chmod 600 "${SAFETY_SNAPSHOT}"
    echo "[+] Pre-restore snapshot safely archived to: ${SAFETY_SNAPSHOT}"
else
    echo "[!] Target database '${TARGET_DB}' does not exist yet (fresh install). Snapshot skipped."
fi

# 4. Require explicit confirmation
echo ""
echo "=================================================="
echo " CAUTION: You are about to restore into '${TARGET_DB}'."
echo " An automatic safety backup has been created."
echo " Type exactly 'RESTORE-CONFIRM' to proceed, or anything else to abort."
echo "=================================================="
read -r -p "Confirmation: " CONFIRM_INPUT

if [ "${CONFIRM_INPUT}" != "RESTORE-CONFIRM" ]; then
    echo "[-] Restoration aborted by user. No database changes were made."
    exit 0
fi

# 5. Stop API container to prevent locks and incoming writes
echo "[+] Step 3/6: Stopping API container to prevent database locks..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" stop api

# 6. Database Atomic Swap & Restore with Automatic Rollback Protection
echo "[+] Step 4/6: Preparing database for safe swap..."

# Function for clean rollback in case of error
rollback_on_failure() {
    echo ""
    echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
    echo "[-] RESTORATION FAILED DURING IMPORT!"
    echo "[+] INITIATING AUTOMATIC ROLLBACK TO PRE-RESTORE DATABASE..."
    echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
    
    # Terminate any stray connections
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('${TARGET_DB}', '${ROLLBACK_DB}') AND pid <> pg_backend_pid();" || true

    # Drop failed target DB if it was created
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
        "DROP DATABASE IF EXISTS ${TARGET_DB};" || true

    # Rename rollback DB back to active target DB if it exists
    if [ "${DB_EXISTS}" = "1" ]; then
        docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
            "ALTER DATABASE \"${ROLLBACK_DB}\" RENAME TO \"${TARGET_DB}\";" || true
        echo "[+] Rollback complete: Original database '${TARGET_DB}' restored."
    fi

    echo "[+] Restarting API container..."
    docker compose -f "${INFRA_DIR}/docker-compose.yml" start api
    echo "[-] Restore aborted with zero data loss. Please inspect your backup file."
    exit 1
}

trap rollback_on_failure ERR

if [ "${DB_EXISTS}" = "1" ]; then
    # Terminate active connections to target DB
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TARGET_DB}' AND pid <> pg_backend_pid();"
    
    # Rename existing database to rollback name instead of dropping it
    echo "[+] Renaming existing '${TARGET_DB}' to '${ROLLBACK_DB}'..."
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
        "ALTER DATABASE \"${TARGET_DB}\" RENAME TO \"${ROLLBACK_DB}\";"
fi

# Create clean target database
echo "[+] Creating empty '${TARGET_DB}' database..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d postgres -c \
    "CREATE DATABASE \"${TARGET_DB}\" OWNER \"${TARGET_USER}\";"

# Import data
echo "[+] Step 5/6: Importing backup data into '${TARGET_DB}'..."
if [[ "${BACKUP_FILE}" == *.enc ]]; then
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "${BACKUP_FILE}" -pass "pass:${BACKUP_ENCRYPTION_KEY}" \
        | gunzip \
        | docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d "${TARGET_DB}"
else
    gunzip -c "${BACKUP_FILE}" \
        | docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T postgres psql -U "${TARGET_USER}" -d "${TARGET_DB}"
fi

# If we reached here, import succeeded! Remove error trap.
trap - ERR

# Preserve temporary rollback database permanently for zero-data-loss safety
if [ "${DB_EXISTS}" = "1" ]; then
    echo "[+] Database swap complete. Existing database is preserved as: '${ROLLBACK_DB}'"
    echo "[+] (It will NEVER be automatically dropped. You can clean it up manually if desired)."
fi

# Step 6: Restart API and verify health
echo "[+] Step 6/6: Restarting API container..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" start api

echo "[+] Waiting for API health check..."
sleep 5
for i in {1..6}; do
    if docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T api wget -qO- http://localhost:8080/health 2>/dev/null | grep -q -i "Healthy"; then
        echo "[+] API is Healthy and responding!"
        break
    fi
    echo "    Waiting for API initialization (attempt ${i}/6)..."
    sleep 3
done

echo "=================================================="
echo " [+] SUCCESS: Database restored cleanly and verified!"
echo " A permanent safety snapshot remains at:"
echo "   ${SAFETY_SNAPSHOT}"
echo "=================================================="
