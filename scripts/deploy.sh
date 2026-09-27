#!/usr/bin/env bash
# Set the environment and deploy.
#
# Idempotent: every variable is removed before it is added, so running this
# twice does not leave Vercel holding two values for the same name. Run it
# from the repository root, signed in as the account that should own the
# project:
#
#   vercel login
#   ./scripts/deploy.sh
#
# The backend is Convex. CONVEX_URL is the production deployment's URL
# (https://<name>.convex.cloud); CONVEX_DEPLOY_KEY and RESEND_API_KEY are the
# secrets here, read from the environment or prompted for — never committed,
# and never written into public/. The deploy key is set for Production only:
# it deploys convex/ at build time (scripts/vercel-build.mjs), and a preview
# must never do that.

set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${PROJECT:-involets}"
CONVEX_URL="${CONVEX_URL:?Set CONVEX_URL to the production deployment, https://<name>.convex.cloud}"
MAIL_FROM="${MAIL_FROM:-Involets <notifications@involets.com>}"
MAIL_REPLY_TO="${MAIL_REPLY_TO:-support@involets.com}"
APP_URL="${APP_URL:-https://www.involets.com}"

if [ -z "${CONVEX_DEPLOY_KEY:-}" ]; then
  read -rsp "CONVEX_DEPLOY_KEY (production): " CONVEX_DEPLOY_KEY; echo
fi
if [ -z "${RESEND_API_KEY:-}" ]; then
  read -rsp "RESEND_API_KEY: " RESEND_API_KEY; echo
fi

echo "==> Linking $PROJECT"
vercel link --yes --project "$PROJECT" >/dev/null

put() {
  local name="$1" value="$2"
  for env in production preview; do
    vercel env rm "$name" "$env" --yes >/dev/null 2>&1 || true
    printf '%s' "$value" | vercel env add "$name" "$env" >/dev/null
  done
  echo "    $name"
}

production_only() {
  local name="$1" value="$2"
  vercel env rm "$name" production --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | vercel env add "$name" production >/dev/null
  echo "    $name (production only)"
}

echo "==> Environment"
put CONVEX_URL        "$CONVEX_URL"
production_only CONVEX_DEPLOY_KEY "$CONVEX_DEPLOY_KEY"
put RESEND_API_KEY    "$RESEND_API_KEY"
put MAIL_FROM         "$MAIL_FROM"
put MAIL_REPLY_TO     "$MAIL_REPLY_TO"
put APP_URL           "$APP_URL"

echo "==> Deploying"
vercel deploy --prod --yes

echo
echo "Done. If the production URL is not $APP_URL, set APP_URL to the real one"
echo "and run this again — it is what builds the link inside a notification."
