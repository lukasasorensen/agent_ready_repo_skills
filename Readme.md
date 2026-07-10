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

## Testing Skills Locally

Keep JavaScript skill source directories under `./js-skills/`, for example `./js-skills/npm-to-pnpm/`.
Use `scripts/setup-agent-skill.ts` to link a JavaScript skill into an agent discovery location.

For repo-local Codex testing:

```bash
pnpm setup:agent-skill npm-to-pnpm --agent codex
```

This creates:

```text
.agents/skills/npm-to-pnpm -> ../../js-skills/npm-to-pnpm
```

For repo-local Claude Code testing:

```bash
pnpm setup:agent-skill npm-to-pnpm --agent claude
```

This creates:

```text
.claude/skills/npm-to-pnpm -> ../../js-skills/npm-to-pnpm
```

For repo-local GitHub Copilot testing:

```bash
pnpm setup:agent-skill npm-to-pnpm --agent copilot
```

This creates:

```text
.github/skills/npm-to-pnpm -> ../../js-skills/npm-to-pnpm
```

For Copilot surfaces that use `.agents/skills`, pass:

```bash
pnpm setup:agent-skill npm-to-pnpm --agent copilot --surface agents
```

For user-global Codex or Claude Code testing across repositories:

```bash
pnpm setup:agent-skill npm-to-pnpm --agent codex --scope global
pnpm setup:agent-skill npm-to-pnpm --agent claude --scope global
```

The script verifies that `js-skills/<skill-name>/SKILL.md` exists and that the `name:` in the skill frontmatter matches the directory name. Use `--dry-run` to preview changes and `--force` to replace an existing symlink or empty target directory.

The legacy Codex helper remains available:

```bash
./setup-codex-skill.sh npm-to-pnpm
```

After linking, use the target agent's skill listing or reload command to confirm the skill is visible. Restart the agent if the new or updated skill is not detected automatically.

## Validating Skills

Run the repository checks before publishing or copying skills:

```bash
pnpm setup:js-skills
pnpm test
```

Skills must keep portable `SKILL.md` frontmatter with only `name` and `description`. Agent-specific UI metadata belongs in optional agent metadata files such as `agents/openai.yaml`, not in `SKILL.md`.

## What are RJLS Skills?

RJLS Skills are a set of skills for building secure integrations with AI which include skills for creating robust systems for an AI forward business.

### npm to pnpm

- `$npm-to-pnpm` skill instructs coding agents on how to migrate a `npm` based repository to the much more secure `pnpm`
  - includes reporting TypeScript script that greps repo for use of npm and detects repository frameworks / setup
  - includes specific references for specific framework instructions (React/NextJS)
