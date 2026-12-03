#!/usr/bin/env bash
# Install as /opt/supplysphere/bin/deploy on an authorized dedicated host.
set -euo pipefail
[[ $# = 1 && "$1" =~ ^[0-9a-f]{40}$ ]]
sha=$1
root=/opt/supplysphere
exec 9>"$root/release.lock"
flock -n 9
release="$root/releases/$sha"
mkdir -p "$release"
tar --extract --no-same-owner --no-same-permissions --directory "$release"
cd "$release"
compose=(docker compose --env-file "$root/runtime.env" -p supplysphere -f compose.yaml -f compose.production.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" build
"${compose[@]}" up -d --wait db redis
mkdir -p "$root/backups"
umask 077
"${compose[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$root/backups/pre-$sha-$(date +%s).dump"
"${compose[@]}" run --rm --no-deps migrate
"${compose[@]}" up -d --wait --no-build
ln -sfn "$release" "$root/current"
printf '%s\n' "$sha" > "$root/current-sha"
