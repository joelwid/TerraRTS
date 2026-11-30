# TerraRTS backlog

Post-v0.1 playtest feedback and future work. This is not a commitment to implement every idea.

- [Features](FEATURES.md)
- [Bugs](BUGS.md)
- [Feature template](templates/FEATURE.md)
- [Bug template](templates/BUG.md)

## Workflow

Capture feedback first, clarify scope with the owner, then mark a task Ready when its acceptance criteria are agreed. Use stable IDs F-001, B-001 etc. (separate sequences, never reuse IDs). Store individual tasks in features/F-001-short-title.md or bugs/B-001-short-title.md and link them in the corresponding index. Keep completed items for history.

Statuses: Proposed, Ready, In progress, In review, Done, Deferred. Priorities: P0 critical blocker, P1 high, P2 normal, P3 low; TBD until triaged. Target release is optional.

## Agent workflow

Read root AGENTS.md, relevant design docs and the assigned item. Implement only explicitly assigned Ready items on separate branches; do not select work or expand scope without owner approval. Check dependencies and overlapping work before starting. Explicitly assigned Ready features with no dependencies may be implemented out of numerical order and in parallel without additional confirmation solely due to ticket order. Keep separate branches and stop for genuine dependency or overlapping-work blockers. Clarify unresolved design decisions instead of silently choosing new mechanics. Explicit owner-approved scope changes supersede old design proposals; otherwise preserve existing constraints.

Add regression tests, run typecheck, tests and build, and run relevant benchmarks for simulation or balance changes. Record actual verification, limitations and PR links in the item. Keep its index row synchronized. Set In review when submitting a PR; mark Done only after acceptance and merge. Do not auto-merge or deploy. Update relevant design documentation when approved behavior changes.
