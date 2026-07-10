#!/usr/bin/env node
import { chmodSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";

type ValidationResult = {
  errors: string[];
  warnings: string[];
  skills: string[];
};

const ROOT = process.cwd();
const JS_SKILLS_DIR = join(ROOT, "js-skills");

function parseFrontmatter(text: string): Record<string, string> | null {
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

function walkFiles(dir: string): string[] {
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

function validateSkill(skillDir: string, result: ValidationResult): void {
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
  const extraKeys = keys.filter((key) => !["description", "name"].includes(key));
  if (extraKeys.length > 0) {
    result.errors.push(`${skillName}: unexpected frontmatter keys: ${extraKeys.join(", ")}`);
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

function main(): number {
  const result: ValidationResult = { errors: [], warnings: [], skills: [] };

  if (!existsSync(JS_SKILLS_DIR) || !statSync(JS_SKILLS_DIR).isDirectory()) {
    console.error("Missing js-skills directory.");
    return 1;
  }

  const skillDirs = readdirSync(JS_SKILLS_DIR)
    .map((name) => join(JS_SKILLS_DIR, name))
    .filter((path) => statSync(path).isDirectory())
    .sort();

  for (const skillDir of skillDirs) {
    validateSkill(skillDir, result);
  }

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

process.exitCode = main();
