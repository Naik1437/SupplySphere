#!/usr/bin/env bash
# Forced SSH command for the deploy key (installed as /opt/supplysphere/bin/deploy-ssh by bootstrap-host.sh).
# The key can do exactly one thing: run the release script with a full commit hash and an environment name.
set -euo pipefail
command=${SSH_ORIGINAL_COMMAND:-}
if [[ "$command" =~ ^/opt/supplysphere/bin/deploy\ ([0-9a-f]{40})\ (staging|production)$ ]]; then
  exec /opt/supplysphere/bin/deploy "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
fi
echo 'Refused: this key may only run the release command.' >&2
exit 126
