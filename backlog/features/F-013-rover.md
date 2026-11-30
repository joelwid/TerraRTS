# F-013 — Introduce exploration Rover

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-001, F-005
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce exploration Rover.

## Desired behavior

Start with one unarmed controllable Rover, faster than military, travels unclaimed land, uses existing selection/pathfinding, vulnerable to aliens. No upkeep or underground scanning.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test spawn, movement, no attacks, alien targeting and destruction without defeat; old combat feel retained.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm speed, HP (example 150), surface discovery presentation; no fog-of-war overhaul or automation.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
