#!/usr/bin/env bash
# Run the deploy's build against only the files Vercel is actually given.
#
# The Extension workflow ran `npm run vercel-build` on a full checkout and
# passed, so the change looked safe. Vercel does not get a full checkout — it
# gets the repository minus .vercelignore, which excluded scripts/. The build
# died with MODULE_NOT_FOUND and failed the whole site's deploy, and nothing
# before the deploy could have caught it, because nothing before the deploy
# looked at the same files.
#
# So: copy the tracked files, apply .vercelignore the way Vercel does, and
# build in there. A build input that .vercelignore removes fails here instead.
#
#   bash scripts/check-vercel-build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

cd "$ROOT"

# Tracked files only — an untracked file is not in the repository Vercel pulls.
git ls-files -z | while IFS= read -r -d '' f; do
  mkdir -p "$STAGE/$(dirname "$f")"
  cp "$f" "$STAGE/$f"
done

# .vercelignore uses gitignore syntax, so let git itself apply it rather than
# reimplementing the matching — including the negations, which is the whole
# reason this check exists.
cp .vercelignore "$STAGE/.ignore-rules"
cd "$STAGE"
git init -q .
git add -A >/dev/null 2>&1 || true

removed=0
while IFS= read -r f; do
  [ -z "$f" ] && continue
  rm -f "$f"
  removed=$((removed + 1))
done < <(git ls-files | git -c core.excludesFile=.ignore-rules check-ignore --stdin --no-index 2>/dev/null || true)

rm -f .ignore-rules
rm -rf .git
echo "vercelignore removed $removed file(s) — building with what is left"

if [ ! -f scripts/build-extension.mjs ]; then
  echo
  echo "FAIL: scripts/build-extension.mjs is not in what Vercel receives."
  echo "      package.json's vercel-build runs it, so the deploy would fail"
  echo "      with MODULE_NOT_FOUND. Check .vercelignore."
  exit 1
fi
if [ ! -d extension ]; then
  echo
  echo "FAIL: extension/ is not in what Vercel receives, and the build reads it."
  exit 1
fi

# Vercel installs before it builds, and since the extension's popup carries
# React and the design system in, the build has real dependencies for the first
# time. Installing HERE rather than copying the root's node_modules is the
# point: it proves the lockfile resolves from the files Vercel is given, which
# copying would quietly skip.
npm ci --no-audit --no-fund

npm run vercel-build

test -f public/involets-extension.zip
echo "OK: the deploy's build produces public/involets-extension.zip"
