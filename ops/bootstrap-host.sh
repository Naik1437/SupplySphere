#!/usr/bin/env bash
# One-time preparation of a fresh Ubuntu 22.04 or 24.04 host (x86-64 or ARM64) for SupplySphere releases.
# Run as root on the host: bash bootstrap-host.sh <staging|production> <public host name> "<ssh-ed25519 public key for GitHub Actions>"
# It installs Docker, creates an unprivileged deploy user whose SSH key can run only the release command, writes a fresh
# secret file outside any checkout, opens ports 22, 80 and 443, and installs the release scripts. It never prints a secret.
# It does not seed demo accounts and does not start the application; the first release does that through the deploy script.
set -euo pipefail
[[ $# = 3 && "$1" =~ ^(staging|production)$ ]] || { echo 'Usage: bootstrap-host.sh <staging|production> <host name> "<ssh public key>"' >&2; exit 64; }
target=$1
domain=$2
key=$3
[[ "$domain" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$ ]] || { echo 'The host name must be a public DNS name, not an IP address.' >&2; exit 64; }
[[ "$key" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [^[:cntrl:]]*)?$ ]] || { echo 'The deploy key must be a single ssh-ed25519 public key line.' >&2; exit 64; }
[[ $EUID = 0 ]] || { echo 'Run as root.' >&2; exit 64; }
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=/opt/supplysphere

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y --no-install-recommends docker.io docker-compose-v2 ufw openssl gnupg ca-certificates curl util-linux
systemctl enable --now docker

id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
# Docker group membership is root-equivalent on this host. That is why the key below can run one forced command only.
usermod -aG docker deploy
install -d -m 755 "$root" "$root/bin"
install -m 755 "$here/deploy-host.sh" "$root/bin/deploy"
install -m 755 "$here/deploy-ssh.sh" "$root/bin/deploy-ssh"
install -m 755 "$here/backup-offbox.sh" "$root/bin/backup-offbox"
install -d -m 750 -o deploy -g deploy "$root/$target" "$root/$target/releases" "$root/$target/backups"
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
printf 'command="%s/bin/deploy-ssh",restrict %s\n' "$root" "$key" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

envfile="$root/$target.env"
if [[ -e "$envfile" ]]; then
  echo "Existing $envfile preserved."
else
  umask 077
  {
    for name in POSTGRES_PASSWORD APP_DB_PASSWORD JWT_SECRET SERVICE_TOKEN SUPPLIER_WEBHOOK_SECRET; do
      printf '%s=%s\n' "$name" "$(openssl rand -hex 24)"
    done
    printf 'APP_DOMAIN=%s\n' "$domain"
    # Swagger UI follows the overlay defaults: on for staging rehearsals, off for production.
    if [[ $target = staging ]]; then printf 'ENABLE_DOCS=true\n'; else printf 'ENABLE_DOCS=false\n'; fi
  } > "$envfile"
  # No DEMO_PASSWORD on purpose: demo accounts are never seeded on a hosted environment.
  chown deploy:deploy "$envfile"
  echo "Created $envfile (mode 600). Secrets were generated on this host and were not displayed."
fi

ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
# Docker publishes ports around ufw; the Compose files publish only the gateway on 80 and 443.

echo
echo 'Host fingerprint to pin as DEPLOY_KNOWN_HOSTS (run from your own machine: ssh-keyscan -t ed25519 <host name>):'
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
echo "Next: point DNS for $domain at this host, open ports 80 and 443 in the cloud firewall, then run the release workflow."
