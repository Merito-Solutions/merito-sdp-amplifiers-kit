<div align="center">

<a href="https://www.merito.com?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=logo">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/merito-logo-dark.svg">
    <img src="docs/assets/merito-logo-light.svg" alt="Merito" width="260">
  </picture>
</a>

# Merito SDP Amplifiers Kit

**Extensions that amplify OpenText™ Core Software Delivery Platform.**<br>
Sidebar plugins, toolbar buttons, grid tabs, Aviator chips and scripted widgets, built by [Merito](https://www.merito.com?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=intro).

[![CI](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FMerito-Solutions%2Fmerito-sdp-amplifiers-kit%2Fbadges%2Ftests.json)](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/ci.yml?query=branch%3Amain)
[![Tests linked to stories](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FMerito-Solutions%2Fmerito-sdp-amplifiers-kit%2Fbadges%2Ftraceability.json)](docs/conventions/testing.md#how-sdp-organizes-and-classifies-our-tests)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FMerito-Solutions%2Fmerito-sdp-amplifiers-kit%2Fbadges%2Fcoverage.json)](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/ci.yml?query=branch%3Amain)
[![SDP Integration](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/sdp-integration.yml/badge.svg)](https://github.com/Merito-Solutions/merito-sdp-amplifiers-kit/actions/workflows/sdp-integration.yml)
<br>
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![OpenText Core SDP 27.1](https://img.shields.io/badge/OpenText%20Core%20SDP-27.1-0b3d91)](#supported-versions)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-d97757)](https://claude.com/claude-code)
[![Actions pinned by SHA](https://img.shields.io/badge/actions-pinned%20by%20SHA-success)](.github/workflows)

[Extension types](#extension-types) ·
[Featured Amplifiers](#featured-amplifiers) ·
[How it's built](#how-its-built) ·
[Supported versions](#supported-versions) ·
[About Merito](#about-merito)

</div>

---

## Why Amplifiers?

OpenText Core Software Delivery Platform (SDP) is where enterprise teams plan, build, test and release
software. Every team works a little differently, and the fastest way to close that gap is to bring the
right information and actions to the screens people already use.

**Amplifiers** do exactly that. They are focused extensions, built on SDP's own external action framework,
that add the panels, buttons, tabs, AI prompts and dashboard widgets your teams need, without leaving SDP
and without changing the platform.

- **Native to SDP.** Every Amplifier uses a supported SDP extension point, so it looks and behaves like
  part of the product.
- **Every extension type covered.** One kit, one SDK and one set of conventions for all five SDP external
  action types.
- **Enterprise-ready by default.** Least-privilege CI, actions pinned by commit SHA, no secrets in code and
  full traceability from requirement to test.
- **Built by SDP specialists.** Merito implements, migrates and runs OpenText delivery platforms for
  enterprise and public sector teams.

## Extension types

| | Type | What it adds to SDP | Status |
| :---: | --- | --- | --- |
| 🧭 | **Sidebar Plugins** | Context-aware side panels next to a module or an entity's details | In development |
| 🔘 | **Toolbar Buttons** | One-click actions on the selected entities in a list or in details | In development |
| 🗂️ | **Grid Tabs** | Extra tabs with a grid of related entities, filtered by context | In development |
| ✨ | **Aviator Chips** | Ready-made prompt chips for OpenText™ Software Delivery Aviator | In development |
| 📊 | **Scripted Widgets** | Dashboard widgets that combine SDP data with data from other tools | Parked |

## Featured Amplifiers

| Amplifier | Type | What it does |
| --- | --- | --- |
| **[Story Readiness](extensions/sidebar/story-readiness)** | Sidebar Plugin | Checks a story's readiness (description, acceptance criteria, estimate and test coverage) and suggests fixes before planning |
| **[Traceability](extensions/sidebar/traceability)** | Sidebar Plugin | Shows a story's chain from tests to runs to defects in one panel, with coverage gaps flagged |
| **[Feature Work Items](extensions/sidebar/feature-work-items)** | Sidebar Plugin | Lists the stories, defects and quality stories under the selected features |
| **[WSJF](extensions/sidebar/wsjf)** | Sidebar Plugin | Shows a feature's WSJF score and cost of delay, and updates its job size |
| **Bulk Triage** | Sidebar Plugin | Applies triage actions to many selected items at once from the list view, then refreshes the list |

The kit also includes an **Amplifier SDK** with templates for every extension type, and plugins inspired
by OpenText's own extension examples, with credit. Screenshots will be added here as each Amplifier ships.

## How it's built

The kit is a working example of an **agentic software delivery lifecycle** on SDP. Work is planned in SDP,
built with [Claude Code](https://claude.com/claude-code), and every commit, pull request, pipeline run and
test result flows back to the SDP work item it belongs to.

```mermaid
flowchart LR
    A["📋 Plan<br/>Feature and story in SDP"] --> B["🤖 Build<br/>Claude Code picks up the story"]
    B --> C["🔀 Review<br/>Pull request with work item IDs"]
    C --> D["⚙️ Verify<br/>GitHub Actions CI"]
    D --> E["📈 Report<br/>Runs, tests and commits in SDP"]
    E --> A
```

**End-to-end traceability, automated.** Branches, commits and pull requests carry SDP work item IDs, so SDP
links them to the right story. CI results reach SDP through the official
[OpenText GitHub Actions integration](https://github.com/opentext/sdp-github-actions-integration), and every
automated test declares the story it covers, so SDP shows test coverage on each story.

```mermaid
flowchart LR
    subgraph GitHub
        PR["Pull request<br/>tagged with the story ID"] --> CI["CI workflow<br/>JUnit results"]
        CI --> INT["SDP Integration workflow"]
    end
    subgraph SDP["OpenText Core SDP"]
        P["Pipeline runs"]
        T["Automated tests"]
        S["Stories and features"]
    end
    INT -- "pipeline status" --> P
    INT -- "test results" --> T
    INT -- "test-to-story links" --> S
    PR -- "commits and pull requests" --> S
```

**Quality gates on every change:**

- CI runs on every pull request and on every merge to `main`, and reports to SDP.
- Every automated test is tagged with its story and linked in SDP automatically. The badge above shows
  how many tests are linked.
- Test classes follow one naming convention and are filed under the matching SDP application module. See
  [docs/conventions/testing.md](docs/conventions/testing.md).
- Every work item is estimated in story points that count the people as well as the agent. See
  [Estimating agentic work](docs/conventions/estimation.md).
- Repository safety checks run on every build. Tenant URLs, IDs and credentials live only in GitHub
  secrets.
- Secret scanning blocks credentials and SDP tenant values at commit time and again in CI, with GitHub
  push protection as a final guard.

**Want the same traceability for your own teams?** Whatever Git and CI/CD tools you use, Merito can
connect them to SDP so commits, pipelines and test results land on the right work items.
[Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=readme-pipeline).
For background on how this repository is connected, see the
[GitHub to SDP setup notes](docs/integration/github-sdp-setup.md).

## Supported versions

| Component | Version |
| --- | --- |
| OpenText Core Software Delivery Platform | 27.1 (SaaS) |
| OpenText SDP GitHub Actions integration | 26.4.0 |

New SDP releases are verified as they roll out. Known platform issues and their workarounds are tracked in
[docs/issue-reports](docs/issue-reports).

## Repository layout

```text
packages/sdk/              Amplifier SDK shared by every extension
templates/                 Starting points for new Amplifiers (pnpm create-plugin)
extensions/
  sidebar/                 Sidebar Plugins
  toolbar-button/          Toolbar Buttons
  grid-tab/                Grid Tabs
  aviator-chip/            Aviator Chips
  scripted-widget/         Scripted Widgets
tests/                     Component, API and end-to-end tests
docs/conventions/          Engineering conventions
docs/integration/          GitHub to SDP setup guide and workflow templates
docs/issue-reports/        Known platform issues and workarounds
.github/workflows/         CI and SDP integration
```

## Project status

The kit is in active development. The delivery pipeline, SDP integration and test traceability are live,
and so is the Amplifier SDK (URL context, SDP events and REST, with a mocked SDP for tests). The first
sidebar plugins are next, and `pnpm create-plugin` has a template for each of the five extension types. Watch or star the repository to follow along.

Contributions follow the conventions in [CONTRIBUTING.md](CONTRIBUTING.md). Pull requests from forks are
not accepted.

## About Merito

[**Merito**](https://www.merito.com?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=about) delivers application quality and security across the software
delivery lifecycle. As an **authorized OpenText reseller and services partner**, Merito helps enterprise and
public sector teams get more out of OpenText delivery platforms:

- **Implementation** of OpenText Core Software Delivery Platform
- **Upgrade and migration**, including ALM to Software Delivery Management transitions
- **DevOps consulting** and CI/CD integration
- **Managed services, premium support, and training and enablement**
- **Custom extensions** like the Amplifiers in this kit

**Public sector:** Merito is available through **GSA MAS** (47QSWA18D008F) and **NASA SEWP V**.

Merito is headquartered in Boulder, Colorado, with offices in Bellevue, Washington and London, and
delivers across North America, EMEA and LATAM.

<div align="center">

[![Book a consultation](https://img.shields.io/badge/Book%20a%20consultation-f04120?style=for-the-badge)](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=book-consultation)
[![Visit merito.com](https://img.shields.io/badge/Visit%20merito.com-2d8182?style=for-the-badge)](https://www.merito.com?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=visit-website)
[![Contact us](https://img.shields.io/badge/Contact%20us-2d8182?style=for-the-badge)](https://www.merito.com/contact-us?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=contact-us)

</div>

## License

Copyright 2026 Merito Solutions, Inc., doing business as Merito. Licensed under the
[Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) for attributions, which must be kept in
redistributions and derivative works.

OpenText, Core Software Delivery Platform and Aviator are trademarks or registered trademarks of Open Text
Corporation or its affiliates. They are used here only to identify the products this kit works with.
