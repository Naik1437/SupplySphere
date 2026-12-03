#!/usr/bin/env bash
set -euo pipefail
: "${DEPLOY_KEY:?Configured existing host required}" "${DEPLOY_KNOWN_HOSTS:?Pin the host key}" "${DEPLOY_TARGET:?Set the deploy user and host}" "${DEPLOY_HEALTH_URL:?Set the public HTTPS origin}" "${DEPLOY_ENV:?Set staging or production}"
[[ "$DEPLOY_TARGET" =~ ^[a-zA-Z0-9_-]+@[a-zA-Z0-9.-]+$ ]]
[[ "$RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]]
[[ "$DEPLOY_ENV" =~ ^(staging|production)$ ]]
[[ "$DEPLOY_HEALTH_URL" =~ ^https://[a-zA-Z0-9.-]+$ ]]
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
printf '%s\n' "$DEPLOY_KEY" > "$dir/key"
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" > "$dir/known_hosts"
chmod 600 "$dir/key"
git archive "$RELEASE_SHA" | ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$dir/known_hosts" -i "$dir/key" "$DEPLOY_TARGET" "/opt/supplysphere/bin/deploy $RELEASE_SHA $DEPLOY_ENV"
curl --fail --max-time 15 --retry 3 "$DEPLOY_HEALTH_URL/api/v1/ready"
curl --fail --max-time 15 "$DEPLOY_HEALTH_URL/" >/dev/null
