#!/usr/bin/env python3
"""Write shields.io endpoint badges from JUnit results (us#19009).

Usage: write-badges.py <results-dir> <output-dir> [coverage-summary.json]

Writes badge files to <output-dir>:
  tests.json         passed and failed test counts
  traceability.json  how many tests declare the SDP work item they cover
  coverage.json      line coverage, when a Vitest coverage summary is given (us#22004)
The README shows them through https://img.shields.io/endpoint.
"""

import glob
import json
import os
import sys
import xml.etree.ElementTree as ET


def badge(label, message, color):
    return {"schemaVersion": 1, "label": label, "message": message, "color": color}


def coverage_badge(summary_path):
    with open(summary_path) as f:
        pct = json.load(f)["total"]["lines"]["pct"]
    if not isinstance(pct, (int, float)):
        return badge("coverage", "unknown", "lightgrey")
    color = "brightgreen" if pct >= 90 else "green" if pct >= 80 else "yellow" if pct >= 60 else "red"
    return badge("coverage", f"{pct:g}%", color)


def main():
    results_dir, out_dir = sys.argv[1], sys.argv[2]
    coverage_path = sys.argv[3] if len(sys.argv) > 3 else None
    total = failed = linked = 0
    for path in glob.glob(os.path.join(results_dir, "**", "*.xml"), recursive=True):
        for case in ET.parse(path).getroot().iter("testcase"):
            total += 1
            if case.find("failure") is not None or case.find("error") is not None:
                failed += 1
            if any(p.get("name") == "work_item" for p in case.iter("property")):
                linked += 1

    if total == 0:
        tests = badge("tests", "none", "lightgrey")
    elif failed:
        tests = badge("tests", f"{total - failed} passed, {failed} failed", "red")
    else:
        tests = badge("tests", f"{total} passed", "brightgreen")

    share = linked / total if total else 0
    color = "brightgreen" if share == 1 else "yellow" if share >= 0.8 else "orange"
    trace = badge("tests linked to stories", f"{linked}/{total}", color if total else "lightgrey")

    os.makedirs(out_dir, exist_ok=True)
    badges = [("tests.json", tests), ("traceability.json", trace)]
    if coverage_path and os.path.exists(coverage_path):
        badges.append(("coverage.json", coverage_badge(coverage_path)))
    for name, data in badges:
        with open(os.path.join(out_dir, name), "w") as f:
            json.dump(data, f)
        print(f"{name}: {data['label']} = {data['message']}")


if __name__ == "__main__":
    main()
