#!/usr/bin/env node
import { chmodSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type ValidationResult = {
  errors: string[];
  warnings: string[];
  skills: string[];
};

const ALLOWED_FRONTMATTER_KEYS = new Set(["description", "name"]);
const AGENT_SPECIFIC_FRONTMATTER_KEYS = new Set(["allowed-tools", "argument-hint", "model", "tools"]);

export function parseFrontmatter(text: string): Record<string, string> | null {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) {
    return null;
  }

  const values: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const lineMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!lineMatch) {
      continue;
    }
    const key = lineMatch[1];
    const rawValue = lineMatch[2].trim();
    values[key] = rawValue.replace(/^["']|["']$/g, "");
  }
  return values;
}

export function walkFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
}

export function validateSkill(skillDir: string, result: ValidationResult): void {
  const skillName = basename(skillDir);
  const skillMd = join(skillDir, "SKILL.md");
  const openaiYaml = join(skillDir, "agents", "openai.yaml");

  result.skills.push(skillName);

  if (!existsSync(skillMd)) {
    result.errors.push(`${skillName}: missing SKILL.md`);
    return;
  }

  const text = readFileSync(skillMd, "utf8");
  const frontmatter = parseFrontmatter(text);
  if (!frontmatter) {
    result.errors.push(`${skillName}: missing YAML frontmatter`);
    return;
  }

  const keys = Object.keys(frontmatter).sort();
  const extraKeys = keys.filter((key) => !ALLOWED_FRONTMATTER_KEYS.has(key));
  if (extraKeys.length > 0) {
    result.errors.push(`${skillName}: unexpected frontmatter keys: ${extraKeys.join(", ")}`);
  }
  const agentSpecificKeys = keys.filter((key) => AGENT_SPECIFIC_FRONTMATTER_KEYS.has(key));
  if (agentSpecificKeys.length > 0) {
    result.errors.push(`${skillName}: remove agent-specific frontmatter keys for portability: ${agentSpecificKeys.join(", ")}`);
  }
  if (frontmatter.name !== skillName) {
    result.errors.push(`${skillName}: frontmatter name must match directory name`);
  }
  if (!frontmatter.description) {
    result.errors.push(`${skillName}: missing description`);
  }

  if (!existsSync(openaiYaml)) {
    result.warnings.push(`${skillName}: missing agents/openai.yaml`);
  } else {
    const metadata = readFileSync(openaiYaml, "utf8");
    if (!metadata.includes(`$${skillName}`)) {
      result.errors.push(`${skillName}: agents/openai.yaml default_prompt should mention $${skillName}`);
    }
  }

  for (const file of walkFiles(skillDir)) {
    if (file.endsWith(".py")) {
      result.errors.push(`${skillName}: Python script remains in JS skill: ${file}`);
    }
    if (file.endsWith(".ts") && file.includes(`${skillDir}/scripts/`)) {
      chmodSync(file, 0o755);
    }
  }
}

export function validateJsSkills(root = process.cwd()): ValidationResult {
  const result: ValidationResult = { errors: [], warnings: [], skills: [] };
  const jsSkillsDir = join(root, "js-skills");

  if (!existsSync(jsSkillsDir) || !statSync(jsSkillsDir).isDirectory()) {
    result.errors.push("Missing js-skills directory.");
    return result;
  }

  const skillDirs = readdirSync(jsSkillsDir)
    .map((name) => join(jsSkillsDir, name))
    .filter((path) => statSync(path).isDirectory())
    .sort();

  for (const skillDir of skillDirs) {
    validateSkill(skillDir, result);
  }

  return result;
}

export function main(root = process.cwd()): number {
  const result = validateJsSkills(root);

  for (const warning of result.warnings) {
    console.warn(`Warning: ${warning}`);
  }
  for (const error of result.errors) {
    console.error(`Error: ${error}`);
  }

  if (result.errors.length > 0) {
    return 1;
  }

  console.log(`Prepared ${result.skills.length} JavaScript skills: ${result.skills.sort().join(", ")}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main();
}
