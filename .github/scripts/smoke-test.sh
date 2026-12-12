#!/usr/bin/env bash
# Placeholder smoke test (us#20004). Checks repository safety basics and writes
# JUnit XML to test-results/ so the SDP integration can inject the results.
# Replaced by the real toolchain in us#22004 / us#21007.
set -uo pipefail

# Test class follows docs/conventions/testing.md: <type>.<extension>.<layer>
CLASSNAME="platform.repo-safety.smoke"

mkdir -p test-results
out=test-results/smoke-junit.xml
cases=""
failures=0
count=0

run_case() {
  local name="$1"; shift
  count=$((count + 1))
  if "$@" >/dev/null 2>&1; then
    echo "PASS  $name"
    cases+="    <testcase classname=\"$CLASSNAME\" name=\"$name\"/>"$'\n'
  else
    echo "FAIL  $name"
    failures=$((failures + 1))
    cases+="    <testcase classname=\"$CLASSNAME\" name=\"$name\"><failure message=\"check failed\"/></testcase>"$'\n'
  fi
}

run_case "CLAUDE.md is present" test -f CLAUDE.md
run_case "CONTRIBUTING.md is present" test -f CONTRIBUTING.md
run_case "LICENSE is Apache-2.0" grep -q "Apache License" LICENSE
run_case "NOTICE credits Merito Solutions, Inc." grep -q "Merito Solutions, Inc." NOTICE
run_case "gitignore excludes .local" git check-ignore -q .local/probe
run_case "gitignore excludes .env" git check-ignore -q .env
run_case "gitignore excludes CLAUDE.local.md" git check-ignore -q CLAUDE.local.md
run_case ".env.example has no values" bash -c '! grep -Eq "^[A-Z_]+=.+" .env.example'

cat > "$out" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="smoke" tests="$count" failures="$failures">
$cases  </testsuite>
</testsuites>
XML

echo "Wrote $out ($count tests, $failures failures)"
[ "$failures" -eq 0 ]
