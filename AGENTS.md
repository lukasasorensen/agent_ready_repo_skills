# Repository Instructions

This repository stores reusable Agent Skills. When asked to create or update a skill here, produce a portable `SKILL.md`-based skill in this repository first. Make local discovery links only when needed to test the skill with Codex, Claude Code, or GitHub Copilot.

## Skill Location

Use `~/code/rjls_skills/js-skills/<skill-name>/` as the canonical source location for JavaScript and TypeScript repository skills. In this workspace, that means creating or editing `./js-skills/<skill-name>/`.

Do not create new skills directly under `.agents/skills`, `.claude/skills`, or `.github/skills` as the primary implementation. Those locations are agent discovery/install locations, not the source layout for this repository.

For local testing only, symlink the repository skill into the discovery folder for the agent being tested:

- Codex: symlink `./js-skills/<skill-name>` to `.agents/skills/<skill-name>`.
- Claude Code: symlink `./js-skills/<skill-name>` to `.claude/skills/<skill-name>`.
- GitHub Copilot: symlink `./js-skills/<skill-name>` to `.agents/skills/<skill-name>` or `.github/skills/<skill-name>` depending on the surface being tested.

Prefer relative symlinks and keep the source skill directory as the only maintained source of truth. If symlinks are not appropriate for the target platform, copy the directory only for testing or installation, and update the source skill directory first.

## Skill Shape

Each skill must be a directory containing `SKILL.md`.

Allowed optional subdirectories:

- `scripts/`: deterministic helpers the agent can execute.
- `references/`: detailed documentation loaded only when needed.
- `assets/`: templates, images, fixtures, or other files used in outputs.
- `agents/openai.yaml`: optional Codex UI metadata and policy.

Do not add extra docs such as `README.md`, `QUICK_REFERENCE.md`, or changelogs inside a skill unless the user explicitly asks. The skill directory should contain only files needed by agents to perform the workflow.

## Naming

Use lowercase letters, digits, and hyphens only. Name the directory exactly the same as the `name` in `SKILL.md`.

Good names are short, action-oriented, and specific:

- `npm-to-pnpm`
- `review-api-security`
- `triage-linear-issue`

Avoid broad names like `coding-helper`, `best-practices`, or `project-tools`.

## SKILL.md Requirements

Write `SKILL.md` with YAML frontmatter containing only:

```yaml
---
name: skill-name
description: Clear description of what the skill does and exactly when agents should use it.
---
```

The `description` is the main trigger for Codex, Claude, and Copilot. Front-load the task, trigger words, supported contexts, and boundaries. Include "Use when..." language directly in the description because agents may only see metadata before deciding whether to load the full body.

The Markdown body should contain concise procedural instructions. Use imperative steps, explicit inputs and outputs, and concrete defaults. Avoid generic advice an agent already knows.

## Writing Standards

Ground each skill in real workflow knowledge:

- Start from concrete examples, existing runbooks, code review feedback, incidents, scripts, or repeated user instructions.
- Capture non-obvious decisions, edge cases, gotchas, and project conventions.
- Prefer procedures over declarations.
- Provide defaults instead of long menus of equal options.
- Match specificity to risk: fragile or destructive workflows need exact steps and validation gates; flexible workflows can leave room for judgment.

Keep `SKILL.md` lean. If it approaches 500 lines or contains detailed reference material, move the details into `references/` and tell the agent exactly when to read each file.

Good progressive-disclosure instruction:

```markdown
Read `references/publishing.md` before changing release automation or package publishing config.
```

Weak instruction:

```markdown
See references for more details.
```

## Scripts And Assets

Add scripts when repeated logic needs deterministic behavior or would otherwise be rewritten every run. Test every new or materially changed script.

Scripts should:

- accept explicit paths and options;
- print useful errors;
- avoid hidden network or destructive behavior;
- avoid hard-coded machine-specific paths;
- be referenced from `SKILL.md` with the exact command shape.

Do not tell agents to hand-edit generated files when a reliable tool can generate them.

## Cross-Agent Compatibility

Keep the core skill portable:

- Do not rely on agent-specific variables in the main workflow unless guarded by agent-specific notes.
- Do not add Claude-only frontmatter such as `allowed-tools`, `argument-hint`, or `model` unless the user explicitly asks for a Claude-specific skill.
- Do not add Copilot `allowed-tools` unless the user explicitly accepts the security tradeoff.
- Put Codex-specific presentation metadata in `agents/openai.yaml`, not in `SKILL.md` frontmatter.

If `agents/openai.yaml` is present, keep it consistent with `SKILL.md`. Include only useful UI metadata such as `display_name`, `short_description`, `default_prompt`, and optional policy/dependencies when needed.

## Validation

Before finishing a skill change:

1. Verify the source skill directory contains `SKILL.md`.
2. Check frontmatter has valid YAML and includes `name` and `description`.
3. Confirm the directory name matches the skill name.
4. Run or inspect any scripts touched by the change.
5. Re-read `SKILL.md` and remove generic filler, duplicated reference content, and stale instructions.
6. If available, run the relevant skill validator, such as `quick_validate.py` from the Codex `skill-creator` skill or `gh skill publish --dry-run` for Copilot-published skill repositories.

For local agent testing, verify the expected symlink or copied test install exists before starting the agent. For Copilot CLI, after installing or changing local skills, users may need `/skills reload` and `/skills info <skill-name>`. For Codex, restart Codex if automatic detection does not pick up changes. For Claude Code, restart or reload the session if live detection does not pick up changes.

## Source Guidance

These repository rules are based on the open Agent Skills best practices, Claude Code skills documentation, OpenAI Codex skills documentation, and GitHub Copilot agent skills documentation. When those tools change behavior, update this file and keep the instructions concrete.
