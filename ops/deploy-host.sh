#!/usr/bin/env bash
# Install as /opt/supplysphere/bin/deploy on an authorized dedicated host. Usage: deploy <40-char sha> <staging|production>
# Expects /opt/supplysphere/<target>.env (mode 600, outside the checkout) containing APP_DOMAIN and the generated secrets.
set -euo pipefail
[[ $# = 2 && "$1" =~ ^[0-9a-f]{40}$ && "$2" =~ ^(staging|production)$ ]]
sha=$1
target=$2
# Staging and production use separate directories, env files, Compose projects and volumes, even on one host.
root=/opt/supplysphere
env_root="$root/$target"
exec 9>"$env_root/release.lock"
flock -n 9
release="$env_root/releases/$sha"
mkdir -p "$release"
tar --extract --no-same-owner --no-same-permissions --directory "$release"
cd "$release"
files=(-f compose.yaml -f compose.production.yaml)
[[ $target = staging ]] && files+=(-f compose.staging.yaml)
compose=(docker compose --env-file "$root/$target.env" -p "supplysphere-$target" "${files[@]}")
"${compose[@]}" config --quiet
"${compose[@]}" build
"${compose[@]}" up -d --wait db redis
mkdir -p "$env_root/backups"
umask 077
"${compose[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$env_root/backups/pre-$sha-$(date +%s).dump"
"${compose[@]}" run --rm --no-deps migrate
"${compose[@]}" up -d --wait --no-build
ln -sfn "$release" "$env_root/current"
printf '%s\n' "$sha" > "$env_root/current-sha"
