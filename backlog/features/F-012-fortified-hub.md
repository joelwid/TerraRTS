# F-012 — Redesign Hub as fortified command center

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-005, F-006, F-007, F-008, F-009, F-010, F-011
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Redesign Hub as fortified command center.

## Desired behavior

Separate expensive 3×3 Hub, claims and scans, fertilizes continuously, generates extra resources, high durability and integrated automatic long-range defence. No Outpost conversion. Rover replacement follows F-014.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Verify all coverage and income, automatic defence using existing combat timing, loss of effects on destruction, separate construction and peaceful victory.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm costs, HP, times, ranges and output. Illustrative claim/scan/fertility/defence radii 12/14/7/9; dedicated infrastructure remains useful.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
