# F-014 — Enable Rover replacement

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-012, F-013
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Enable Rover replacement.

## Desired behavior

Any operational Outpost or Hub can recruit replacement only if no live or pending Rover exists globally; spawn adjacent, wait if blocked. No loss of collected inventory.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test simultaneous requests, cancellation, destruction, blocked spawn and replacement from either building.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm modest cost/time (example 10 iron, 5 tools); ensure recovery possible.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
