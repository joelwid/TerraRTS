# F-016 — Introduce research progression system

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce research progression system.

## Desired behavior

Data-driven global research categories, one facility per category, initial construction plus one upgrade. Unlocks permit individually purchased upgrades; no upkeep or research currency. Operational appropriate-level facility required to initiate new upgrades; existing upgraded buildings retain capabilities.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test category isolation, duplicate restriction, level gating, destruction and recovery; preserve population progression until F-017.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

No player-facing incomplete migration; use tests or internal interfaces until F-017.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
