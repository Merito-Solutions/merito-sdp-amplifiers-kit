# Workflow templates

> [!NOTE]
> **For illustration only.** These files show how this repository connects GitHub Actions to SDP, and they
> are kept in sync with the repository's own workflows. SDP supports many other Git and CI/CD platforms,
> such as GitLab, Jenkins and Azure DevOps.
> [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-templates)
> about connecting your own tools.

- `ci.yml`: builds, tests and writes JUnit results
- `sdp-integration.yml`: sends pipeline runs and test results to SDP
- `link-tests-to-stories.py`: links tagged tests to the work items they cover
