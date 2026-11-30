# F-004 — Reduce agricultural footprints to 3×3

- Status: Ready
- Priority: TBD
- Target release: v0.2
- Dependencies: —
- PR: —

## Player feedback / motivation

Post-v0.1 playtests and owner-approved direction: explore, develop, fortify and escape. Reduce agricultural footprints to 3×3.

## Desired behavior

Forestry and Farm become 3×3; preserve rates and remaining costs. Update placement, rendering and map fixtures.

## Scope and non-goals

Implement only this ticket. Preserve unrelated mechanics and keep the game playable. Dependencies must be merged before implementation; Ready does not authorize starting work without assignment.

## Acceptance criteria

- [ ] Exactly nine claimed fertile free tiles suffice; invalid tiles reject placement; benchmarks remain runnable.
- [ ] Regression tests cover changed behavior.
- [ ] Typecheck, tests and build pass; relevant benchmarks updated and run.
- [ ] Relevant design docs and backlog index updated.

## Open questions

No fertility rule changes yet.

## Implementation notes

Read AGENTS.md and relevant docs. Owner-approved ticket behavior supersedes older design proposals within this scope. Clarify unresolved behavioral decisions before implementation; numerical examples are not final balance. Use a separate branch and submit a PR; do not auto-merge or deploy.

## Verification and outcome

Pending implementation.
