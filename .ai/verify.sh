#!/usr/bin/env bash
set -euo pipefail

# Deterministic Done-Check for triple-s-site
if grep -qi "tilda" kz/index.html; then
  echo "FAIL: Forbidden 'Tilda' reference found in kz/index.html" >&2
  exit 1
fi

node "${HOME}/.ai/scripts/verify-html.mjs" kz/index.html
echo "PASS: triple-s-site .ai/verify.sh"
