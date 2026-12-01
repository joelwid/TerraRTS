# F-005 — Introduce Outposts and replace starting Hub

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: —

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

- [ ] New matches start with one completed 2×2 Outpost instead of a Hub and unchanged starting inventory.
- [ ] Additional Outposts are buildable at the specified cost, footprint, construction duration and health; completed Outposts claim and scan using the specified radii and existing mechanics.
- [ ] Outposts have no upgrades, integrated defence or terraforming.
- [ ] Existing Hub remains buildable and unchanged; starting Outpost inherits existing connectivity and defeat rules.
- [ ] Starting map and fixtures preserve access to essential resources; existing victory path remains playable.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks run; change benchmark code only where necessary for compatibility or correctness.
- [ ] Directly affected design documentation updated where necessary; follow current skill for ticket finalization.

## Open questions

None blocking implementation. Initial specifications agreed; final balance deferred to F-019.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
