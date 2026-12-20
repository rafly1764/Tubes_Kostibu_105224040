#!/usr/bin/env bash
# Aturan Firewall Host (UFW) — Kosibu (sec-0.3)
# Kebijakan: Default Deny Incoming; hanya SSH (rate-limited), HTTP (redirect), dan HTTPS yang dibuka.
# Port internal 3000 (Next.js) dan 5432 (PostgreSQL) diblokir dari akses eksternal.

set -euo pipefail

sudo ufw --force reset
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Akses administrasi aman (rate-limited)
sudo ufw limit 22/tcp comment 'SSH admin rate-limited'

# Hanya titik masuk reverse proxy web (HTTP redirect + HTTPS TLS 1.2/1.3)
sudo ufw allow 80/tcp comment 'HTTP redirect to HTTPS'
sudo ufw allow 443/tcp comment 'HTTPS TLS 1.2/1.3 Kosibu'

# Penegasan penolakan port layanan internal dari jaringan eksternal
sudo ufw deny 3000/tcp comment 'Blokir akses langsung Next.js internal'
sudo ufw deny 5432/tcp comment 'Blokir akses langsung PostgreSQL internal'

sudo ufw --force enable
sudo ufw status verbose
