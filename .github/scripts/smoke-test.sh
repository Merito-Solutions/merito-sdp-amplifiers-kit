#!/usr/bin/env bash
# Placeholder smoke test (us#20004). Checks repository safety basics and writes
# JUnit XML to test-results/ so the SDP integration can inject the results.
# Each case declares the SDP work item it covers as a JUnit property, so the
# SDP Integration workflow can link the test to that story (us#21007).
# Replaced by the real toolchain in us#22004.
set -uo pipefail

# Test class follows docs/conventions/testing.md: <type>.<extension>.<layer>
CLASSNAME="platform.repo-safety.smoke"

mkdir -p test-results
out=test-results/smoke-junit.xml
cases=""
failures=0
count=0

run_case() {
  local name="$1" work_item="$2"; shift 2
  local props="<properties><property name=\"work_item\" value=\"$work_item\"/></properties>"
  count=$((count + 1))
  if "$@" >/dev/null 2>&1; then
    echo "PASS  $name"
    cases+="    <testcase classname=\"$CLASSNAME\" name=\"$name\">$props</testcase>"$'\n'
  else
    echo "FAIL  $name"
    failures=$((failures + 1))
    cases+="    <testcase classname=\"$CLASSNAME\" name=\"$name\">$props<failure message=\"check failed\"/></testcase>"$'\n'
  fi
}

run_case "CLAUDE.md is present" "us#21006" test -f CLAUDE.md
run_case "CONTRIBUTING.md is present" "us#21006" test -f CONTRIBUTING.md
run_case "LICENSE is Apache-2.0" "us#21009" grep -q "Apache License" LICENSE
run_case "NOTICE credits Merito Solutions, Inc." "us#21009" grep -q "Merito Solutions, Inc." NOTICE
run_case "gitignore excludes .local" "us#19004" git check-ignore -q .local/probe
run_case "gitignore excludes .env" "us#19004" git check-ignore -q .env
run_case "gitignore excludes CLAUDE.local.md" "us#19004" git check-ignore -q CLAUDE.local.md
run_case ".env.example has no values" "us#19004" bash -c '! grep -Eq "^[A-Z_]+=.+" .env.example'
run_case "Linking script escapes quotes in SDP queries" "defect#20008" python3 -c 'import importlib.util as u; s = u.spec_from_file_location("l", ".github/scripts/link-tests-to-stories.py"); m = u.module_from_spec(s); s.loader.exec_module(m); assert m.query_value("the repo\x27s \"x\" ^y^") == "the repo\\\x27s \\\"x\\\" \\^y\\^"'
run_case "Setup guide linking script matches the repo's" "us#21008" cmp -s docs/integration/templates/link-tests-to-stories.py .github/scripts/link-tests-to-stories.py
run_case "Setup guide pins the same SDP integration release" "us#21008" bash -c 'pin() { grep -o "opentext/sdp-github-actions-integration@[0-9a-f]*" "$1"; }; [ -n "$(pin .github/workflows/sdp-integration.yml)" ] && [ "$(pin .github/workflows/sdp-integration.yml)" = "$(pin docs/integration/templates/sdp-integration.yml)" ]'

cat > "$out" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="smoke" tests="$count" failures="$failures">
$cases  </testsuite>
</testsuites>
XML

echo "Wrote $out ($count tests, $failures failures)"
[ "$failures" -eq 0 ]
