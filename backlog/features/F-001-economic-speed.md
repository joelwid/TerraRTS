# F-001 — Accelerate economic simulation

- Status: Done
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#9](https://github.com/joelwid/TerraRTS/pull/9)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Accelerate economic simulation.

## Desired behavior

Double economic progress per fixed 100ms simulation step: production and recipe inputs, construction, upgrades, recruitment and Spaceport timers. Keep movement, combat, alien respawn and other combat timers at old 1×. Pause/1×/2× remain; fast forward runs twice as many fixed steps per wall second.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] Test old 40 iron/4 min becomes 2 min at 1× and 1 min at 2×; movement and combat unchanged at 1× and doubled at 2×; pause freezes progress; recipes preserve ratios.
- [x] Regression tests cover changed behavior.
- [x] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [x] Relevant design docs and backlog index updated.

## Open questions

No changes to costs, damage or pile quantities.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

- Owner playtest completed.
- A completed Iron Mine produced 40 iron in two wall-clock minutes at 1× and one minute at 2×. Tests checked the pause boundary, recipe stock ratios, and equivalent movement and damage at equal simulation time.
- `npm run typecheck`, `npm test` (97 tests), and `npm run build` passed. Vite reported the existing Phaser chunk-size warning.
- `npm run benchmark -- /tmp/f001-results.json` completed all 11 strategy scenarios and the combat checks. The defended mine produced 60 iron in three minutes with one repair. [Benchmark comparison](../../docs/BALANCING.md#f-001-v02-benchmark)
- Chromium smoke-tested the production build. It verified the Iron Mine tooltip, construction and output at 1×, faster output at 2×, and a frozen clock on pause. The smoke test ended after the opening mine check.
