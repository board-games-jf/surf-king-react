#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

# No dependency install, tunnel, service provisioning or deployment.
# Reuse the current checkout's ignored CRA development environment.
export NODE_ENV=development HOST=localhost PORT=3002 BROWSER=none
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "Node.js 22+ and npm are required." >&2
    exit 1
fi
node scripts/check-online-start.cjs
exec npm start
