# F-011 — Make geological scanning coverage continuous

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-005
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Make geological scanning coverage continuous.

## Desired behavior

Replace permanent scan coverage with active coverage from operational Geo Scanners and command buildings; overlapping coverage survives loss.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test coverage removal, overlap, inactive sources, re-scan and consistent map/UI state.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Decide whether remembered deposits remain visible and whether extraction requires active scan; claimed tiles already scanned by command buildings.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
