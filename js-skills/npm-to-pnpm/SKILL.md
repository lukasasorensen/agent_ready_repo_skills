---
name: npm-to-pnpm
description: Convert JavaScript or TypeScript repositories from npm to pnpm. Use when an agent needs to migrate package-manager files, lockfiles, scripts, CI, Dockerfiles, workspace configuration, Node version/packageManager metadata, install commands, npm-specific docs, or dependency workflows from npm/package-lock.json/npm workspaces to pnpm/pnpm-lock.yaml/pnpm-workspace.yaml. Works in Codex, Claude Code, GitHub Copilot, and other Agent Skills-compatible environments.
---

# NPM to PNPM

## Agent Compatibility

Use this skill as a portable Agent Skill. Do not rely on Codex-only variables, Claude-only frontmatter, Copilot-only frontmatter, or agent-specific install paths.

When invoking bundled resources, resolve paths from the directory that contains this `SKILL.md`. For local shell commands, either run them from the skill directory or pass an absolute path to the script:

```bash
node scripts/audit_npm_to_pnpm.ts <repo>
node /absolute/path/to/js-skills/npm-to-pnpm/scripts/audit_npm_to_pnpm.ts <repo>
```

## Workflow

1. Inspect the repository before editing:
   - Run `rg --files -g 'package.json' -g 'package-lock.json' -g 'npm-shrinkwrap.json' -g '.npmrc' -g 'pnpm-lock.yaml' -g 'pnpm-workspace.yaml' -g 'package.json'`.
   - Run `node scripts/audit_npm_to_pnpm.ts <repo>` from this skill directory, or run the same script by absolute path, for a broader scan of package-manager references.
   - Read root `package.json`, existing workspace config, CI files, Dockerfiles, and docs that mention install commands.
2. Decide the migration shape:
   - Single package: set `packageManager` to a pinned pnpm version and generate `pnpm-lock.yaml`.
   - npm workspaces: create `pnpm-workspace.yaml` from root `workspaces`.
   - Existing pnpm files: preserve and update them; do not overwrite unrelated pnpm configuration.
3. Edit package-manager files:
   - Remove `package-lock.json` and `npm-shrinkwrap.json` after `pnpm-lock.yaml` is generated or already present.
   - Add or update `"packageManager": "pnpm@<version>"` in root `package.json`.
   - Keep lifecycle scripts unchanged unless they call `npm`, `npx`, or `npm-run-all` directly.
   - Convert direct package-manager invocations in scripts, CI, Docker, and docs.
4. Install and verify:
   - Prefer `corepack enable` when the repo does not already provision pnpm.
   - Run `pnpm install` to create `pnpm-lock.yaml`.
   - Run the repo's existing validation commands through pnpm, such as `pnpm test`, `pnpm lint`, `pnpm build`, or `pnpm -r test`.
   - If network access is unavailable, make all static edits and state that lockfile generation/validation still needs `pnpm install`.

## Command Conversions

Use this mapping unless repository-specific tooling says otherwise:

| npm | pnpm |
| --- | --- |
| `npm install` | `pnpm install` |
| `npm ci` | `pnpm install --frozen-lockfile` |
| `npm install <pkg>` | `pnpm add <pkg>` |
| `npm install -D <pkg>` | `pnpm add -D <pkg>` |
| `npm uninstall <pkg>` | `pnpm remove <pkg>` |
| `npm run <script>` | `pnpm <script>` or `pnpm run <script>` |
| `npm test` | `pnpm test` |
| `npm exec <cmd>` / `npx <cmd>` | `pnpm exec <cmd>` or `pnpm dlx <pkg>` |
| `npm -w <workspace> run <script>` | `pnpm --filter <workspace> <script>` |
| `npm run <script> --workspaces` | `pnpm -r <script>` |

Read `references/migration-checklist.md` when the repo has workspaces, CI, Docker, `.npmrc`, publishing config, or package-manager references outside `package.json`.

Read `references/angular.md` when the repo has `@angular/*`, `angular.json`, `.angular/`, `ng` scripts, or Angular CLI/Nx Angular targets.

Read `references/react.md` when the repo has `react` or `react-dom` without Next.js-specific project files, Create React App, Vite React, React Router, Remix-independent React apps, or scripts that invoke React tooling.

Read `references/vuejs.md` when the repo has `vue`, `@vue/*`, `vue.config.*`, `vite.config.*` with Vue plugins, Nuxt-independent Vue apps, or scripts that invoke Vue CLI/Vite Vue tooling.

Read `references/svelte.md` when the repo has `svelte`, `@sveltejs/*`, `svelte.config.*`, SvelteKit, or scripts that invoke `svelte-kit`, `vite`, or Svelte tooling.

Read `references/typescript.md` when the repo has `typescript`, `tsconfig*.json`, project references, declaration builds, `ts-node`, `tsx`, `tsc`, or TypeScript code generation scripts.

Read `references/nextjs.md` when the repo has `next` in dependencies or devDependencies, `next.config.*`, `app/`, `pages/`, `.next/`, or scripts that invoke `next`.

## Guardrails

- Preserve user changes and unrelated package versions.
- Do not hand-edit generated lockfile contents. Generate `pnpm-lock.yaml` with pnpm.
- Do not remove `.npmrc` blindly. Some registry/auth settings still apply to pnpm; translate only npm-only settings when necessary.
- Do not change runtime package code unless tests expose a pnpm-specific module-resolution issue.
- Avoid adding `node-linker=hoisted` unless required by a confirmed compatibility issue.
- Update documentation only where it gives concrete npm commands for this repository.

## Useful Commands

```bash
corepack enable
corepack prepare pnpm@latest --activate
pnpm install
pnpm install --frozen-lockfile
pnpm -r test
pnpm --filter <package-name> build
```
