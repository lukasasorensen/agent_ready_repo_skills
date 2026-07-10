#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, relative, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

export type PackageJson = {
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  __error__?: string;
};

export type PackageManagerReport = {
  detected: string;
  supported: boolean;
  signals: Record<string, string[]>;
};

export type ToolReport = {
  detected: boolean;
  tools: string[];
  evidence: string[];
};

export type LinterReport = ToolReport & {
  has_lint_script: boolean;
  lint_script: string | null;
};

export type AnalysisReport = {
  repo: string;
  has_package_json: boolean;
  package_json_error: string | null;
  package_files: string[];
  package_manager: PackageManagerReport;
  linter: LinterReport;
  formatter: ToolReport;
  husky: {
    detected: boolean;
    pre_commit: boolean;
  };
};

const LINTER_CONFIGS = [
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
  ".eslintrc",
  ".eslintrc.js",
  ".eslintrc.cjs",
  ".eslintrc.json",
  ".eslintrc.yaml",
  ".eslintrc.yml",
  "biome.json",
  "biome.jsonc",
  ".biome.json",
  ".biome.jsonc",
];

const FORMATTER_CONFIGS = [
  ".prettierrc",
  ".prettierrc.json",
  ".prettierrc.js",
  ".prettierrc.cjs",
  ".prettierrc.mjs",
  ".prettierrc.yaml",
  ".prettierrc.yml",
  "prettier.config.js",
  "prettier.config.cjs",
  "prettier.config.mjs",
  "biome.json",
  "biome.jsonc",
  ".biome.json",
  ".biome.jsonc",
  ".editorconfig",
];

const PACKAGE_MANAGER_FILES: Record<string, string[]> = {
  npm: ["package-lock.json", "npm-shrinkwrap.json"],
  pnpm: ["pnpm-lock.yaml", "pnpm-workspace.yaml"],
  yarn: ["yarn.lock"],
  bun: ["bun.lock", "bun.lockb"],
};

export function loadPackageJson(path: string): PackageJson {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
  } catch (error) {
    return { __error__: error instanceof Error ? error.message : String(error) };
  }
}

export function rel(path: string, root: string): string {
  const result = relative(root, path);
  return result.length > 0 ? result.split("\\").join("/") : ".";
}

export function findFiles(root: string, names: string[]): string[] {
  const found: string[] = [];
  const ignoredDirs = new Set(["node_modules", ".git", "dist", "build", ".next", "coverage"]);

  function walk(current: string): void {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!ignoredDirs.has(entry.name)) {
          walk(join(current, entry.name));
        }
        continue;
      }

      if (entry.isFile() && names.includes(entry.name)) {
        found.push(rel(join(current, entry.name), root));
      }
    }
  }

  walk(root);
  return found.sort();
}

export function sortedUnique(items: string[]): string[] {
  return [...new Set(items)].sort();
}

export function dependencies(packageJson: PackageJson): Record<string, string> {
  return {
    ...(packageJson.dependencies ?? {}),
    ...(packageJson.devDependencies ?? {}),
    ...(packageJson.peerDependencies ?? {}),
  };
}

export function detectPackageManager(root: string, packageJson: PackageJson): PackageManagerReport {
  const signals: Record<string, string[]> = {};
  for (const manager of Object.keys(PACKAGE_MANAGER_FILES)) {
    signals[manager] = [];
    for (const filename of PACKAGE_MANAGER_FILES[manager] ?? []) {
      if (existsSync(join(root, filename))) {
        signals[manager].push(filename);
      }
    }
  }

  if (typeof packageJson.packageManager === "string" && packageJson.packageManager.includes("@")) {
    const managerName = packageJson.packageManager.split("@", 1)[0] ?? "";
    signals[managerName] = signals[managerName] ?? [];
    signals[managerName].push(`packageManager: "${packageJson.packageManager}"`);
  }

  const present = Object.entries(signals)
    .filter(([, values]) => values.length > 0)
    .map(([manager]) => manager);

  let detected = "unknown";
  if (present.includes("pnpm")) {
    detected = "pnpm";
  } else if (present.includes("npm")) {
    detected = "npm";
  } else if (present.length > 0) {
    detected = present[0] ?? "unknown";
  }

  const supported =
    (detected === "npm" || detected === "pnpm") &&
    !present.some((manager) => manager === "yarn" || manager === "bun");

  return {
    detected,
    supported,
    signals: Object.fromEntries(Object.entries(signals).filter(([, values]) => values.length > 0)),
  };
}

export function detectLinter(root: string, packageJson: PackageJson): LinterReport {
  const scripts = packageJson.scripts ?? {};
  const deps = dependencies(packageJson);
  const configs = findFiles(root, LINTER_CONFIGS);
  const tools: string[] = [];
  const evidence: string[] = [];

  const lintScript = typeof scripts.lint === "string" ? scripts.lint : null;
  if (lintScript) {
    evidence.push(`package.json script "lint": ${lintScript}`);
    if (lintScript.includes("eslint")) tools.push("eslint");
    if (lintScript.includes("biome")) tools.push("biome");
    if (lintScript.includes("next lint")) tools.push("next lint");
  }

  for (const dep of Object.keys(deps)) {
    if (dep === "eslint" || dep.startsWith("@eslint/") || dep.startsWith("eslint-")) {
      tools.push("eslint");
      evidence.push(`dependency: ${dep}`);
    }
    if (dep === "@biomejs/biome") {
      tools.push("biome");
      evidence.push("dependency: @biomejs/biome");
    }
  }

  for (const config of configs) {
    evidence.push(`config: ${config}`);
    const name = basename(config);
    if (name.includes("eslint") || name.includes(".eslintrc")) tools.push("eslint");
    if (name.includes("biome")) tools.push("biome");
  }

  return {
    detected: evidence.length > 0,
    tools: sortedUnique(tools).length > 0 ? sortedUnique(tools) : ["unknown"],
    has_lint_script: lintScript !== null,
    lint_script: lintScript,
    evidence: sortedUnique(evidence),
  };
}

