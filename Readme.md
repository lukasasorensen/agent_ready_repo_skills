# RJLS Skills

## What are Agent Skills?

- Agent Skills are a lightweight, open format for extending AI agent capabilities with specialized knowledge and workflows.

- A Skill is a folder containing a system prompt markdown file (SKILL.md) that can inform the ai agent on a specific task

- Skills can also contain scripts, references, and assets

  - scripts: runnable script that ai can execute (this repo uses TypeScript for JavaScript skills)
  - references: optional documentation ai can choose to use (RAG like)
  - assets: place for assets for scripts, templates, etc

- Skills are a part of the "Open Agent SKills Standard"

More info at:
https://agentskills.io/home

Codex Skills: https://developers.openai.com/codex/skills

Claude Skills: https://support.claude.com/en/articles/12512176-what-are-skills

## Testing Skills Locally With Codex

Keep JavaScript skill source directories under `./js-skills/`, for example `./js-skills/npm-to-pnpm/`.
Use `setup-codex-skill.sh` to link a JavaScript skill into a Codex discovery location.

For repo-local Codex testing:

```bash
./setup-codex-skill.sh npm-to-pnpm
```

This creates:

```text
.agents/skills/npm-to-pnpm -> ../../js-skills/npm-to-pnpm
```

For user-global Codex testing across repositories:

```bash
./setup-codex-skill.sh npm-to-pnpm --scope global
```

The script verifies that `js-skills/<skill-name>/SKILL.md` exists and that the `name:` in
the skill frontmatter matches the directory name. Use `--dry-run` to preview
changes and `--force` to replace an existing symlink or empty target directory.

After linking, run `/skills` in Codex to confirm the skill is visible. Restart
Codex if the new or updated skill is not detected automatically.

## What are RJLS Skills?

RJLS Skills are a set of skills for building secure integrations with AI which include skills for creating robust systems for an AI forward business.

### npm to pnpm

- `$npm-to-pnpm` skill instructs coding agents on how to migrate a `npm` based repository to the much more secure `pnpm`
  - includes reporting TypeScript script that greps repo for use of npm and detects repository frameworks / setup
  - includes specific references for specific framework instructions (React/NextJS)
