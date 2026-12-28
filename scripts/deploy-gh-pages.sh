#!/usr/bin/env bash
# Build the app for GitHub Pages (https://ammsoc2023-spec.github.io/orthodox-new-testament/)
# and publish the built files to the gh-pages branch. The source code lives on main.
# Usage: bash scripts/deploy-gh-pages.sh
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_URL="${GH_PAGES_REPO:-https://github.com/ammsoc2023-spec/orthodox-new-testament.git}"
BASE_PATH="${VITE_BASE:-/orthodox-new-testament/}"

npm test
VITE_BASE="$BASE_PATH" npm run build

touch dist/.nojekyll
cp dist/index.html dist/404.html   # deep links / reloads fall back to the app (hash routing)

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
git -C "$WORK" init -q -b gh-pages
cp -R dist/. "$WORK/"
git -C "$WORK" add -A
git -C "$WORK" -c user.name="${GIT_AUTHOR_NAME:-ammsoc2023-spec}" -c user.email="${GIT_AUTHOR_EMAIL:-ammsoc2023-spec@users.noreply.github.com}" \
  commit -q -m "Deploy Orthodox New Testament & Commentary to GitHub Pages ($(date -u +%Y-%m-%dT%H:%MZ))"
git -C "$WORK" remote add origin "$REPO_URL"
git -C "$WORK" push -f origin gh-pages
echo "Published. Pages: https://ammsoc2023-spec.github.io/orthodox-new-testament/"
