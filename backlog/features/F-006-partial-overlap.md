# F-006 — Allow partially overlapping territory expansion

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: F-005
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Allow partially overlapping territory expansion.

## Desired behavior

Outposts and Hubs require at least one footprint tile on currently claimed soil; all tiles free and buildable. Starting Outpost exempt. Claim on completion; other buildings require full claim.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Test zero/one/full overlap, occupied and invalid tiles, construction completion and loss of supporting claim.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

Clarify pending construction if supporting claim disappears; preserve existing cancellation rules where applicable.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
