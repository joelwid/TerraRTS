# TerraRTS backlog

Post-v0.1 playtest feedback and future work. This is not a commitment to implement every idea.

- [Feature tickets](features/)
- Bug tickets: `bugs/` (created when the first bug is recorded)
- [Resolved tickets](done/)
- [Feature template](templates/FEATURE.md)
- [Bug template](templates/BUG.md)

## Workflow

Capture feedback first, clarify scope with the owner, then mark a task Ready when its acceptance criteria are agreed. Use stable IDs F-001, B-001 etc. (separate sequences, never reuse IDs). Store individual tasks in features/F-001-short-title.md or bugs/B-001-short-title.md. Include the move to done/ with the original filename and proposed Done status in the implementation PR once required checks pass. Owner merge makes the ticket accepted and archived on main. Both feature and bug IDs remain reserved across all three directories; preserve history and PR links.

Statuses: Proposed, Ready, In progress, In review, Done, Deferred. Priorities: P0 critical blocker, P1 high, P2 normal, P3 low; TBD until triaged. Target release is optional.

## Agent workflow

Read root AGENTS.md, relevant design docs and the assigned item. Implement only explicitly assigned Ready items on separate branches; do not select work or expand scope without owner approval. Check dependencies and overlapping work before starting. Explicitly assigned Ready features with no dependencies may be implemented out of numerical order and in parallel without additional confirmation solely due to ticket order. Keep separate branches and stop for genuine dependency or overlapping-work blockers. Clarify unresolved design decisions instead of silently choosing new mechanics. Explicit owner-approved scope changes supersede old design proposals; otherwise preserve existing constraints.

Add regression tests, run typecheck, tests and build, and run relevant benchmarks for simulation or balance changes. Record actual verification, limitations and PR links in the item. The individual ticket is authoritative for status, priority, dependencies and verification. Discover tickets and dependencies by filename across features/, bugs/ and done/. Archived tickets are not implementation candidates. No aggregate indexes are maintained; ignore legacy requirements to update them. Generate summaries on demand. Keep blocked or incomplete tickets active and In review. When ready for acceptance, include the proposed Done status, archive move and PR link in the same implementation PR. The owner merges to accept the ticket; no separate closure PR is required. Check dependency completion on latest main and confirm the dependency PR is merged; an open PR's proposed Done status never qualifies. Do not auto-merge or deploy. Update directly affected design sections only when necessary. Prefer focused tests; run relevant benchmarks without rewriting baselines unless required for correctness. Record results in the assigned ticket and PR. Avoid unrelated shared-file changes.

## Integration

Use the skill's explicit `integrate` command after merged batches to consolidate documentation, refresh measured benchmark baselines and verify combined behavior in a separate PR. Do not automatically implement new tickets or merge.
