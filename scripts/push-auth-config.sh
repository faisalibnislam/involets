#!/usr/bin/env bash
# Push supabase/config.toml to the linked project.
#
# Always shows the diff first and asks. `supabase config push` writes every
# property the file declares and leaves the rest alone — but a non-interactive
# run defaults to proceeding, and the CLI's own template contains values
# (enable_confirmations = false, a localhost site_url) that would break a live
# project if they were ever declared by accident. Reading the diff is the
# check that catches that.
#
# RESEND_API_KEY is what config.toml's `pass = "env(RESEND_API_KEY)"` reads.
# It is never written to the file.

set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${RESEND_API_KEY:-}" ]; then
  read -rsp "RESEND_API_KEY: " RESEND_API_KEY; echo
fi
export RESEND_API_KEY

echo "==> What this would change"
supabase config diff

echo
read -rp "Push these? [y/N] " ok
case "$ok" in
  y|Y|yes|YES) ;;
  *) echo "Nothing pushed."; exit 0 ;;
esac

supabase config push
echo
echo "Done. Auth now sends through Resend from involets.com."
echo "Note: Supabase drops to 30 auth emails/hour on custom SMTP — raise it on"
echo "the Rate Limits page if that is tight."
