#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { relative, resolve, join, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";

export type PackageJson = {
  workspaces?: unknown;
  packageManager?: string;
  scripts?: Record<string, unknown>;
  __error__?: string;
};

const SKIP_DIRS = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  ".pnpm-store",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
  ".turbo",
]);

const TEXT_EXTS = new Set([
  "",
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".md",
  ".mdx",
  ".txt",
  ".sh",
  ".bash",
  ".zsh",
  ".ps1",
  ".Dockerfile",
  ".dockerfile",
  ".mk",
]);

const IMPORTANT_NAMES = new Set([
  "Dockerfile",
  "Makefile",
  "Taskfile.yml",
  "Taskfile.yaml",
  "Jenkinsfile",
  ".npmrc",
  ".pnpmrc",
  "package.json",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
]);

const NEEDLES = [
  "npm ",
  "npm ci",
  "npm install",
  "npm run",
  "npx ",
  "package-lock.json",
  "npm-shrinkwrap.json",
];

export function isTextCandidate(path: string): boolean {
  return IMPORTANT_NAMES.has(basename(path)) || TEXT_EXTS.has(extname(path));
}

export function rel(path: string, root: string): string {
  return relative(root, path).split("\\").join("/");
}

export function walkFiles(root: string): string[] {
  const files: string[] = [];

  function walk(current: string): void {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          walk(join(current, entry.name));
        }
        continue;
      }

      const path = join(current, entry.name);
      if (entry.isFile()) {
        files.push(path);
      }
    }
  }

  walk(root);
  return files;
}

export function loadPackage(path: string): PackageJson {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
  } catch (error) {
    return { __error__: error instanceof Error ? error.message : String(error) };
  }
}

export function printPackageFiles(root: string, files: string[]): void {
  console.log("\nPackage files:");
  for (const packageFile of files.filter((path) => basename(path) === "package.json").sort((a, b) => rel(a, root).localeCompare(rel(b, root)))) {
    const data = loadPackage(packageFile);
    const flags: string[] = [];

    if (data.__error__) {
      flags.push(`parse-error=${data.__error__}`);
    } else {
      if (data.workspaces) {
        flags.push("workspaces");
      }
      if (data.packageManager) {
        flags.push(`packageManager=${data.packageManager}`);
      }

      const scripts = data.scripts ?? {};
      const npmScripts = Object.entries(scripts)
        .filter(([, command]) => typeof command === "string" && (command.includes("npm ") || command.includes("npx ")))
        .map(([name]) => name);

      if (npmScripts.length > 0) {
        flags.push(`npm-in-scripts=${npmScripts.join(",")}`);
      }
    }

    const suffix = flags.length > 0 ? ` (${flags.join("; ")})` : "";
    console.log(`  - ${rel(packageFile, root)}${suffix}`);
  }
}

export function printLockAndWorkspaceFiles(root: string, files: string[]): void {
  const names = new Set(["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]);
  console.log("\nLock/workspace files:");
  for (const path of files.filter((file) => names.has(basename(file))).sort((a, b) => rel(a, root).localeCompare(rel(b, root)))) {
    console.log(`  - ${rel(path, root)}`);
  }
}

export function printTextReferences(root: string, files: string[]): void {
  console.log("\nText references:");
  for (const path of files.sort((a, b) => rel(a, root).localeCompare(rel(b, root)))) {
    if (!isTextCandidate(path)) {
      continue;
    }

    let text: string;
    try {
      text = readFileSync(path, "utf8");
    } catch {
      continue;
    }

    const hits: Array<[number, string]> = [];
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      if (NEEDLES.some((needle) => line.includes(needle))) {
        hits.push([index + 1, line.trim()]);
      }
    }

    if (hits.length === 0) {
      continue;
    }

    console.log(`  - ${rel(path, root)}`);
    for (const [lineno, line] of hits.slice(0, 8)) {
      console.log(`      ${lineno}: ${line.slice(0, 180)}`);
    }
    if (hits.length > 8) {
      console.log(`      ... ${hits.length - 8} more`);
    }
  }
}

export function main(argv = process.argv): number {
  const root = resolve(argv[2] ?? ".");
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`Repository path does not exist: ${root}`);
    return 2;
  }

  const files = walkFiles(root);
  console.log(`Repository: ${root}`);
  printPackageFiles(root, files);
  printLockAndWorkspaceFiles(root, files);
  printTextReferences(root, files);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main();
}
