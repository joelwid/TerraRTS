# F-005 — Introduce Outposts and replace starting Hub

- Status: Done
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: [#17](https://github.com/joelwid/TerraRTS/pull/17)

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Introduce Outposts and replace starting Hub.

## Desired behavior

Introduce a separate, buildable Outpost and replace the starting Hub with one completed Outpost. Additional Outposts expand territory. The existing Hub remains buildable with unchanged functionality until F-012.

### Approved initial specifications

| Attribute | Value |
| --- | --- |
| Footprint | 2×2 tiles |
| Construction cost | 15 wood, 10 iron, 5 tools |
| Construction time | 10 wall-clock seconds at new 1× (20 economic seconds under F-001's multiplier) |
| Claim radius | 8 tiles |
| Scan radius | 8 tiles |
| Health | 500 HP |
| Integrated defence / terraforming | None |
| Upgrades | None |

Use existing radius geometry and claim/scan mechanics. Keep starting inventory unchanged. Adjust starting map and fixtures only as needed to preserve essential resource access and a playable opening. Values are provisional until F-019.

The starting Outpost inherits the original starting Hub's connectivity and defeat role until F-007. Preserve existing placement rules until F-006, scanning persistence until F-011, and all unrelated mechanics. Do not introduce emergency production (F-008), fortified Hub mechanics (F-012), or Rover replacement (F-014).

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [x] New matches start with one completed 2×2 Outpost instead of a Hub and unchanged starting inventory.
- [x] Additional Outposts are buildable at the specified cost, footprint, construction duration and health; completed Outposts claim and scan using the specified radii and existing mechanics.
- [x] Outposts have no upgrades, integrated defence or terraforming.
- [x] Existing Hub remains buildable and unchanged; starting Outpost inherits existing connectivity and defeat rules.
- [x] Starting map and fixtures preserve access to essential resources; existing victory path remains playable.
- [x] Regression tests cover changed behavior.
- [x] Typecheck, tests and build pass; relevant benchmarks run; change benchmark code only where necessary for compatibility or correctness.
- [x] Directly affected design documentation updated where necessary; follow current skill for ticket finalization.

## Open questions

None blocking implementation. Initial specifications agreed; final balance deferred to F-019.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

- The starting Outpost is anchored at (47, 47) inside the former Hub footprint. Existing deposits and stock remain in place. The vertical benchmark's second Factory moved from (42, 52) to (53, 45) to stay within connected territory.
- Finished expansion Outposts use the existing Hub refund convention of 50% per resource, rounded down. Unfinished Outposts refund the full cost on cancellation.
- Verified on Node 24.22.3 with `npm ci --cache /tmp/terrarts-npm`, `npm run typecheck`, `npm test` (102 passed), `npm run build` (existing Phaser bundle size warning), and `git diff --check`.
- The test suite on the starting main commit had 12 existing failures from stale economic timing or rate expectations and a missing clock import. The test corrections use the current economy rules and retain exact launch tick assertions.
- `npm run benchmark -- /tmp/terrarts-f005.json` completed all ten launch scenarios (8:25.0–14:16.0), defended extraction, the stress run, and combat and nest trials. The saved baseline was left for integration.
- Production Chromium smoke checked the starting Outpost, Hub and Outpost build menu entries, placement, cost, completion, and the absence of an upgrade action. Measured 9.98 seconds at 1× and 5.00 seconds at 2×, with zero browser errors. Rocket victory was verified headlessly.
