#!/usr/bin/env python3
"""Link automated tests in SDP to the work items they cover (us#21007).

Reads JUnit XML files, and for every test case with a property
  <property name="work_item" value="us#123"/>
finds the matching automated test in SDP (by class name and test name) and adds
the work item to the test's covered content. Links are only ever added, never
removed, so links made by hand in SDP are kept.

Environment: SDP_URL, SDP_SHARED_SPACE, SDP_WORKSPACE, SDP_CLIENT_ID,
SDP_CLIENT_SECRET. Usage: link-tests-to-stories.py <results-dir>

Tenant values come from GitHub secrets and are never printed.
"""

import glob
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

WORK_ITEM = re.compile(r"^(?:us|qs|defect|feat)#(\d+)$")
FIND_ATTEMPTS = 12  # SDP creates tests shortly after results are sent
FIND_DELAY_SECONDS = 10


def query_value(text):
    """Escape a value for an SDP query string.

    SDP treats ' and " as string delimiters even inside ^...^, so a test name
    such as "matches the repo's" must be escaped (defect#20008). Its parser also
    rejects characters such as ( ) [ ] { } ; | inside ^...^ and accepts no
    escape for them, so any character outside a safe set becomes the * wildcard
    (defect#20009). Callers must confirm the exact name in the results.
    """
    escaped = re.sub(r"""([\\'"^])""", r"\\\1", text)
    return re.sub(r"""[^A-Za-z0-9 _.,:#/@>=+\-\\'"^]""", "*", escaped)


def read_tagged_tests(results_dir):
    """Return {(class_name, test_name): {work_item_id, ...}} from JUnit files."""
    tagged = {}
    for path in glob.glob(os.path.join(results_dir, "**", "*.xml"), recursive=True):
        for case in ET.parse(path).getroot().iter("testcase"):
            key = (case.get("classname", ""), case.get("name", ""))
            for prop in case.iter("property"):
                if prop.get("name") != "work_item":
                    continue
                match = WORK_ITEM.match(prop.get("value", "").strip())
                if not match:
                    print(f"WARN  {key[1]}: ignoring malformed work item '{prop.get('value')}'")
                    continue
                tagged.setdefault(key, set()).add(int(match.group(1)))
    return tagged


class Sdp:
    def __init__(self):
        self.base = os.environ["SDP_URL"].rstrip("/")
        space, workspace = os.environ["SDP_SHARED_SPACE"], os.environ["SDP_WORKSPACE"]
        self.api = f"{self.base}/api/shared_spaces/{space}/workspaces/{workspace}"
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        )

    def request(self, method, url, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        req.add_header("Accept", "application/json")
        with self.opener.open(req, timeout=30) as resp:
            text = resp.read().decode()
            return json.loads(text) if text else {}

    def sign_in(self):
        self.request(
            "POST",
            f"{self.base}/authentication/sign_in",
            {
                "client_id": os.environ["SDP_CLIENT_ID"],
                "client_secret": os.environ["SDP_CLIENT_SECRET"],
            },
        )

    def find_test(self, class_name, name):
        query = f'"class_name EQ ^{query_value(class_name)}^;name EQ ^{query_value(name)}^"'
        url = (
            f"{self.api}/tests?fields=id,name,class_name,covered_content"
            f"&query={urllib.parse.quote(query)}"
        )
        data = self.request("GET", url + "&limit=100").get("data", [])
        # A wildcard in the query (defect#20009) can match other tests: keep the exact match.
        matches = [t for t in data if t.get("name") == name and t.get("class_name") == class_name]
        return matches[0] if matches else None

    def set_covered_content(self, test_id, work_item_ids):
        refs = [{"type": "work_item", "id": str(i)} for i in sorted(work_item_ids)]
        self.request("PUT", f"{self.api}/tests/{test_id}", {"covered_content": {"data": refs}})


def main():
    results_dir = sys.argv[1] if len(sys.argv) > 1 else "test-results"
    tagged = read_tagged_tests(results_dir)
    if not tagged:
        print("No tests declare a work_item property; nothing to link.")
        return 0

    sdp = Sdp()
    sdp.sign_in()
    linked = unchanged = failed = 0

    for (class_name, name), wanted in sorted(tagged.items()):
        test = None
        try:
            for attempt in range(FIND_ATTEMPTS):
                test = sdp.find_test(class_name, name)
                if test:
                    break
                if attempt < FIND_ATTEMPTS - 1:
                    time.sleep(FIND_DELAY_SECONDS)
        except urllib.error.HTTPError as err:
            print(f"FAIL  {name}: SDP returned HTTP {err.code} when looking up the test")
            failed += 1
            continue
        if not test:
            print(f"FAIL  {class_name} / {name}: test not found in SDP")
            failed += 1
            continue

        current = {int(ref["id"]) for ref in (test.get("covered_content") or {}).get("data", [])}
        missing = wanted - current
        if not missing:
            print(f"OK    {name}: already linked")
            unchanged += 1
            continue
        try:
            sdp.set_covered_content(test["id"], current | wanted)
        except urllib.error.HTTPError as err:
            print(f"FAIL  {name}: SDP returned HTTP {err.code} when linking")
            failed += 1
            continue
        added = ", ".join(f"#{i}" for i in sorted(missing))
        print(f"LINK  {name}: added {added}")
        linked += 1

    print(f"Linked {linked}, already linked {unchanged}, failed {failed}.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
