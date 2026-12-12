#!/usr/bin/env bash
# Pre-commit hook (us#19005): blocks commits that contain secrets or SDP tenant values.
# Installed by "pnpm install" through simple-git-hooks.
set -euo pipefail

if ! command -v gitleaks >/dev/null 2>&1; then
  cat >&2 <<'MSG'
Commit blocked: gitleaks is not installed, so staged changes can't be checked for secrets.
Install it, then commit again:
  macOS:   brew install gitleaks
  Others:  https://github.com/gitleaks/gitleaks#installing
MSG
  exit 1
fi

exec gitleaks git --staged --config .gitleaks.toml --redact --no-banner
