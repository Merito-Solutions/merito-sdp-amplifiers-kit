#!/usr/bin/env bash
# Installs a pinned gitleaks release for Linux x64 (CI runners), verifying its checksum (us#19005).
# Usage: install-gitleaks.sh <install-dir>
set -euo pipefail
VERSION="8.30.1"
SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
dir="${1:?install directory required}"
file="gitleaks_${VERSION}_linux_x64.tar.gz"

mkdir -p "$dir"
curl -sSfL -o "$dir/$file" "https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${file}"
echo "${SHA256}  $dir/$file" | sha256sum -c -
tar -xzf "$dir/$file" -C "$dir" gitleaks
rm "$dir/$file"
"$dir/gitleaks" version
