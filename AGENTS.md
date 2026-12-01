# Agent instructions

Read all project docs before editing. Latest explicit owner-approved design decisions override older proposals within their approved scope.

## Work assignment

For feature or bug tickets (F-NNN or B-NNN), follow [.agents/skills/terra-rts/SKILL.md](.agents/skills/terra-rts/SKILL.md) and [backlog/README.md](backlog/README.md). This applies even when the agent client does not support skill invocation syntax. Implement exactly one explicitly assigned Ready ticket, with dependencies completed. Explicitly assigned Ready features without dependencies may run out of numerical order and in parallel without additional confirmation; retain the approved sequence for other features unless the owner permits deviation. Do not autonomously select work. An explicit integrate request authorizes only the separate integration workflow in the skill. For explicitly assigned roadmap work, implement one milestone at a time from docs/ROADMAP.md.

## Engineering constraints

Use TypeScript, Phaser 3, Vite and Vitest as proposed browser stack. Keep simulation independent of Phaser and data-driven. No backend, multiplayer, procedural maps, sprite animations or paid assets. Use original geometric placeholders. Keep each milestone or ticket runnable; add tests, run typecheck/tests/build, report actual results and unresolved issues. Update milestone status only when acceptance criteria pass. For backlog tickets, the individual ticket is authoritative; update only the assigned ticket and mark Done only after owner acceptance and merge. Discover tickets directly in backlog/features/ and backlog/bugs/; do not maintain or recreate aggregate indexes. Prefer minimal diffs and focused tests; run relevant benchmarks but defer baseline refresh and broad documentation consolidation to explicit integration work. Legacy ticket requirements to update indexes are superseded by this workflow. Document deviations and balance changes. Do not publish private source or deploy publicly without owner approval. Work on separate branches; integrate foundational interfaces before parallel dependent work. Do not auto-merge pull requests.
