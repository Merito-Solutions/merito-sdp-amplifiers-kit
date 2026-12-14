# Estimating agentic work

How the Merito SDP Amplifiers Kit sizes work items in OpenText Core Software Delivery Platform (SDP) when
most of the code is written by an AI agent.

## Why estimation changes

On a traditional team, story points mostly stand in for the time it takes to write the code. When an agent
writes the code, that part becomes the cheapest. What still takes effort is everything around it:
understanding the platform, deciding what to build, and confirming that it works in the real system.

## What a story point means here

A story point is the **relative effort to take a work item from New to Done**, verified on `main`. It
includes the people as well as the agent: decisions, reviews, uploads and checks in the tenant all count.

Three things drive the estimate:

| Factor | What it covers |
| --- | --- |
| **Complexity** | How many modules, concepts and edge cases are involved, and how much testing it takes to cover them |
| **Uncertainty** | Undocumented platform behavior, vendor issues, and anything only the live tenant can confirm |
| **Human involvement** | Decisions, reviews and hands-on checks, and how many rounds of feedback the work is likely to need |

Size on its own, such as lines of code or number of files, matters only through those three. A large,
predictable change can score lower than a small one that depends on how the platform behaves.

## The scale

Points follow a Fibonacci scale, so the gaps grow with the uncertainty.

| Points | Meaning |
| --- | --- |
| **1** | Trivial, with no unknowns and no decisions |
| **2** | Small and well understood, following an existing pattern |
| **3** | One focused piece of work with full tests and a clear spec |
| **5** | Several parts, or reads and writes against SDP, with some unknowns |
| **8** | Cross-cutting, with real platform uncertainty or several rounds of checks in the tenant |
| **13** | Too big to estimate well: split it first |

Defects and quality stories use the same scale. Standing work items that stay open for the life of the
project, such as dependency updates, have no points.

## Reading the numbers

Points are relative to this project. They show how our own sprints compare over time, and which features
and product areas take the most effort. They aren't comparable to another team's velocity, human or
agentic.

Work items finished before estimation began were sized afterward, based on what the work actually
involved, and are marked as estimated retroactively in SDP.
