# npm-to-pnpm Skill

This skill helps agents convert JavaScript and TypeScript repositories from npm to pnpm. It is meant to guide repository migrations that may touch package metadata, lockfiles, workspace config, CI, Dockerfiles, docs, and scripts.

## Files

- `js-skills/npm-to-pnpm/SKILL.md`: The main instructions agents read when the skill is invoked.
- `js-skills/npm-to-pnpm/references/migration-checklist.md`: Extra details for migrations with workspaces, CI, Docker, `.npmrc`, or other package-manager touchpoints.
- `js-skills/npm-to-pnpm/references/nextjs.md`: Extra details for Next.js repositories.
- `js-skills/npm-to-pnpm/scripts/audit_npm_to_pnpm.ts`: A helper script that scans a repo and prints npm-to-pnpm migration clues.
- `js-skills/npm-to-pnpm/agents/openai.yaml`: Codex UI metadata for the skill list and default prompt.

## How To Use The Audit Script

Run it against a repository root:

```bash
node js-skills/npm-to-pnpm/scripts/audit_npm_to_pnpm.ts /path/to/repo
```

The script reports:

- `package.json` files and whether they contain workspaces, `packageManager`, or npm/npx script references.
- npm and pnpm lock/workspace files.
- text references to commands such as `npm ci`, `npm install`, `npm run`, and `npx`.

The script does not edit files. It is intentionally an audit tool so agents can inspect the migration surface before making changes.

## Typical Migration Flow

1. Run the audit script.
2. Read the root `package.json`, CI files, Dockerfiles, `.npmrc`, and docs flagged by the audit.
3. Add or update `"packageManager": "pnpm@<version>"`.
4. Convert npm commands to pnpm commands.
5. Add `pnpm-workspace.yaml` for npm workspaces when needed.
6. Generate `pnpm-lock.yaml` with `pnpm install`.
7. Run the repository's tests/builds through pnpm.

## Validation

Validate the skill structure with the Codex skill creator validator when its dependencies are available:

```bash
python3 /home/lukas/.codex/skills/.system/skill-creator/scripts/quick_validate.py js-skills/npm-to-pnpm
```

That validator requires `PyYAML` in the Python environment.
