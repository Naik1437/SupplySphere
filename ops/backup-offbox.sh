#!/usr/bin/env bash
# Encrypted off-box backup of one environment's database. Run on the host (installed as /opt/supplysphere/bin/backup-offbox).
# Usage: backup-offbox <staging|production>
# Needs, in /opt/supplysphere/<target>.backup (mode 600, written by the host owner, never committed):
#   BACKUP_PASSPHRASE   long random passphrase kept somewhere other than this host
#   RCLONE_REMOTE       an rclone destination such as oci:supplysphere-backups (any remote the owner is entitled to use for free)
# The dump is encrypted before it leaves the host. A dump contains personal and commercial data: never upload it unencrypted
# and never to a public location (a public repository is not a backup target).
set -euo pipefail
[[ $# = 1 && "$1" =~ ^(staging|production)$ ]] || { echo 'Usage: backup-offbox <staging|production>' >&2; exit 64; }
target=$1
root=/opt/supplysphere
settings="$root/$target.backup"
[[ -f "$settings" ]] || { echo "Missing $settings" >&2; exit 66; }
[[ $(stat -c %a "$settings") = 600 ]] || { echo "$settings must be mode 600" >&2; exit 77; }
# shellcheck disable=SC1090
source "$settings"
: "${BACKUP_PASSPHRASE:?}" "${RCLONE_REMOTE:?}"
command -v rclone >/dev/null || { echo 'Install rclone and configure the remote first.' >&2; exit 69; }
dir=$(readlink -f "$root/$target/current")
files=(-f compose.yaml -f compose.production.yaml)
[[ $target = staging ]] && files+=(-f compose.staging.yaml)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
out="$root/$target/backups/offbox-$stamp.dump.gpg"
umask 077
cd "$dir"
docker compose --env-file "$root/$target.env" -p "supplysphere-$target" "${files[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$out" 3<<<"$BACKUP_PASSPHRASE"
[[ -s "$out" ]]
rclone copyto "$out" "$RCLONE_REMOTE/$target/$(basename "$out")"
# Keep the 7 newest encrypted copies on the host.
find "$root/$target/backups" -maxdepth 1 -name 'offbox-*.dump.gpg' -printf '%T@ %p\n' | sort -rn | tail -n +8 | cut -d' ' -f2- | xargs -r rm --
echo "Uploaded $(basename "$out")"
