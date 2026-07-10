---
name: add-js-formatter
description: Add or repair formatting for JavaScript and TypeScript npm or pnpm repositories. Use when an agent needs to install Prettier, configure formatter scripts, detect existing JS/TS formatter setup, optionally use ESLint as the formatter path, or support $optimize-js-repo-for-ai after it finds no formatter in a JS repo. Works in Codex, Claude Code, GitHub Copilot, and other Agent Skills-compatible environments.
---

# Add JS Formatter

## Agent Compatibility

Use this skill as a portable Agent Skill. Do not rely on Codex-only variables, Claude-only frontmatter, Copilot-only frontmatter, or agent-specific install paths.

When invoking bundled resources from another skill, resolve paths from the directory that contains that skill's `SKILL.md`.

## Scope

Use this skill for JavaScript and TypeScript repos that use npm or pnpm. Preserve the package manager already used by the repo.

Default to Prettier. Use ESLint as the formatter only when the user chose "Eslint" or the repo already standardizes on ESLint `--fix` for formatting.

## Workflow

1. Inspect root `package.json`, lockfiles, existing formatter config, ESLint config, and source layout.
2. Stop if the repo is not npm or pnpm.
3. If a formatter already exists, repair the smallest missing piece, usually format scripts.
4. If the user chose Prettier, install and configure Prettier.
5. If the user chose ESLint, add formatting scripts around ESLint `--fix` only if ESLint is already configured.
6. Run the check command and report any failures.

## Prettier Setup

For npm:

```bash
npm install -D prettier
```

For pnpm:

```bash
pnpm add -D prettier
```

Add `.prettierrc.json` only when no Prettier config exists:

```json
{
  "semi": true,
  "singleQuote": false,
  "trailingComma": "es5"
}
```

Add `.prettierignore` if the repo does not already ignore generated files:

```gitignore
node_modules
dist
build
coverage
.next
```

Add scripts:

```json
"format": "prettier . --write",
"format:check": "prettier . --check"
```

## ESLint Formatter Path

Use this path only when ESLint is configured.

Add scripts:

```json
"format": "eslint . --fix",
"format:check": "eslint ."
```

Explain to the user that ESLint formatting usually covers fixable lint rules, while Prettier is a dedicated code formatter.

## Guardrails

- Do not change package manager.
- Do not overwrite existing Prettier, Biome, or EditorConfig settings.
- Do not install ESLint from this skill; use `$add-js-linter` first if ESLint is missing.
- Do not run write-format commands without the user's consent when there are many existing unformatted files.
- Do not hand-edit lockfile internals.

## Validation

Run the formatter check:

```bash
npm run format:check
```

or:

```bash
pnpm format:check
```

If the user approved applying formatting, run:

```bash
npm run format
```

or:

```bash
pnpm format
```

If dependency installation is blocked by network access, make safe static edits only when possible and tell the user which install command remains.
