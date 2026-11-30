# F-005 — Introduce Outposts and replace starting Hub

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce Outposts and replace starting Hub.

## Desired behavior

Add cheap 2×2 claiming/scanning Outpost; start with one instead of Hub. Preserve existing Hub functionality until F-012 and starting-command defeat/connectivity until F-007.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] New match starts with Outpost; expansion and scanning work; existing victory path remains playable.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm cost, radius, HP and build time; migrate map and fixtures.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
