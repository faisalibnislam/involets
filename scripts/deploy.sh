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
# RESEND_API_KEY is the one secret here. It is read from the environment or
# prompted for — never committed, and never written into public/.

set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${PROJECT:-involets}"
SUPABASE_URL="${SUPABASE_URL:-https://mdksrpqiefikjaniolky.supabase.co}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-sb_publishable_JUPop2Pq3pB8xS3TpRDlgQ_LzQAprYh}"
MAIL_FROM="${MAIL_FROM:-Involets <notifications@involets.com>}"
MAIL_REPLY_TO="${MAIL_REPLY_TO:-support@involets.com}"
APP_URL="${APP_URL:-https://involets.vercel.app}"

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

echo "==> Environment"
put SUPABASE_URL      "$SUPABASE_URL"
put SUPABASE_ANON_KEY "$SUPABASE_ANON_KEY"
put RESEND_API_KEY    "$RESEND_API_KEY"
put MAIL_FROM         "$MAIL_FROM"
put MAIL_REPLY_TO     "$MAIL_REPLY_TO"
put APP_URL           "$APP_URL"

echo "==> Deploying"
vercel deploy --prod --yes

echo
echo "Done. If the production URL is not $APP_URL, set APP_URL to the real one"
echo "and run this again — it is what builds the link inside a notification."
