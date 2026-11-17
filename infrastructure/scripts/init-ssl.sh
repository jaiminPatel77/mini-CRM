#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — SSL Certificate Initialization & Let's Encrypt Automation
# Usage: ./infrastructure/scripts/init-ssl.sh <your_domain_name> <your_email>
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
SSL_DIR="${INFRA_DIR}/ssl/live"

if [ $# -lt 2 ]; then
    echo "Usage: $0 <domain_name> <email>"
    echo "Example: $0 api.example.com admin@example.com"
    exit 1
fi

DOMAIN="$1"
EMAIL="$2"

echo "=================================================="
echo " Initializing SSL for Mini CRM: ${DOMAIN}"
echo " Contact Email: ${EMAIL}"
echo "=================================================="

mkdir -p "${SSL_DIR}"

# Step 1: Create dummy self-signed certificate if none exists so Nginx can boot
if [ ! -f "${SSL_DIR}/fullchain.pem" ]; then
    echo "[+] Creating bootstrap self-signed certificate for Nginx startup..."
    openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
        -keyout "${SSL_DIR}/privkey.pem" \
        -out "${SSL_DIR}/fullchain.pem" \
        -subj "/CN=localhost"
fi

# Step 2: Start Nginx
echo "[+] Starting Nginx with bootstrap certificate..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" up -d nginx

# Step 3: Request Let's Encrypt certificate via Certbot (webroot challenge)
echo "[+] Requesting Let's Encrypt certificate from Certbot..."
docker run --rm \
    -v "${INFRA_DIR}/certbot_web:/var/www/certbot" \
    -v "${INFRA_DIR}/ssl:/etc/letsencrypt" \
    certbot/certbot certonly --webroot \
    -w /var/www/certbot \
    -d "${DOMAIN}" \
    --email "${EMAIL}" \
    --agree-tos \
    --no-eff-email \
    --force-renewal

# Step 4: Link real certificates into live directory
if [ -d "${INFRA_DIR}/ssl/live/${DOMAIN}" ]; then
    echo "[+] Copying verified Let's Encrypt certificates to live directory..."
    cp "${INFRA_DIR}/ssl/live/${DOMAIN}/fullchain.pem" "${SSL_DIR}/fullchain.pem"
    cp "${INFRA_DIR}/ssl/live/${DOMAIN}/privkey.pem" "${SSL_DIR}/privkey.pem"

    echo "[+] Reloading Nginx with official certificates..."
    docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T nginx nginx -s reload
    echo "[+] SSL Configuration COMPLETE for https://${DOMAIN}!"
else
    echo "[-] Warning: Certbot did not create ${INFRA_DIR}/ssl/live/${DOMAIN}. Please verify DNS points to this server."
fi
