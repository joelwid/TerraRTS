# F-015 — Introduce collectible surface resources and salvage

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-013
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce collectible surface resources and salvage.

## Desired behavior

Finite handcrafted natural piles and crash salvage, including raw and manufactured resources. Rover contact collects once directly into shared inventory. No cargo, return trips, respawn or automatic exploration. Safe nearby and riskier distant rewards.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test crossing pile even at fast-forward, single award, removal, non-Rover exclusion and inventory retention after Rover death.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm quantities, map distribution and visuals; scavenging supplements rather than replaces production.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
