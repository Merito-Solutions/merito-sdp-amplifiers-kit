#!/usr/bin/env bash
# Builds a deployable zip for every extension (us#22004).
#
# For each extensions/<kind>/<name> package with a "bundle" script, runs it and zips the
# package's dist/ folder to bundles/<kind>-<name>.zip, ready to upload to SDP. Each zip also gets a
# merito-plugin.json with the plugin's version, commit and build date (us#19018). With
# MERITO_PLUGIN_WORKSPACES set (environment or .env), each plugin is limited to those workspaces.
set -euo pipefail

# Every plugin configuration must pass its type's checks before anything is built (us#23004).
node .github/scripts/check-plugins.mjs

mkdir -p bundles
count=0
for pkg in extensions/*/*/package.json; do
  [ -e "$pkg" ] || continue
  dir=$(dirname "$pkg")
  kind=$(basename "$(dirname "$dir")")
  name=$(basename "$dir")
  # Parked plugins (merito.status in package.json) are never bundled (us#23005, us#19018).
  if node -e "process.exit(require('./$pkg').merito?.status === 'parked' ? 0 : 1)"; then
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
  node .github/scripts/plugin-build-info.mjs "$dir" > "$dir/dist/merito-plugin.json"
  # Limits the plugin to MERITO_PLUGIN_WORKSPACES, from the environment or .env (us#23011).
  node .github/scripts/scope-workspaces.mjs "$dir/dist"
  # Check the configuration that actually ships, after scoping; refuse to zip one that fails (us#23004).
  node .github/scripts/check-plugins.mjs "$kind" "$name" "$dir/dist/action-configuration.json"
  (cd "$dir/dist" && zip -q -r -X "$OLDPWD/bundles/$kind-$name.zip" .)
  echo "ZIP   bundles/$kind-$name.zip"
  count=$((count + 1))
done
echo "Bundled $count extension(s)."
