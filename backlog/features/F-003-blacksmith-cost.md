# F-003 — Remove tools from Blacksmith construction costs

- Status: Done
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#12](https://github.com/joelwid/TerraRTS/pull/12)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Remove tools from Blacksmith construction costs.

## Desired behavior

Remove tools component of Blacksmith cost; retain other costs.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] Build Blacksmith with zero tools and sufficient other inputs; verify UI and debit.
- [x] Regression tests cover changed behavior.
- [x] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [x] Relevant design docs and backlog index updated.

## Open questions

No recipe changes.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

- The owner confirmed the playtest is complete.

- The Blacksmith construction cost is 15 wood and 10 iron. Placement and the build menu read the shared definition. The tool production recipe still consumes one wood and one iron per tool.
- The owner approved parallel implementation with F-001 and F-002. The benchmarks measure F-003 independently. Rerun them when combining the tickets because all three affect economic results.
- `npm ci`, `npm run typecheck`, `npm test` (96 tests), and `npm run build` passed. Vite reported its existing Phaser bundle-size warning.
- `npm run benchmark -- /tmp/terra-f003-results.json` passed ten launch scenarios, defended extraction, and the combat and stress scenarios. The economic rush finished in 17:14, down from 17:57. See [balance results](../../docs/BALANCING.md#f-003-blacksmith-construction-cost).
- Chromium 143 tested the production preview at 1× and 2× with accelerated frame timestamps. It spent the starting tools through normal build controls, then verified the Blacksmith menu price, valid placement at zero tools, and the exact inventory debit. The simulation regression also verified construction completes.
