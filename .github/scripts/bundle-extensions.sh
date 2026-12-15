#!/usr/bin/env bash
# Builds a deployable zip for every extension (us#22004).
#
# For each extensions/<kind>/<name> package with a "bundle" script, runs it and zips the
# package's dist/ folder to bundles/<kind>-<name>.zip, ready to upload to SDP.
set -euo pipefail

# Plugin kinds that are parked and must not be bundled. Scripted widgets stopped SDP dashboards from
# loading in testing (us#23005), so none ship until there's a safe pattern.
PARKED_KINDS="scripted-widget"

mkdir -p bundles
count=0
for pkg in extensions/*/*/package.json; do
  [ -e "$pkg" ] || continue
  dir=$(dirname "$pkg")
  kind=$(basename "$(dirname "$dir")")
  name=$(basename "$dir")
  if [[ " $PARKED_KINDS " == *" $kind "* ]]; then
    echo "SKIP  $kind/$name: parked, not bundled"
    continue
  fi
  if ! node -e "process.exit(require('./$pkg').scripts?.bundle ? 0 : 1)"; then
    echo "SKIP  $kind/$name: no bundle script"
    continue
  fi
  pnpm --dir "$dir" run bundle
  if [ ! -d "$dir/dist" ]; then
    echo "FAIL  $kind/$name: the bundle script did not produce dist/" >&2
    exit 1
  fi
  (cd "$dir/dist" && zip -q -r -X "$OLDPWD/bundles/$kind-$name.zip" .)
  echo "ZIP   bundles/$kind-$name.zip"
  count=$((count + 1))
done
echo "Bundled $count extension(s)."
