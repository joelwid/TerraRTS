---
name: terra-rts
description: Implement an explicitly assigned TerraRTS feature or bug ticket (F-NNN or B-NNN), or perform explicitly requested integration maintenance, through a tested pull request. Use when the owner asks to implement a ticket, not to select work autonomously.
---

# TerraRTS implementation workflow

## Invocation

Accept `implement F-001` or `implement B-001` with this skill. For `close F-001` or `close B-001`, follow the closure workflow below instead. For `integrate`, follow the separate integration workflow below instead. Require exactly one explicit ticket ID. If missing, ambiguous or unknown, ask the owner. Never select the next ticket automatically.

## 1. Preflight

- Read root AGENTS.md, backlog/README.md, assigned ticket and all project design/architecture/testing docs.
- Locate the unique Markdown file under backlog/features/, backlog/bugs/ or backlog/done/ by ID. Archived tickets are not eligible for implementation. Search all three directories when resolving dependencies; verify Done status and merged PR, not just folder membership. Use the individual ticket as the authoritative source of status, priority, dependencies and acceptance criteria.
- Require Ready status and all listed dependencies Done and merged. Ascending feature IDs are a recommended sequence, not a gate for dependency-free features. An explicitly assigned Ready feature with no dependencies may be implemented immediately, even while lower-numbered tickets are unfinished or running in parallel; do not ask for additional confirmation solely because of its ID. For features with dependencies, retain the approved sequence unless the owner explicitly permits deviation, and always require dependencies Done and merged.
- Check current branch, working tree, latest main and existing branches/PRs for overlapping work. Preserve unrelated user changes; stop if safe isolation is impossible.
- If Proposed, blocked, already implemented, or materially ambiguous, report the blocker and ask for clarification. Do not silently choose mechanics or balance values. An explicit owner decision may resolve a question; record it before proceeding.
- Summarize scope, dependencies and intended verification.

## 2. Implement

- Create a separate branch from current main, e.g. `feature/F-001-economic-speed` or `fix/B-001-short-title`. Never implement directly on main.
- Set only the assigned ticket status to In progress on the working branch.
- Implement only the assigned scope and acceptance criteria. Latest explicit owner-approved ticket decisions supersede conflicting older design proposals; otherwise preserve existing behavior.
- Keep TypeScript strict, simulation independent of Phaser, fixed-step and data-driven. Follow existing architecture and original placeholder asset policy.
- For bugs, reproduce the issue and add a regression test where practical. For features, cover normal behavior, edge cases and relevant interactions.
- Keep the game playable after this ticket alone; do not rely on unmerged future tickets. Avoid unrelated refactors, dependencies or balance changes.
- Update directly affected design sections, fixtures, UI and benchmark code only where necessary for correctness. Record approved deviations and numerical decisions in the assigned ticket; defer broader documentation consolidation to integration.

## Minimal changes and parallel implementation

- Assume independent tickets may be implemented concurrently. Modify only files necessary for the assigned behavior and verification.
- Never edit AGENTS.md, SKILL.md, other tickets or release summaries in an implementation PR. Legacy ticket instructions requiring index synchronization are superseded: the indexes have been removed. Do not recreate them.
- Prefer focused new test files following existing conventions. Modify shared tests, helpers and fixtures only when their behavior or compatibility actually requires it; avoid reorganizing existing suites.
- Run relevant existing benchmarks without rewriting recorded baselines merely because results change. Record results in the assigned ticket and PR. Change benchmark scenarios, assertions or code only when required for correctness or compatibility; do not weaken checks to hide regressions. Add focused benchmark coverage if necessary.
- Avoid unrelated cleanup, formatting, refactors and generated outputs. Review every changed file and remove unnecessary edits. Report unavoidable shared-file changes and potential conflicts.
- Do not sacrifice correctness, regression coverage or build stability to minimize diffs.

## 3. Verify

- Inspect package.json and project testing docs for actual commands. Install dependencies using the lockfile when needed.
- Run typecheck, full test suite and production build. Run relevant simulation/playthrough benchmarks for economy, combat, map or balance changes.
- For visible gameplay or UI changes, perform browser smoke/playtests when available; verify relevant acceptance criteria at normal and fast-forward speeds where applicable.
- Review the diff for scope, regressions and accidental generated files or secrets.
- Record actual commands, outcomes, test counts, benchmark results and limitations. Never claim checks ran if they did not. If required checks fail or cannot be run, report the blocker and do not present the work as ready for acceptance.

## 4. Submit for review

- Update the ticket acceptance checkboxes only for verified outcomes; record implementation notes and verification.
- When ready for review, set only the assigned ticket to In review, commit scoped changes, push the branch and open a PR targeting main with ticket ID in title.
- PR body: ticket link, summary, acceptance criteria, verification results, balance/design changes, known limitations and manual playtest instructions.
- Record the PR link in the ticket on the same branch and push that update.
- If GitHub access or PR creation is unavailable, report the exact limitation and provide the branch/commit and proposed PR text instead.
- Do not merge, deploy, publish private source or start another ticket without explicit owner authorization. Do not mark Done until owner acceptance and merge; after merge, use the closure workflow when authorized, or report that closure is pending.

## Ticket closure: `close F-NNN` or `close B-NNN`

- Close only an explicitly owner-accepted ticket whose implementation PR is confirmed merged into main. An explicit owner request to close a merged ticket counts as acceptance; do not infer acceptance from an unmerged PR.
- Start a separate documentation branch from current main. Set the ticket status to Done, record acceptance if not already recorded, and move the file from backlog/features/ or backlog/bugs/ to backlog/done/ using the same filename. Preserve ID, PR link, verification history and all other content.
- Ensure exactly one file exists for the ID across all three directories. Preserve relative links and fix necessary inbound references only; do not recreate indexes or touch unrelated tickets.
- Submit a small closure PR targeting main; do not auto-merge. If already archived, report that no action is needed. If acceptance or merge cannot be confirmed, leave the ticket in its active directory and report the blocker.
- During explicitly requested integration, archive accepted and merged tickets in the agreed batch using the same checks; no unrelated closure.

## 5. Final report

Report ticket ID, branch, PR link (if created), implemented behavior, actual verification results, unresolved issues and decisions requiring owner review. Stop after this ticket.

## Separate integration workflow: `integrate`

Run only on explicit owner request, preferably after a batch of related PRs has merged. Do not select or implement new features or bugs. Confirm the intended batch or use the merged changes since the last integration if unambiguous; ask if scope is unclear.

- Start a separate integration branch from current main; check concurrent work and avoid overlapping active PRs.
- Review merged tickets and their combined behavior. Reconcile affected design/release documentation, and refresh benchmark baselines with actual measured results and explanations. Never silently change balance targets or acceptance criteria.
- Run typecheck, full tests, build, relevant combined playthroughs/benchmarks and browser checks where available. Investigate interactions; report newly discovered defects for owner triage rather than silently expanding scope.
- Record commands, results, limitations and baseline changes in the integration PR. Submit for review without auto-merging or deploying. Do not mark unrelated tickets Done or change their scope; apply the closure workflow only to accepted, merged tickets in the agreed batch.
