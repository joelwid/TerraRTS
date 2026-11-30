---
name: terra-rts
description: Implement an explicitly assigned TerraRTS feature or bug ticket (F-NNN or B-NNN), from backlog validation through tested pull request. Use when the owner asks to implement a ticket, not to select work autonomously.
---

# TerraRTS implementation workflow

## Invocation

Accept `implement F-001` or `implement B-001` with this skill. Require exactly one explicit ticket ID. If missing, ambiguous or unknown, ask the owner. Never select the next ticket automatically.

## 1. Preflight

- Read root AGENTS.md, backlog/README.md, the relevant backlog index, assigned ticket and all project design/architecture/testing docs.
- Locate the unique Markdown file under backlog/features/ or backlog/bugs/ by ID. Check index and ticket agree.
- Require Ready status and all listed dependencies Done and merged. Ascending feature IDs are a recommended sequence, not a gate for dependency-free features. An explicitly assigned Ready feature with no dependencies may be implemented immediately, even while lower-numbered tickets are unfinished or running in parallel; do not ask for additional confirmation solely because of its ID. For features with dependencies, retain the approved sequence unless the owner explicitly permits deviation, and always require dependencies Done and merged.
- Check current branch, working tree, latest main and existing branches/PRs for overlapping work. Preserve unrelated user changes; stop if safe isolation is impossible.
- If Proposed, blocked, already implemented, or materially ambiguous, report the blocker and ask for clarification. Do not silently choose mechanics or balance values. An explicit owner decision may resolve a question; record it before proceeding.
- Summarize scope, dependencies and intended verification.

## 2. Implement

- Create a separate branch from current main, e.g. `feature/F-001-economic-speed` or `fix/B-001-short-title`. Never implement directly on main.
- Set ticket and index status to In progress on the working branch.
- Implement only the assigned scope and acceptance criteria. Latest explicit owner-approved ticket decisions supersede conflicting older design proposals; otherwise preserve existing behavior.
- Keep TypeScript strict, simulation independent of Phaser, fixed-step and data-driven. Follow existing architecture and original placeholder asset policy.
- For bugs, reproduce the issue and add a regression test where practical. For features, cover normal behavior, edge cases and relevant interactions.
- Keep the game playable after this ticket alone; do not rely on unmerged future tickets. Avoid unrelated refactors, dependencies or balance changes.
- Update affected design docs, fixtures, UI and benchmarks as needed. Document approved deviations and numerical decisions.

## 3. Verify

- Inspect package.json and project testing docs for actual commands. Install dependencies using the lockfile when needed.
- Run typecheck, full test suite and production build. Run relevant simulation/playthrough benchmarks for economy, combat, map or balance changes.
- For visible gameplay or UI changes, perform browser smoke/playtests when available; verify relevant acceptance criteria at normal and fast-forward speeds where applicable.
- Review the diff for scope, regressions and accidental generated files or secrets.
- Record actual commands, outcomes, test counts, benchmark results and limitations. Never claim checks ran if they did not. If required checks fail or cannot be run, report the blocker and do not present the work as ready for acceptance.

## 4. Submit for review

- Update the ticket acceptance checkboxes only for verified outcomes; record implementation notes and verification. Keep index status synchronized.
- When ready for review, set both to In review, commit scoped changes, push the branch and open a PR targeting main with ticket ID in title.
- PR body: ticket link, summary, acceptance criteria, verification results, balance/design changes, known limitations and manual playtest instructions.
- Record the PR link in the ticket on the same branch and push that update.
- If GitHub access or PR creation is unavailable, report the exact limitation and provide the branch/commit and proposed PR text instead.
- Do not merge, deploy, publish private source or start another ticket without explicit owner authorization. Do not mark Done until owner acceptance and merge; after merge, report if a separate index/ticket status update is still required.

## 5. Final report

Report ticket ID, branch, PR link (if created), implemented behavior, actual verification results, unresolved issues and decisions requiring owner review. Stop after this ticket.
