# Issue reports

Potential issues we find in OpenText products while building this kit, documented as dated reports.
Each report records what we observed, why we think it happens, how we worked around it, and how it
was resolved. Reports are kept up to date as things change, so they double as project history.

Issues are raised and resolved with OpenText through a private channel. A report can be shared there
as a link.

## Index

| ID | Title | Component | Status | SDP defect |
| --- | --- | --- | --- | --- |
| [IR-01](IR-01-sdp-gha-integration-pipeline-not-found-race.md) | "Pipeline not found" on a branch's first CI run | SDP GitHub Actions integration v26.4.0 | Workaround in place | #21012 |
| [IR-02](IR-02-workspace-lists-tab-waste-category-error.md) | Workspace Lists tab fails to load with "field.bsp.waste_category" | SDP 27.1 workspace settings | Reported | #21016 |
| [IR-03](IR-03-sdp-gha-integration-commits-missed-by-date.md) | Some commits are never sent to SDP | SDP GitHub Actions integration v26.4.0 | Partial workaround | #20007, #22009 |
| [IR-04](IR-04-space-admin-fields-not-loading.md) | Space Admin Fields screen loads no fields for any entity | SDP 27.1 space settings | Open | #20017 |
| [IR-05](IR-05-native-user-activation-email-not-sent.md) | New native users get no activation or password reset email | SDP SaaS sign-in | Workaround in place | #19031 |

**Statuses:** Open · Reported · Partial workaround · Workaround in place · Fixed upstream · Closed

## Writing a report

1. Log a defect in SDP first; the report links to it.
2. Copy [TEMPLATE.md](TEMPLATE.md) to `IR-##-<short-kebab-name>.md`, using the next free number.
3. Add a row to the index above.
4. Commit with the defect's or quality story's prefix, e.g. `defect#<id>: Add IR-02 …`.

## Rules

- **Be factual and constructive.** Describe the product's behavior, the root cause as best we
  understand it, and the workaround. Credit what works well. No blame.
- **Keep the vendor conversation private.** No support case numbers, support ticket contents or other
  non-public communication. Record case numbers on the SDP defect only. Do not open public issues on
  vendor repositories.
- **No tenant or personal data.** No tenant URLs, shared space or workspace IDs, user names, emails or
  credentials. Redact log excerpts before adding them.
- **Keep it current.** Add a dated note whenever the status changes, newest first.
