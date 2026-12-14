# Traceability

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) that shows a story's chain from the
tests that cover it, to each test's latest run, to the defects found along the way. Open it next to a
story's details in the Backlog module.

## The panel

The panel lists the gaps at the top with a count, each with what to do next. Below them is the chain as
nested lists:

- The story.
- Each test that covers it, with its latest run's status and date.
- The defects found along the way, each under the run, the test or the story it belongs to.

Statuses and phases are shown in text as well as color, and each gap is also flagged with **Gap** next
to its item. Every item links to its page in SDP, which opens in a new tab. **Refresh** reloads the
chain.

## Coverage gaps

The panel flags these gaps, each naming the entity it's about and what to do next:

| Gap | When |
|---|---|
| **No tests** | No test covers the story |
| **Never run** | A covering test has no run |
| **Failed without a defect** | A test's latest run failed, and no defect is linked to that run and no open defect to the test |
| **Open defect** | A defect in the chain is in any phase except Closed, Proposed Closed, Deferred, Duplicate or Rejected |

Phase and status names are SDP's defaults. The rules are in [`src/gaps.ts`](src/gaps.ts), and a
workspace that renames them can pass its own names.

## What it reads

When you select one story, the panel makes at most four REST reads with your SDP session. It never
writes. The count doesn't grow with the number of tests.

| Request | Why |
|---|---|
| `GET tests?query="covered_content EQ {id EQ <story>}"` | The tests that cover the story |
| `GET stories/<story>?fields=id,defects` | Defects linked to the story itself |
| `GET runs?query="test EQ {id IN <tests>}"&order_by=-started&limit=500` | Each test's latest run: the first one returned for it |
| `GET defects?query="(test EQ {id IN <tests>})\|\|(run EQ {id IN <latest runs>})\|\|(id IN <story defects>)"` | Defects linked to the story, its tests or their latest runs |

The runs and defects requests are skipped when there's nothing to ask about. If a story's tests have
more than 500 runs, the panel says some latest runs may be missing.

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root to get
   `bundles/sidebar-traceability.zip`. CI also publishes it in the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**. External actions are a technical preview in SDP.
3. Open a story's details in the Backlog module and open **Traceability** from the sidebar.

## Develop

```sh
pnpm --dir extensions/sidebar/traceability test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/traceability bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=traceability-readme).
