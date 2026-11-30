# F-008 — Introduce passive emergency resource generation

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-005, F-007
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce passive emergency resource generation.

## Desired behavior

Guarantee small passive crucial resource income while a command building survives; additional Outposts do not multiply emergency income. Hub bonus implemented with F-012.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Recover from zero stock of crucial resources; loss of original transfers safety net; no Outpost spam multiplier.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm resource types/rates and transfer rule; example wood 2, iron 1, tools 1 per real minute at new 1×.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
