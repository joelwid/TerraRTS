# F-001 — Accelerate economic simulation

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Accelerate economic simulation.

## Desired behavior

Double economic progress per fixed 100ms simulation step: production and recipe inputs, construction, upgrades, recruitment and Spaceport timers. Keep movement, combat, alien respawn and other combat timers at old 1×. Pause/1×/2× remain; fast forward runs twice as many fixed steps per wall second.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test old 40 iron/4 min becomes 2 min at 1× and 1 min at 2×; movement and combat unchanged at 1× and doubled at 2×; pause freezes progress; recipes preserve ratios.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

No changes to costs, damage or pile quantities.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
