---
name: add-js-linter
description: Add or repair linting for JavaScript and TypeScript npm or pnpm repositories. Use when an agent needs to install ESLint, detect existing JS/TS lint config, create a minimal ESLint flat config, add a package.json lint script, or support $optimize-js-repo-for-ai after it finds no linter in a JS repo. Works in Codex, Claude Code, GitHub Copilot, and other Agent Skills-compatible environments.
---

# Add JS Linter

## Agent Compatibility

Use this skill as a portable Agent Skill. Do not rely on Codex-only variables, Claude-only frontmatter, Copilot-only frontmatter, or agent-specific install paths.

When invoking bundled resources from another skill, resolve paths from the directory that contains that skill's `SKILL.md`.

## Scope

Use this skill for JavaScript and TypeScript repos that use npm or pnpm. Preserve the package manager already used by the repo.

Default to ESLint unless the user explicitly asks for another linter.

## Workflow

1. Inspect root `package.json`, lockfiles, source layout, and existing lint config.
2. Stop if the repo is not npm or pnpm.
3. If ESLint already exists, repair the smallest missing piece, usually the `lint` script.
4. If ESLint is missing, install it as a dev dependency.
5. Add a minimal `eslint.config.js` only when the repo does not already have ESLint config.
6. Add or update a `lint` script.
7. Run the lint command and report remaining lint failures without hiding them.

## Package Manager Commands

For npm:

```bash
npm install -D eslint @eslint/js globals typescript-eslint
```

For pnpm:

```bash
pnpm add -D eslint @eslint/js globals typescript-eslint
```

For plain JavaScript repos, `typescript-eslint` is optional. Include it when the repo has `tsconfig.json`, `.ts` files, or TypeScript dependencies.

## Config Defaults

Prefer ESLint flat config. For mixed JS/TS repos, create `eslint.config.js` like:

```js
const js = require("@eslint/js");
const globals = require("globals");
const tseslint = require("typescript-eslint");

module.exports = [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    ignores: ["dist/**", "build/**", "coverage/**", "node_modules/**"],
  },
];
```

For ESM-only repos with `"type": "module"`, use `eslint.config.mjs` and `import` syntax instead of CommonJS.

## Scripts

Use the broadest safe source glob for the repo:

```json
"lint": "eslint ."
```

If the repo has generated folders that ESLint does not ignore, add ignores to config rather than making a brittle script.

Do not add `--fix` to the default lint script. Keep enforcement separate from automatic modification.

## Guardrails

- Do not change package manager.
- Do not replace an existing ESLint config unless the user asks.
- Do not remove framework-specific lint plugins.
- Do not fix unrelated lint violations unless the user asks.
- Do not hand-edit lockfile internals.

## Validation

Run the repo's lint command:

```bash
npm run lint
```

or:

```bash
pnpm lint
```

If dependency installation is blocked by network access, make safe static edits only when possible and tell the user which install command remains.
