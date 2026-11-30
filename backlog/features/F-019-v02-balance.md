# F-019 — Rebalance and validate v0.2 gameplay

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-001 through F-018
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Rebalance and validate v0.2 gameplay.

## Desired behavior

Review all changed costs, rates, map, research, salvage, military and Spaceport. Update automated playthroughs and benchmarks; validate peaceful, horizontal, vertical and exploration-assisted paths, recovery and defeat.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Run typecheck/tests/build and relevant benchmarks; record actual match times, resource bottlenecks, strategy comparisons and browser playtests; document limitations.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm target match duration and balance acceptance criteria with owner; no automatic deployment.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
