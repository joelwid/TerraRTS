# F-004 — Reduce agricultural footprints to 3×3

- Status: Done
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#11](https://github.com/joelwid/TerraRTS/pull/11)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Reduce agricultural footprints to 3×3.

## Desired behavior

Forestry and Farm become 3×3; preserve rates and remaining costs. Update placement, rendering and map fixtures.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] Exactly nine claimed fertile free tiles suffice; invalid tiles reject placement; benchmarks remain runnable.
- [x] Regression tests cover changed behavior.
- [x] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [x] Relevant design docs and backlog index updated.

## Open questions

No fertility rule changes yet.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

- Owner identified this merged ticket as resolved for backlog archival; implementation PR #11 was confirmed merged. No new playtest was performed during archival.

- Forestry and Farm share the data-driven 3×3 footprint across placement, occupancy, and rendering. Construction costs, build times, fertility rules, and production rates are unchanged.
- The agricultural benchmark routes place the Farm at (46, 50), where the former fourth column would overlap the adjacent Terraformer and Forestry.
- The owner approved implementing F-004 in parallel with the earlier tickets.
- `npm run typecheck`, `npm test` (96 tests), and `npm run build` passed. Vite reported its bundle size warning.
- `npm run benchmark -- /tmp/terra-f004-results.json` passed all 11 scenarios and the combat, nest, and stress checks. The economic rush launched at 17:57, the compact route at 28:14, and the optimized vertical route at 23:14.
- Chromium 156 production preview passed. Forestry at 1× and Farm at 2× showed a 3×3 footprint, rejected infertile ground, accepted terraformed ground, and occupied the inner corner while leaving an adjacent tile free. No page errors.
