import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import { loadPackage, main, walkFiles } from "../js-skills/npm-to-pnpm/scripts/audit_npm_to_pnpm.ts";

function makeTempRepo(): string {
  const path = join(tmpdir(), `rjls-audit-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  mkdirSync(path, { recursive: true });
  return path;
}

describe("audit_npm_to_pnpm", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("walkFiles skips dependency and build directories", () => {
    const root = makeTempRepo();
    try {
      mkdirSync(join(root, "src"), { recursive: true });
      mkdirSync(join(root, "node_modules", "left-pad"), { recursive: true });
      writeFileSync(join(root, "src", "package.json"), "{}");
      writeFileSync(join(root, "node_modules", "left-pad", "package.json"), "{}");

      expect(walkFiles(root).map((path) => path.replace(root, ""))).toEqual(["/src/package.json"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("loadPackage returns parse errors instead of throwing", () => {
    const root = makeTempRepo();
    try {
      const packagePath = join(root, "package.json");
      writeFileSync(packagePath, "{bad json");

      expect(loadPackage(packagePath).__error__).toContain("Expected property name");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("main prints npm migration clues", () => {
    const root = makeTempRepo();
    const log = jest.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      writeFileSync(
        join(root, "package.json"),
        JSON.stringify({ scripts: { build: "npm run compile", create: "npx vite" } }, null, 2),
      );
      writeFileSync(join(root, "package-lock.json"), "{}");

      expect(main(["node", "audit", root])).toBe(0);
      const output = log.mock.calls.map((call) => call.join(" ")).join("\n");
      expect(output).toContain("Package files:");
      expect(output).toContain("npm-in-scripts=build,create");
      expect(output).toContain("package-lock.json");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
