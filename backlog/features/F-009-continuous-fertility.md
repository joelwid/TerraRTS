# F-009 — Make terraforming coverage continuous

- Status: In review
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#16](https://github.com/joelwid/TerraRTS/pull/16)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Make terraforming coverage continuous.

## Desired behavior

Replace permanent fertility with coverage from completed operational Terraformers (and future Hubs). Loss of coverage removes fertility; farms/forestries pause and resume automatically.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] Test completion, destruction, demolition, overlapping coverage, inactive sources and recovery.
- [x] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [x] Relevant design docs updated. The current backlog workflow supersedes the index requirement.

## Open questions

Keep claimed-only behavior until F-010.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Completed, connected Terraformers continuously cover claimed, buildable tiles within their existing radius. Overlapping coverage survives the loss of one source. Farms and Forestry keep their batch progress while any tile in the footprint lacks fertility. The selection HUD reports the missing fertility. No balance values changed.

- Eight focused checks passed, covering completion, demolition, combat destruction, overlapping sources, claim loss and recovery, placement, and batch resumption.
- `npm run build` passed with the existing Vite bundle-size warning.
- Production Chromium smoke passed at 1× and 2×. Forestry produced after completion, paused after Terraformer demolition, and resumed after replacement. No page exceptions occurred.
- `npm run benchmark` passed. All ten victory times and the defended-extraction checkpoint matched main. The economic rush finished at 8:25, compact vertical at 13:56.4, and territory recovery at 9:10. Existing scenarios and recorded baselines were kept.
- `npm test` reported 90 passed and 12 failed. Untouched main (`e72f2f0`) reproduced the same 12 failures (87 passed), covering missing `SimulationClock` references and stale economy assertions.
- `npm run typecheck` reported the same missing `SimulationClock` import in the existing economy test on both branches. The ticket remains In review pending green required checks.
