#!/usr/bin/env bash
# Environment for the staging branch.
#
# deploy.sh set Production only — its `vercel env add NAME preview` stopped at
# a "Git branch?" prompt, so the preview scope ended up empty and a staging
# build came up with no backend at all. These are scoped to the staging branch
# explicitly with --git-branch, which is also what stops them leaking into
# every other preview deployment.
#
# Staging shares production's Supabase on purpose. INVOLETS_ENV is what makes
# that safe to look at: the desk wears a banner and every outbound message is
# rewritten to Resend's test address.

set -euo pipefail
cd "$(dirname "$0")/.."

BRANCH="${BRANCH:-staging}"
STAGING_URL="${STAGING_URL:-https://involets-git-staging-faisalibnislam.vercel.app}"
SUPABASE_URL="${SUPABASE_URL:-https://mdksrpqiefikjaniolky.supabase.co}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-sb_publishable_JUPop2Pq3pB8xS3TpRDlgQ_LzQAprYh}"
MAIL_FROM="${MAIL_FROM:-Involets <notifications@involets.com>}"
MAIL_REPLY_TO="${MAIL_REPLY_TO:-support@involets.com}"

if [ -z "${RESEND_API_KEY:-}" ]; then
  read -rsp "RESEND_API_KEY: " RESEND_API_KEY; echo
fi

put() {
  local name="$1" value="$2"
  vercel env rm "$name" preview --git-branch "$BRANCH" --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | vercel env add "$name" preview --git-branch "$BRANCH" >/dev/null
  echo "    $name"
}

echo "==> Preview environment, branch: $BRANCH"
put SUPABASE_URL      "$SUPABASE_URL"
put SUPABASE_ANON_KEY "$SUPABASE_ANON_KEY"
put RESEND_API_KEY    "$RESEND_API_KEY"
put MAIL_FROM         "$MAIL_FROM"
put MAIL_REPLY_TO     "$MAIL_REPLY_TO"
put APP_URL           "$STAGING_URL"
put INVOLETS_ENV      "staging"

echo
echo "Redeploying $BRANCH so the build picks them up."
git push --force-with-lease origin "$BRANCH" 2>/dev/null || vercel redeploy "$STAGING_URL" --yes || true

echo
echo "Done. $STAGING_URL"
echo "It should show the yellow STAGING banner, and mail there goes to a test"
echo "address rather than to anybody."
