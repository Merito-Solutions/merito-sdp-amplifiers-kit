# IR-02: Workspace Lists tab fails to load with "field.bsp.waste_category"

| | |
| --- | --- |
| **Status** | Reported |
| **Component** | OpenText Core Software Delivery Platform 27.1: Settings › Spaces › workspace › Lists |
| **First seen** | 2026-12-11 |
| **Last updated** | 2026-12-11 |
| **SDP defect** | #21016 |
| **Workaround** | None. Lists can still be read through the REST API |

## Summary

The workspace Lists tab in SDP settings shows an error instead of the workspace's lists, so lists can't be
viewed or edited in the UI.

## What happened

Opening **Settings › Spaces › (workspace) › Lists** shows a dialog:

```text
Error
An error occurred when loading data.
field.bsp.waste_category
```

The grid behind it is empty ("Total lists: 0") and shows the same `field.bsp.waste_category` text.

## What we expected

The Lists tab shows the workspace's lists (Test Type, Testing Tool, Waste Category and so on) and lets an
admin edit them.

## Steps to reproduce

1. Sign in as a workspace admin.
2. Open Settings › Spaces and select the workspace.
3. Open the **Lists** tab.

## Evidence

- The error text above. The screenshot and a HAR capture are shared with OpenText privately; they contain
  tenant details and are not published.
- The list data is intact. Through the REST API the Waste Category list (`list_node.waste_category`)
  returns its values: None, Waiting time, Overprocessing, Rework and Partially done work.

## Root cause (our analysis)

The message `field.bsp.waste_category` reads like an unresolved field reference or label key. Since the
list data loads through the API, the failure seems to be in how the Lists screen resolves a field linked
to the Waste Category list, not in the list itself. To be confirmed by OpenText.

## Workaround

None in the UI. Lists and their values can be read through the REST API. List changes, such as adding
Vitest or Playwright to the Testing Tool list, wait for a fix.

## Suggested fix

Let the Lists tab load the remaining lists when one field reference can't be resolved, and show which list
or field failed.

## Notes

- **2026-12-11**: Report created. Raised with OpenText support privately, with a HAR capture.