export function detectFormatter(root: string, packageJson: PackageJson): ToolReport {
  const scripts = packageJson.scripts ?? {};
  const deps = dependencies(packageJson);
  const configs = findFiles(root, FORMATTER_CONFIGS);
  const tools: string[] = [];
  const evidence: string[] = [];

  for (const scriptName of ["format", "format:check", "prettier"]) {
    const script = scripts[scriptName];
    if (typeof script === "string") {
      evidence.push(`package.json script "${scriptName}": ${script}`);
      if (script.includes("prettier")) tools.push("prettier");
      if (script.includes("biome")) tools.push("biome");
      if (script.includes("eslint") && script.includes("--fix")) tools.push("eslint");
    }
  }

  for (const dep of Object.keys(deps)) {
    if (dep === "prettier" || dep.startsWith("prettier-")) {
      tools.push("prettier");
      evidence.push(`dependency: ${dep}`);
    }
    if (dep === "@biomejs/biome") {
      tools.push("biome");
      evidence.push("dependency: @biomejs/biome");
    }
  }

  for (const config of configs) {
    evidence.push(`config: ${config}`);
    const name = basename(config);
    if (name.includes("prettier") || name.startsWith(".prettierrc")) tools.push("prettier");
    if (name.includes("biome")) tools.push("biome");
    if (name === ".editorconfig") tools.push("editorconfig");
  }

  return {
    detected: evidence.length > 0,
    tools: sortedUnique(tools).length > 0 ? sortedUnique(tools) : ["unknown"],
    evidence: sortedUnique(evidence),
  };
}

export function analyze(repo: string): AnalysisReport {
  const root = resolve(repo);
  const packagePath = join(root, "package.json");
  const packageJson = existsSync(packagePath) ? loadPackageJson(packagePath) : {};
  const packageJsonError = packageJson.__error__ ?? null;
  delete packageJson.__error__;

  const packageFiles: string[] = [];
  for (const filenames of Object.values(PACKAGE_MANAGER_FILES)) {
    for (const filename of filenames) {
      if (existsSync(join(root, filename))) {
        packageFiles.push(filename);
      }
    }
  }

  return {
    repo: root,
    has_package_json: existsSync(packagePath),
    package_json_error: packageJsonError,
    package_files: packageFiles.sort(),
    package_manager: detectPackageManager(root, packageJson),
    linter: detectLinter(root, packageJson),
    formatter: detectFormatter(root, packageJson),
    husky: {
      detected: existsSync(join(root, ".husky")),
      pre_commit: existsSync(join(root, ".husky", "pre-commit")),
    },
  };
}

export function printReport(data: AnalysisReport): void {
  const pm = data.package_manager;
  console.log("# JS Repo Optimization Analysis");
  console.log();
  console.log(`- Repo: \`${data.repo}\``);
  console.log(`- package.json: ${data.has_package_json ? "found" : "missing"}`);
  if (data.package_json_error) {
    console.log(`- package.json error: ${data.package_json_error}`);
  }
  console.log(`- Package manager: ${pm.detected}`);
  console.log(`- Supported by optimize-js-repo-for-ai: ${pm.supported ? "yes" : "no"}`);
  if (Object.keys(pm.signals).length > 0) {
    console.log(`- Package-manager signals: ${JSON.stringify(pm.signals)}`);
  }
  console.log();
  console.log("## Linter");
  console.log(`- Detected: ${data.linter.detected ? "yes" : "no"}`);
  console.log(`- Tools: ${data.linter.tools.join(", ")}`);
  console.log(`- lint script: ${data.linter.lint_script ?? "missing"}`);
  for (const item of data.linter.evidence) {
    console.log(`- Evidence: ${item}`);
  }
  console.log();
  console.log("## Formatter");
  console.log(`- Detected: ${data.formatter.detected ? "yes" : "no"}`);
  console.log(`- Tools: ${data.formatter.tools.join(", ")}`);
  for (const item of data.formatter.evidence) {
    console.log(`- Evidence: ${item}`);
  }
  console.log();
  console.log("## Husky");
  console.log(`- .husky directory: ${data.husky.detected ? "found" : "missing"}`);
  console.log(`- pre-commit hook: ${data.husky.pre_commit ? "found" : "missing"}`);
  console.log();

  if (!data.has_package_json) {
    console.log("NEXT_ACTION: Stop. This skill requires a JavaScript package.json at the repo root.");
  } else if (!pm.supported) {
    console.log("NEXT_ACTION: Stop. This skill currently supports npm and pnpm repos only.");
  } else if (!data.linter.detected) {
    console.log("NEXT_ACTION: Ask the user whether to add a JS linter.");
  } else if (!data.formatter.detected) {
    console.log("NEXT_ACTION: Ask the user whether to add a JS formatter.");
  } else {
    console.log("NEXT_ACTION: Continue to Husky confirmation.");
  }

  console.log();
  console.log("```json");
  console.log(JSON.stringify(data, null, 2));
  console.log("```");
}

export function main(argv = process.argv): number {
  const repo = argv[2];
  if (!repo) {
    console.error("Usage: node scripts/analyze_js_repo.ts <repo>");
    return 1;
  }

  const root = resolve(repo);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`repo path does not exist or is not a directory: ${root}`);
    return 1;
  }

  printReport(analyze(root));
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main();
}
