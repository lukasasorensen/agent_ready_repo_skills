import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import { analyze, detectPackageManager, main } from "../js-skills/optimize-js-repo-for-ai/scripts/analyze_js_repo.ts";

function makeTempRepo(): string {
  const path = join(tmpdir(), `rjls-analyze-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  mkdirSync(path, { recursive: true });
  return path;
}

describe("analyze_js_repo", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("prefers pnpm package-manager signals over npm lockfiles", () => {
    const root = makeTempRepo();
    try {
      writeFileSync(join(root, "package-lock.json"), "{}");
      writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");

      const report = detectPackageManager(root, {});

      expect(report.detected).toBe("pnpm");
      expect(report.supported).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("analyzes linter, formatter, and husky evidence", () => {
    const root = makeTempRepo();
    try {
      mkdirSync(join(root, ".husky"), { recursive: true });
      writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
      writeFileSync(join(root, ".husky", "pre-commit"), "pnpm lint\n");
      writeFileSync(
        join(root, "package.json"),
        JSON.stringify(
          {
            packageManager: "pnpm@11.11.0",
            scripts: { lint: "eslint .", "format:check": "prettier . --check" },
            devDependencies: { eslint: "^9.0.0", prettier: "^3.0.0" },
          },
          null,
          2,
        ),
      );

      const report = analyze(root);

      expect(report.has_package_json).toBe(true);
      expect(report.package_manager.detected).toBe("pnpm");
      expect(report.linter.tools).toContain("eslint");
      expect(report.formatter.tools).toContain("prettier");
      expect(report.husky.pre_commit).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("main rejects missing repo argument", () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);

    expect(main(["node", "analyze"])).toBe(1);
    expect(error).toHaveBeenCalledWith("Usage: node scripts/analyze_js_repo.ts <repo>");
  });
});
