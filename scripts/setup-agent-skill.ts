#!/usr/bin/env node
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  rmdirSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type AgentName = "codex" | "claude" | "copilot";
export type ScopeName = "repo" | "global";
export type CopilotSurface = "github" | "agents";

export type SetupOptions = {
  agent: AgentName;
  skillName: string;
  scope: ScopeName;
  surface: CopilotSurface;
  force: boolean;
  dryRun: boolean;
  root: string;
  home: string;
};

export type LinkPlan = {
  agent: AgentName;
  scope: ScopeName;
  target: string;
  source: string;
  relativeSource: string;
};

export function usage(): string {
  return `Usage:
  node scripts/setup-agent-skill.ts <skill-name> --agent codex|claude|copilot [--scope repo|global] [--surface github|agents] [--force] [--dry-run]

Creates a discovery symlink for a JavaScript skill in this repository.

Defaults:
  --scope repo
  --surface github  Copilot repo-local links use .github/skills by default

Examples:
  node scripts/setup-agent-skill.ts npm-to-pnpm --agent codex
  node scripts/setup-agent-skill.ts npm-to-pnpm --agent claude
  node scripts/setup-agent-skill.ts npm-to-pnpm --agent copilot
  node scripts/setup-agent-skill.ts npm-to-pnpm --agent copilot --surface agents
`;
}

function repoRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), "..");
}

export function parseArgs(argv = process.argv, env = process.env): SetupOptions | { error: string; help?: boolean } {
  const args = argv.slice(2);
  let agent: AgentName | null = null;
  let skillName = "";
  let scope: ScopeName = "repo";
  let surface: CopilotSurface = "github";
  let force = false;
  let dryRun = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    switch (arg) {
      case "-h":
      case "--help":
        return { error: "", help: true };
      case "--agent": {
        const value = args[index + 1];
        if (!isAgent(value)) {
          return { error: "--agent requires codex, claude, or copilot" };
        }
        agent = value;
        index += 1;
        break;
      }
      case "--scope": {
        const value = args[index + 1];
        if (value !== "repo" && value !== "global") {
          return { error: "--scope requires repo or global" };
        }
        scope = value;
        index += 1;
        break;
      }
      case "--surface": {
        const value = args[index + 1];
        if (value !== "github" && value !== "agents") {
          return { error: "--surface requires github or agents" };
        }
        surface = value;
        index += 1;
        break;
      }
      case "--force":
        force = true;
        break;
      case "--dry-run":
        dryRun = true;
        break;
      default:
        if (arg?.startsWith("-")) {
          return { error: `unknown option: ${arg}` };
        }
        if (skillName) {
          return { error: `expected one skill name, got extra argument: ${arg}` };
        }
        skillName = arg ?? "";
    }
  }

  if (!skillName) {
    return { error: "missing skill name" };
  }
  if (!agent) {
    return { error: "missing --agent" };
  }

  return {
    agent,
    skillName,
    scope,
    surface,
    force,
    dryRun,
    root: repoRoot(),
    home: env.HOME ?? "",
  };
}

function isAgent(value: string | undefined): value is AgentName {
  return value === "codex" || value === "claude" || value === "copilot";
}

export function parseFrontmatterName(skillFile: string): string | null {
  const text = readFileSync(skillFile, "utf8");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return null;
  }

  for (const line of match[1].split(/\r?\n/)) {
    const lineMatch = line.match(/^name:\s*(.*)$/);
    if (lineMatch) {
      return lineMatch[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

export function planLink(options: SetupOptions): LinkPlan {
  const source = join(options.root, "js-skills", options.skillName);
  let parent: string;

  if (options.scope === "repo") {
    if (options.agent === "claude") {
      parent = join(options.root, ".claude", "skills");
    } else if (options.agent === "copilot" && options.surface === "github") {
      parent = join(options.root, ".github", "skills");
    } else {
      parent = join(options.root, ".agents", "skills");
    }
  } else {
    if (options.agent === "copilot") {
      throw new Error("global scope is not supported for Copilot; use --scope repo");
    }
    if (!options.home) {
      throw new Error("HOME is required for global scope");
    }
    parent = join(options.home, options.agent === "claude" ? ".claude" : ".agents", "skills");
  }

  const target = join(parent, options.skillName);
  return {
    agent: options.agent,
    scope: options.scope,
    target,
    source,
    relativeSource: relative(parent, source).split("\\").join("/"),
  };
}

export function validateSkillSource(options: SetupOptions, plan: LinkPlan): void {
  if (!/^[a-z0-9-]+$/.test(options.skillName)) {
    throw new Error("skill name must use lowercase letters, digits, and hyphens only");
  }
  if (!existsSync(plan.source) || !statSync(plan.source).isDirectory()) {
    throw new Error(`skill directory not found: ${plan.source}`);
  }

  const skillFile = join(plan.source, "SKILL.md");
  if (!existsSync(skillFile)) {
    throw new Error(`missing SKILL.md: ${skillFile}`);
  }

  const declaredName = parseFrontmatterName(skillFile);
  if (declaredName !== options.skillName) {
    throw new Error(`SKILL.md name '${declaredName ?? ""}' does not match directory '${options.skillName}'`);
  }
}

export function ensureLink(plan: LinkPlan, options: SetupOptions): string {
  validateSkillSource(options, plan);

  if (existsSync(plan.target) || isSymlink(plan.target)) {
    const current = lstatSync(plan.target);
    if (current.isSymbolicLink()) {
      const currentTarget = readlinkSync(plan.target);
      const absoluteCurrent = resolve(dirname(plan.target), currentTarget);
      if (currentTarget === plan.relativeSource || absoluteCurrent === plan.source) {
        return `ok: symlink already exists: ${plan.target} -> ${currentTarget}`;
      }
      if (!options.force) {
        throw new Error(`symlink already exists with a different target: ${plan.target} -> ${currentTarget}`);
      }
      if (!options.dryRun) {
        rmSync(plan.target);
      }
    } else {
      if (!options.force) {
        throw new Error(`target already exists and is not a symlink: ${plan.target}`);
      }
      if (!current.isDirectory() || directoryHasEntries(plan.target)) {
        throw new Error(`refusing to replace non-empty target: ${plan.target}`);
      }
      if (!options.dryRun) {
        rmdirSync(plan.target);
      }
    }
  }

  if (!options.dryRun) {
    mkdirSync(dirname(plan.target), { recursive: true });
    symlinkSync(plan.relativeSource, plan.target, "dir");
  }

  const prefix = options.dryRun ? "ok: would create" : "ok: created";
  return `${prefix} ${plan.agent} ${plan.scope} symlink: ${plan.target} -> ${plan.relativeSource}`;
}

function isSymlink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

function directoryHasEntries(path: string): boolean {
  try {
    return statSync(path).isDirectory() && readdirSync(path).length > 0;
  } catch {
    return false;
  }
}

export function main(argv = process.argv): number {
  const options = parseArgs(argv);
  if ("error" in options) {
    if (options.help) {
      console.log(usage());
      return 0;
    }
    console.error(`error: ${options.error}`);
    console.error(usage());
    return 2;
  }

  try {
    const plan = planLink(options);
    console.log(ensureLink(plan, options));
    return 0;
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main();
}
