#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
    echo "Install Node.js with npm before starting Storybook." >&2
    exit 1
fi

if [[ ! -x node_modules/.bin/react-scripts ]]; then
    if ! command -v yarn >/dev/null; then
        echo "Install Yarn Classic to set up Surf King's dependencies." >&2
        exit 1
    fi
    yarn install --frozen-lockfile
fi

if [[ ! -x tools/storybook/node_modules/.bin/storybook ]]; then
    if [[ -f tools/storybook/package-lock.json ]]; then
        npm --prefix tools/storybook ci --no-audit --no-fund
    else
        npm run storybook:install
    fi
fi

echo "Storybook: http://localhost:6006"
exec npm run storybook
