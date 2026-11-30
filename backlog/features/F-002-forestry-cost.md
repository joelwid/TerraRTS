# F-002 — Remove wood from Forestry construction costs

- Status: Done
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#10](https://github.com/joelwid/TerraRTS/pull/10)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Remove wood from Forestry construction costs.

## Desired behavior

Remove wood component of Forestry cost; retain other costs.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] Build Forestry with zero wood and sufficient other inputs; verify UI and actual debit agree.
- [x] Regression tests cover changed behavior.
- [x] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [x] Relevant design docs and backlog index updated.

## Open questions

A zero-wood recovery requires already fertile land and five available tools. The Terraformer still costs 10 wood and five tools.

## Implementation notes

The owner approved implementing F-002 in parallel with F-001.

## Verification and outcome

- The owner completed the manual playtest and approved marking F-002 Done in PR #10.
- `npm ci --cache /tmp/terrarts-npm`, `npm run typecheck`, `npm test` (95 tests) and `npm run build` passed. Vite reported its existing bundle-size warning.
- `npm run benchmark -- /tmp/terrarts-f002-results.json` passed all 11 economic scenarios and completed the combat and stress trials. Ten routes launched, and defended extraction yielded 30 iron with one repair and the nest still active. See the [timing comparison](../../docs/BALANCING.md#f-002-forestry-construction-cost).
- Production preview in Chromium at 1× and 2× showed a five-tool Forestry price and allowed placement with zero wood. Placement debited exactly five tools and wood stayed at zero.
