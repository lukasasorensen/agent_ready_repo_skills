# RJLS Skills

## What are Agent Skills?

- Agent Skills are a lightweight, open format for extending AI agent capabilities with specialized knowledge and workflows.

- A Skill is a folder containing a system prompt markdown file (SKILL.md) that can inform the ai agent on a specific task

- Skills can also contain scripts, references, and assets

  - scripts: runnable script that ai can execute (normally python or bash)
  - references: optional documentation ai can choose to use (RAG like)
  - assets: place for assets for scripts, templates, etc

- Skills are a part of the "Open Agent SKills Standard"

More info at:
https://agentskills.io/home

Codex Skills: https://developers.openai.com/codex/skills

Claude Skills: https://support.claude.com/en/articles/12512176-what-are-skills

## What are RJLS Skills?

RJLS Skills are a set of skills for building secure integrations with AI which include skills for creating robust systems for an AI forward business.

### npm to pnpm

- `$npm-to-pnpm` skill instructs coding agents on how to migrate a `npm` based repository to the much more secure `pnpm`
  - includes reporting py script that greps repo for use of npm and detects repository frameworks / setup
  - includes validation py script to validate changes
  - includes specific references for specific framework instructions (React/NextJS)
