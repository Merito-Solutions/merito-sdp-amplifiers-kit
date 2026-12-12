# IR-01: "Pipeline not found" on a branch's first CI run

| | |
| --- | --- |
| **Status** | Workaround in place |
| **Component** | [opentext/sdp-github-actions-integration](https://github.com/opentext/sdp-github-actions-integration) v26.4.0 |
| **First seen** | 2026-12-11 |
| **Last updated** | 2026-12-11 |
| **SDP defect** | #21012 |
| **Workaround** | [PR #2](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/pull/2) |

## Summary

On the first CI run of a branch, the integration run for the CI workflow's `completed` event can fail
with `Pipeline '<name>/<branch>' not found.` The run then stays "running" in SDP, and no test results
are injected until the failed job is re-run by hand.

## What happened

After the first merge to `main`, GitHub started three SDP Integration runs for one CI run, one per
`workflow_run` event (`requested`, `in_progress`, `completed`). The `requested` and `in_progress` runs
succeeded and created the CI server, the pipeline and the branch's child pipeline. The `completed`
run failed:

```text
[INFO][githubClient] Deleted deployment lock for upstream workflow run <run-id>
[INFO][githubClient] Getting the configuration file for workflow with {workflowFileName='ci.yml'}...
##[error]Pipeline 'merito-sdp-sidebar-kit · CI/main' not found.
```

In SDP the pipeline run stayed "running", with no test results.

## What we expected

The `completed` event closes the pipeline run in SDP with its result and injects the JUnit test
results, as it does on later runs.

## Steps to reproduce

1. Configure the integration as in the action's README, watching a fast CI workflow (ours finishes
   in about 10 seconds).
2. Run CI for the first time on a branch the integration has not seen before.
3. The `completed` integration run may fail with "Pipeline not found". It is intermittent and depends
   on timing.

## Evidence

| Integration run (event) | Started (UTC) | Result |
| --- | --- | --- |
| `requested` | 03:45:07 | Success: CI server and pipelines created |
| `in_progress` | 03:45:12 | Success: creates the branch child pipeline, then polls job updates |
| `completed` | 03:45:14 | Failed: "Pipeline not found", about 2 seconds after `in_progress` began |

A later first run on another branch did not fail. There, `completed` started 5 seconds after
`in_progress`.

## Root cause (our analysis)

GitHub starts a separate integration run for each `workflow_run` event, and they run in parallel.
On a branch's first run, the `in_progress` run creates the branch's child pipeline
(`<pipeline>/<branch>`) in SDP. The `completed` run looks the child pipeline up by name once, without
retrying. When CI is fast, the `completed` run can do that lookup before the `in_progress` run has
created the pipeline, so the lookup fails. Later runs on the same branch are not affected because the
child pipeline already exists.

The lookup is in `src/client/octaneClient.ts` (the pipeline query throws `Pipeline '<name>' not found.`
when `createOnAbsence` is false). The `in_progress` path waits for the same pipeline with a poller
(20 attempts, 2 seconds apart), but the `completed` path does not.

## Workaround

Our `sdp-integration.yml` waits 30 seconds before the action step, on `completed` events only. That
gives the `in_progress` run time to create the child pipeline. Other events are unchanged. It costs
about 30 seconds of runner time per CI run.

If it happens anyway, re-running the failed SDP Integration job closes the run and injects the
results.

## Suggested fix

Retry the pipeline lookup on `completed` events, using the same poller the `in_progress` path uses.
Alternatively, create the child pipeline if it is absent.

## Notes

- **2026-12-11**: Workaround confirmed. The first CI run of a new branch (PR #3) was reported to SDP
  without a failure or re-run: the `completed` run waited 30 seconds, found the pipeline and injected the
  test results. Kept open as "Workaround in place" until the action itself retries.
- **2026-12-11**: Report created. Workaround merged in PR #2. Waiting to confirm it on the next new
  branch's first CI run.
- **2026-12-11**: First seen after the first merge to `main`. Re-running the failed job recovered
  the run.
