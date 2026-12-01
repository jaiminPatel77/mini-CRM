#!/usr/bin/env bash
# ==============================================================================
# Mini CRM — SSL Certificate Initialization & Let's Encrypt Automation
# Usage: ./infrastructure/scripts/init-ssl.sh [domain_name] [email]
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
SSL_LIVE_DIR="${INFRA_DIR}/ssl/live"
CERTBOT_WWW_DIR="${INFRA_DIR}/certbot/www"

# Source environment variables if .env exists
if [ -f "${INFRA_DIR}/.env" ]; then
    # shellcheck disable=SC1091
    set -a
    source "${INFRA_DIR}/.env"
    set +a
fi

DOMAIN="${1:-${DOMAIN_NAME:-}}"
EMAIL="${2:-${LETSENCRYPT_EMAIL:-}}"

if [ -z "${DOMAIN}" ] || [ -z "${EMAIL}" ]; then
    echo "[-] Error: Domain name and email are required."
    echo "Usage: $0 <domain_name> <email>"
    echo "Or define DOMAIN_NAME and LETSENCRYPT_EMAIL in infrastructure/.env"
    echo "Example: $0 api.example.com admin@example.com"
    exit 1
fi

echo "=================================================="
echo " Initializing SSL for Mini CRM"
echo " Domain:        ${DOMAIN}"
echo " Contact Email: ${EMAIL}"
echo " Webroot:       ${CERTBOT_WWW_DIR}"
echo "=================================================="

# Ensure directories exist with proper permissions
mkdir -p "${SSL_LIVE_DIR}"
mkdir -p "${CERTBOT_WWW_DIR}"
chmod 700 "${INFRA_DIR}/ssl"

# Pre-flight DNS check: ensure domain resolves
echo "[+] Step 1/4: Checking DNS resolution for ${DOMAIN}..."
if command -v getent >/dev/null 2>&1; then
    RESOLVED_IP=$(getent hosts "${DOMAIN}" | awk '{ print $1 }' | head -n 1 || true)
    if [ -n "${RESOLVED_IP}" ]; then
        echo "[+] Domain ${DOMAIN} resolves to IP: ${RESOLVED_IP}"
    else
        echo "[!] Warning: Domain ${DOMAIN} did not resolve via getent. Ensure your DNS A record points to this server IP before running Let's Encrypt."
    fi
fi

# Step 2: Create bootstrap self-signed certificate if no certificate exists
# Nginx requires a certificate to start its SSL server block
if [ ! -f "${SSL_LIVE_DIR}/fullchain.pem" ] || [ ! -f "${SSL_LIVE_DIR}/privkey.pem" ]; then
    echo "[+] Step 2/4: Generating bootstrap self-signed certificate for initial Nginx startup..."
    openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
        -keyout "${SSL_LIVE_DIR}/privkey.pem" \
        -out "${SSL_LIVE_DIR}/fullchain.pem" \
        -subj "/CN=${DOMAIN}"
    chmod 600 "${SSL_LIVE_DIR}/privkey.pem"
fi

# Step 3: Start Nginx to serve the HTTP-01 ACME challenge
echo "[+] Step 3/4: Starting Nginx..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" up -d nginx

# Step 4: Request Let's Encrypt certificate via Certbot container
echo "[+] Step 4/4: Requesting Let's Encrypt certificate from Certbot..."
docker run --rm \
    -v "${CERTBOT_WWW_DIR}:/var/www/certbot:rw" \
    -v "${INFRA_DIR}/ssl:/etc/letsencrypt:rw" \
    certbot/certbot certonly --webroot \
    -w /var/www/certbot \
    -d "${DOMAIN}" \
    --email "${EMAIL}" \
    --agree-tos \
    --no-eff-email \
    --force-renewal

# Link the issued certificates to live directory if Certbot created a subdirectory
if [ -d "${INFRA_DIR}/ssl/live/${DOMAIN}" ] && [ "${INFRA_DIR}/ssl/live/${DOMAIN}" != "${SSL_LIVE_DIR}" ]; then
    echo "[+] Linking verified Let's Encrypt certificates..."
    cp -f "${INFRA_DIR}/ssl/live/${DOMAIN}/fullchain.pem" "${SSL_LIVE_DIR}/fullchain.pem"
    cp -f "${INFRA_DIR}/ssl/live/${DOMAIN}/privkey.pem" "${SSL_LIVE_DIR}/privkey.pem"
    chmod 600 "${SSL_LIVE_DIR}/privkey.pem"
fi

# Reload Nginx with production certificates
echo "[+] Reloading Nginx with active SSL certificates..."
docker compose -f "${INFRA_DIR}/docker-compose.yml" exec -T nginx nginx -s reload

echo "=================================================="
echo " [+] SUCCESS: SSL is active and verified for https://${DOMAIN}!"
echo ""
echo " Automated certificate renewal cron suggestion:"
echo " 0 3 1 * * docker run --rm -v ${CERTBOT_WWW_DIR}:/var/www/certbot:rw -v ${INFRA_DIR}/ssl:/etc/letsencrypt:rw certbot/certbot renew --quiet && docker compose -f ${INFRA_DIR}/docker-compose.yml exec -T nginx nginx -s reload"
echo "=================================================="
