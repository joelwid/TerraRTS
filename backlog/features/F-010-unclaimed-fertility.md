# F-010 — Fertilize unclaimed territory

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: F-009
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Fertilize unclaimed territory.

## Desired behavior

Fertility independent of claim status; darker green unclaimed fertile tiles, lighter green claimed fertile tiles. Future Hubs use same coverage system.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Claim/unclaim does not erase covered fertility; coverage loss removes it; agricultural placement still requires claim.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Update overlays, minimap and tooltips.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
