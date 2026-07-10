---
name: optimize-js-repo-for-ai
description: Interactive guide for optimizing JavaScript and TypeScript npm or pnpm repositories for AI-assisted development. Use when an agent needs to analyze package manager, linter, formatter, and Husky status; ask the user guided multiple-choice setup questions; delegate missing linting to $add-js-linter; delegate missing formatting to $add-js-formatter; and add Husky pre-commit checks that enforce code standards before AI or human commits. Works in Codex, Claude Code, GitHub Copilot, and other Agent Skills-compatible environments.
---

# Optimize JS Repo For AI

## Agent Compatibility

Use this skill as a portable Agent Skill for JavaScript and TypeScript repositories only. Do not rely on Codex-only variables, Claude-only frontmatter, Copilot-only frontmatter, or agent-specific install paths.

Resolve bundled resources from the directory containing this `SKILL.md`. Run the analyzer with:

```bash
node scripts/analyze_js_repo.ts <repo>
```

or:

```bash
node /absolute/path/to/js-skills/optimize-js-repo-for-ai/scripts/analyze_js_repo.ts <repo>
```

## Workflow

1. Run `node scripts/analyze_js_repo.ts <repo>` before editing.
2. Read the report and JSON block.
3. If the report says npm or pnpm is not supported, stop and tell the user: "This skill currently supports npm and pnpm JavaScript/TypeScript repos only."
4. If no linter is detected, ask the linter question exactly as a multiple-choice prompt:
   - Add Eslint (Recommended)
   - Do not Add Linter
   - Chat about this
5. If the user chooses "Add Eslint (Recommended)", use `$add-js-linter` to set up ESLint, then rerun the analyzer.
6. If no formatter is detected, ask the formatter question exactly as a multiple-choice prompt:
   - Prettier (Recommended)
   - Eslint
   - Do not add Formatter
   - Chat about this
7. If the user chooses "Prettier (Recommended)" or "Eslint", use `$add-js-formatter` to set up that formatter path, then rerun the analyzer.
8. After linter and formatter decisions are complete, explain Husky briefly and ask:
   - Install Husky
   - Cancel
9. If the user chooses "Install Husky", add or update Husky to run the repo's standards checks before commit.
10. Run validation commands and summarize results.

If the current interface does not support rendered multiple-choice controls, write the options as a short numbered list and wait for the user's choice.

## Analyzer Contract

The analyzer reports:

- Package manager: npm, pnpm, yarn, bun, unknown, and whether this skill supports it.
- Linter: whether one is detected, likely tools, lint script, and evidence.
- Formatter: whether one is detected, likely tools, and evidence.
- Husky: whether `.husky/` and `.husky/pre-commit` exist.
- `NEXT_ACTION`: the recommended next branch for the agent.

Trust the analyzer for first-pass routing, but inspect the files it cites before editing.

## User Prompts

When no linter is detected, say:

```text
No linter detected in repo. Would you like me to add one?

1. Add Eslint (Recommended)
2. Do not Add Linter
3. Chat about this
```

When no formatter is detected, say:

```text
No Formatter found in repo. Would you like me to add one?

1. Prettier (Recommended)
2. Eslint
3. Do not add Formatter
4. Chat about this
```

Before installing Husky, say:

```text
I can now add Husky. Husky installs Git hooks for this repo, so we can run checks like linting before a commit is created. This is useful with AI-assisted coding because fast local checks catch style and quality issues before they enter history.

1. Install Husky
2. Cancel
```

If the user chooses "Chat about this", discuss tradeoffs and then ask the same decision again once the user is ready.

## Husky Implementation

Preserve the existing package manager. Do not convert npm to pnpm or pnpm to npm in this skill.

For npm:

- Add `husky` as a dev dependency.
- Add or preserve `"prepare": "husky"` in root `package.json`.
- Create or update `.husky/pre-commit` to run `npm run lint` when a lint script exists.
- If a formatter check script exists, ask before adding it to pre-commit.

For pnpm:

- Add `husky` as a dev dependency.
- Add or preserve `"prepare": "husky"` in root `package.json`.
- Create or update `.husky/pre-commit` to run `pnpm lint` when a lint script exists.
- If a formatter check script exists, ask before adding it to pre-commit.

For an existing Husky setup:

- Read every existing `.husky/*` hook before editing.
- Append the missing standard check only if it is not already enforced.
- Preserve custom commands, comments, and shell style.

## Guardrails

- Stop on Yarn, Bun, missing `package.json`, or ambiguous package-manager ownership.
- Do not install linter or formatter packages directly from this skill; use `$add-js-linter` and `$add-js-formatter`.
- Do not add tests, type checks, CI, or staged-file tooling unless the user explicitly asks.
- Do not hand-edit generated lockfile internals.
- Do not overwrite existing hook behavior.
- Do not advertise bypassing hooks in repo files.
- Report any network limitation that prevents dependency installation or lockfile updates.

## Validation

After setup, rerun:

```bash
node scripts/analyze_js_repo.ts <repo>
```

Then run the checks that Husky will call, usually:

```bash
npm run lint
```

or:

```bash
pnpm lint
```

If a formatter check was added, run that script too.
