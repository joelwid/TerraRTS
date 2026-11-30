# F-017 — Add research facilities and replace population progression

- Status: Proposed
- Priority: TBD
- Target release: v0.2
- Dependencies: F-016
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Add research facilities and replace population progression.

## Desired behavior

Remove Residences, population thresholds/HUD/statistics. Agriculture: Forestry/Farm; Mining: Iron/Water/Silicon; High-Tech: Blacksmith/Factory. Each economic building max levels 1/2/3 at no research/facility L1/L2. Armory/Barracks/Defence Tower max 1/1/2. All basic buildings available without research. Individual upgrades still paid.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test all gates, removal of population dependencies, UI, retained upgrades after lab loss and level-1-only victory.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Confirm facility costs, times, footprints (proposed 2×2) and military L2 stats; preserve economic rates initially.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
