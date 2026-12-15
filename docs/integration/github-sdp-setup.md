# Connect GitHub to OpenText Core Software Delivery Platform

> [!NOTE]
> **These notes illustrate one platform.** They show how this repository connects GitHub Actions to SDP.
> SDP also works with many other Git and CI/CD platforms, such as GitLab, Jenkins and Azure DevOps, and
> every organization's setup is different.
> [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-guide-platforms)
> to find out what fits your tools.

This guide connects a GitHub repository to OpenText™ Core Software Delivery Platform (SDP) with the
official [OpenText GitHub Actions integration](https://github.com/opentext/sdp-github-actions-integration).
When you're done, SDP shows your pipeline runs, test results, commits and pull requests, each linked to
the story it belongs to.

It's the same setup this repository runs on, and every step comes from running it in production. The
workflow files are ready to copy from [templates/](templates/).

> **Every organization is different.** This guide covers the standard path: one repository, one
> workspace and GitHub-hosted runners. For anything beyond that, see
> [Beyond the basics](#beyond-the-basics), or
> [talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-guide-intro)
> about a setup tailored to your teams.

## What you'll set up

```mermaid
flowchart LR
    subgraph GitHub
        CI["CI workflow<br/>build, test, JUnit results"] --> INT["SDP Integration workflow"]
    end
    subgraph SDP["OpenText Core SDP"]
        P["Pipelines and runs"]
        T["Automated tests"]
        S["Stories"]
    end
    INT --> P
    INT --> T
    INT --> S
```

1. [Before you begin](#before-you-begin)
2. [Create an SDP API access key](#step-1-create-an-sdp-api-access-key)
3. [Add the GitHub secrets](#step-2-add-the-github-secrets)
4. [Add the CI workflow](#step-3-add-the-ci-workflow)
5. [Add the SDP Integration workflow](#step-4-add-the-sdp-integration-workflow)
6. [Merge and run it for the first time](#step-5-merge-and-run-it-for-the-first-time)
7. [Link commits and pull requests to stories](#step-6-link-commits-and-pull-requests-to-stories)
8. [Link tests to stories](#step-7-link-tests-to-stories)
9. [Verify in SDP](#step-8-verify-in-sdp)
10. [Troubleshooting](#troubleshooting)

## Before you begin

You need:

- **SDP:** version 16.1.200 or later, and a space admin who can create API access keys.
- **GitHub:** admin rights on the repository, to add secrets and change settings.
- **Your SDP IDs:** the shared space ID and the workspace ID. Both appear in the SDP address bar when
  you're in the workspace, as `p=<shared space>/<workspace>`.
- **Your SDP URL:** the address of your SDP site, with no path, such as `https://<your-site>.saas.microfocus.com`.

Plan about an hour. Most of it is waiting for the first runs.

## Step 1: Create an SDP API access key

The integration signs in to SDP with an API access key, not a person's account.

1. In SDP, open **Settings > Spaces > API Access** and create a key.
2. Give it a name that says what it's for, such as `GitHub Actions - <repository>`.
3. Give it access to your workspace with the **CI/CD Integration** role. That role also lets the
   [test linking](#step-7-link-tests-to-stories) step update tests.
4. Copy the **client ID** and **client secret**. SDP shows the secret only once.

<!-- SCREENSHOT: Settings > Spaces > API Access, new key with the CI/CD Integration role (redacted) -->

> **Tip:** use one key per repository. You can then revoke one without affecting the others.

## Step 2: Add the GitHub secrets

In GitHub, open the repository's **Settings > Secrets and variables > Actions** and add five repository
**secrets**:

| Secret | Value |
| --- | --- |
| `SDP_URL` | Your SDP URL, with no path |
| `SDP_SHARED_SPACE` | The shared space ID |
| `SDP_WORKSPACE` | The workspace ID |
| `SDP_CLIENT_ID` | The API key's client ID |
| `SDP_CLIENT_SECRET` | The API key's client secret |

> **Use secrets, not variables.** Variable values appear unmasked in Actions logs, which anyone can read
> in a public repository. Never put these values in code, commit messages or pull requests.

<!-- SCREENSHOT: GitHub Actions secrets page showing the five secret names (values are never shown) -->

While you're in **Settings > Actions > General**, also set:

- **Fork pull request workflows:** for a public repository, require approval for all outside
  contributors, so a fork can't run workflows that reach SDP. Private repositories don't run fork workflows
  unless you turn that on; leave it off.
- **Workflow permissions:** for a private repository, choose **Read and write permissions**. OpenText
  requires it for private repositories. Each workflow still limits itself to what it needs.

## Step 3: Add the CI workflow

Copy [templates/ci.yml](templates/ci.yml) to `.github/workflows/ci.yml`, then replace the **Build and test**
step with your own commands. What matters to SDP:

- **It runs on every pull request and on every push to `main`.** Each branch gets its own pipeline in
  SDP.
- **Your tests write JUnit XML into `test-results/`.** Most test runners have a JUnit reporter. The
  results are uploaded as an artifact named `junit-results`, and the integration reads them from there.
- **Its name is `CI`.** The integration workflow watches it by that name. If you rename it, change the
  integration workflow's `workflows:` list too.

## Step 4: Add the SDP Integration workflow

Copy [templates/sdp-integration.yml](templates/sdp-integration.yml) to
`.github/workflows/sdp-integration.yml`. It's ready to use as is. The settings worth knowing:

| Setting | Why |
| --- | --- |
| `workflow_run` on `CI` | Reports each CI run to SDP as it starts and finishes |
| `pull_request` events | Sends pull requests to SDP as they're opened, edited and closed |
| `deployments: write` | **Required from v26.4.0**, which uses GitHub deployments as a lock so each run is reported once. OpenText's README leaves it out of the permission list |
| Wait 30 seconds on `completed` | Avoids a "Pipeline not found" error on a branch's first run, when SDP is still creating the pipeline |
| Action pinned by commit SHA | A release tag can be moved; a commit can't. Update the SHA when you upgrade |
| `gitHubToken: secrets.GITHUB_TOKEN` | The built-in token is enough. You don't need a personal access token |
| `pipelineNamePattern` | How pipelines are named in SDP. Placeholders: `${repository_name}`, `${repository_owner}`, `${workflow_name}`, `${workflow_file_name}` |
| Fork check | The job never runs for forks, so they can't reach your secrets or SDP |

The last three steps link tests to stories. Copy [templates/link-tests-to-stories.py](templates/link-tests-to-stories.py)
to `.github/scripts/` to use them, or delete them. See [Step 7](#step-7-link-tests-to-stories).

## Step 5: Merge and run it for the first time

Open a pull request with both workflows and merge it.

> **CI runs are reported from the merge on.** GitHub runs `workflow_run` workflows only from the default
> branch, so the CI runs on the pull request that adds the integration aren't reported. The pull request
> itself is sent to SDP. That's expected.

After the merge:

1. In GitHub's **Actions** tab, check that **CI** and **SDP Integration** both succeed.
2. In SDP, open the **Pipelines** module. A CI server for your GitHub organization appears, with a
   pipeline named like `<repository> · CI` and a pipeline for `main` under it.

<!-- SCREENSHOT: SDP Pipelines module showing the new pipeline and its first run (redacted) -->

> **The first run on each pipeline sends no commits.** It sets the starting point; commits are sent from
> the second run on. The same applies to each new branch, and to a repository you rename, because SDP
> creates new pipelines for the new name.

## Step 6: Link commits and pull requests to stories

SDP links a commit or pull request to a work item when the work item ID is at the start of its message
or title. These forms work:

| Where | Form | Example |
| --- | --- | --- |
| Commit messages | `us#<id>`, `qs#<id>`, `defect#<id>` | `us#1234: Add the login page` |
| Pull request titles | `feat#<id>` or `us#<id>` | `us#1234: Login page` |
| Branch names | `us#<id>/...` or `feat#<id>/...` | `us#1234/login-page` |

Your workspace's patterns can differ. An SDP workspace admin can confirm them in the workspace settings.
For a pull request that fixes a defect, start the title with the feature or story and name the defect
after it, such as `feat#100: Fix the login timeout (defect#200)`. Defect patterns don't apply to pull
request titles.

<!-- SCREENSHOT: workspace SCM commit patterns settings (redacted) -->

> **Merge with "Rebase and merge".** The integration picks commits by date. A merge commit or squash merge
> can bring in commits dated before the previous build, and those commits never reach SDP. Rebase and
> merge gives each commit a new date. Set it in **Settings > General > Pull Requests**: allow only
> **Rebase merging**.

## Step 7: Link tests to stories

The integration creates automated tests and runs in SDP from your JUnit results, but doesn't link them to
stories. The optional linking steps do that. Each test names the work item it covers as a JUnit property:

```xml
<testcase classname="checkout.cart.component" name="adds an item to the cart">
  <properties><property name="work_item" value="us#1234"/></properties>
</testcase>
```

After the results reach SDP, `link-tests-to-stories.py` finds each tagged test and adds the work item to
its **covered content**. The test then shows on the story's **Tests** tab. Links are only ever added, so
links made by hand in SDP are kept.

How you add the property depends on your test framework. Many JUnit reporters can write test annotations
or tags as properties.

**File tests under application modules with assignment rules.** SDP stores the JUnit `classname` as the
test's class, and leaves the package empty. In SDP's assignment rules, match on the class name with `*`
wildcards (not regular expressions), such as `checkout.*` for a module or `*.component` for a test type.
Saving a rule also applies it to existing tests. Our [testing conventions](../conventions/testing.md) show
a naming scheme that works well with rules.

## Step 8: Verify in SDP

Make a small change on a branch named for a story, such as `us#1234/try-integration`. Commit with
`us#1234: ...`, open a pull request titled `us#1234: ...`, and merge it with Rebase and merge. Then open
the story in SDP:

- **Commits** tab: your commit, after the second CI run on the branch or on `main`. Occasionally the
  integration skips the commit that triggered a run; see
  [IR-03](../issue-reports/IR-03-sdp-gha-integration-commits-missed-by-date.md). If yours is missing, make
  another small change and check that one arrives.
- **Pull Requests** tab: the pull request.
- **Tests** tab: tests tagged with the story, if you set up test linking.

<!-- SCREENSHOT: story with Commits, Pull Requests and Tests tabs populated (redacted) -->

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Sign-in or 401 errors | Check `SDP_CLIENT_ID` and `SDP_CLIENT_SECRET`, and that the key has the CI/CD Integration role in this workspace |
| SDP Integration never runs | The workflow isn't on the default branch yet, or the `workflows:` name doesn't match the CI workflow's `name:` |
| "Pipeline not found" | The first-run race. Keep the 30-second wait on `completed` events, then rerun the failed job |
| Deployment or lock permission errors | Add `deployments: write` to the integration workflow's permissions |
| No pipeline in SDP | Check `SDP_URL` (no path), `SDP_SHARED_SPACE` and `SDP_WORKSPACE`. Look at the integration job's log |
| No commits on the first run | Expected. Commits are sent from the second run of each pipeline |
| Some commits never reach SDP | Merge commits or squash merges: use Rebase and merge only. A commit can also occasionally be skipped by the integration itself; see [IR-03](../issue-reports/IR-03-sdp-gha-integration-commits-missed-by-date.md) |
| Commits not linked to a story | The message doesn't start with a pattern your workspace recognizes |
| No tests in SDP | The CI job didn't upload JUnit XML as `junit-results`, or the glob doesn't match. Check the artifact in the CI run |
| Test linking fails with HTTP 403 | The API key can't update tests in this workspace. Check its role |
| Pull requests from forks don't appear | By design. The workflows skip forks so they can't reach SDP |

**Normal log lines you can ignore:** `The received error had status code 401. Trying to authenticate...`
followed by `Signed in.` is the integration signing in. `digest-mismatch: error` in the download step is a
setting, not an error.

For more detail, set the action's `logLevel` input to `2` (debug) and rerun. Known platform issues and
workarounds are listed in our [issue reports](../issue-reports/).

## Security checklist

- [ ] SDP values are stored as repository secrets, never as variables or in code
- [ ] The API key is used only by this repository, with the CI/CD Integration role
- [ ] Workflows declare least-privilege `permissions`
- [ ] Third-party actions are pinned by commit SHA
- [ ] Fork pull requests need approval, and the workflows skip forks

## Beyond the basics

Most organizations soon need more than one repository and one workspace. Common next steps that need
planning around your teams and tools:

- Many repositories, workspaces or GitHub organizations
- GitHub Enterprise Server and self-hosted runners
- Existing pipelines and branching strategies
- Deployment and release tracking in SDP
- Running tests or pipelines from SDP (bidirectional integration)
- Test frameworks at scale, including Playwright, BDD and OpenText Functional Testing
- Security reviews, governance and audit requirements
- Migrating from OpenText ALM or other tools

[**Merito**](https://www.merito.com?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-guide-beyond)
designs and runs these integrations for enterprise and public sector teams, as an authorized OpenText
reseller and services partner.
[Book a consultation](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-guide-book-consultation)
to plan yours.
