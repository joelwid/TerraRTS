# F-007 — Revise territory connectivity and defeat conditions

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: F-005
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Revise territory connectivity and defeat conditions.

## Desired behavior

All completed operational Outposts/Hubs independently support territory; no original-root connectivity requirement. Defeat only when last completed command building is destroyed. Prevent demolition bypass.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Destroy original with another completed command building: no defeat; destroy last: defeat; unfinished buildings do not prevent defeat; overlapping claims survive.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Define last-building voluntary demolition consistently (proposed: disallow).

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
