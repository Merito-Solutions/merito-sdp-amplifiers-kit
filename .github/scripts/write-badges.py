#!/usr/bin/env python3
"""Write shields.io endpoint badges from JUnit results (us#19009).

Usage: write-badges.py <results-dir> <output-dir>

Writes two badge files to <output-dir>:
  tests.json         passed and failed test counts
  traceability.json  how many tests declare the SDP work item they cover
The README shows them through https://img.shields.io/endpoint.
"""

import glob
import json
import os
import sys
import xml.etree.ElementTree as ET


def badge(label, message, color):
    return {"schemaVersion": 1, "label": label, "message": message, "color": color}


def main():
    results_dir, out_dir = sys.argv[1], sys.argv[2]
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
    for name, data in (("tests.json", tests), ("traceability.json", trace)):
        with open(os.path.join(out_dir, name), "w") as f:
            json.dump(data, f)
        print(f"{name}: {data['label']} = {data['message']}")


if __name__ == "__main__":
    main()
