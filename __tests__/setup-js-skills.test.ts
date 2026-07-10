import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import { parseFrontmatter, validateJsSkills } from "../scripts/setup-js-skills.ts";

function makeTempRepo(): string {
  return mkdtempLike("rjls-setup-");
}

function mkdtempLike(prefix: string): string {
  const path = join(tmpdir(), `${prefix}${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  mkdirSync(path, { recursive: true });
  return path;
}

describe("setup-js-skills", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("parses simple YAML frontmatter", () => {
    expect(parseFrontmatter("---\nname: demo\ndescription: \"Demo skill\"\n---\nBody")).toEqual({
      name: "demo",
      description: "Demo skill",
    });
  });

  test("validates skills and makes TypeScript scripts executable", () => {
    const root = makeTempRepo();
    try {
      const skillDir = join(root, "js-skills", "demo-skill");
      const script = join(skillDir, "scripts", "helper.ts");
      mkdirSync(join(skillDir, "agents"), { recursive: true });
      mkdirSync(join(skillDir, "scripts"), { recursive: true });
      writeFileSync(join(skillDir, "SKILL.md"), "---\nname: demo-skill\ndescription: Use when testing.\n---\n");
      writeFileSync(join(skillDir, "agents", "openai.yaml"), "default_prompt: Use $demo-skill now\n");
      writeFileSync(script, "console.log('ok');\n", { mode: 0o644 });

      const result = validateJsSkills(root);

      expect(result).toEqual({ errors: [], warnings: [], skills: ["demo-skill"] });
      expect((readFileSync(script).byteLength)).toBeGreaterThan(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("reports missing js-skills directory", () => {
    const root = makeTempRepo();
    try {
      expect(validateJsSkills(root).errors).toEqual(["Missing js-skills directory."]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rejects agent-specific frontmatter keys", () => {
    const root = makeTempRepo();
    try {
      const skillDir = join(root, "js-skills", "demo-skill");
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(
        join(skillDir, "SKILL.md"),
        "---\nname: demo-skill\ndescription: Use when testing.\nallowed-tools: Bash\n---\n",
      );

      expect(validateJsSkills(root).errors).toEqual([
        "demo-skill: unexpected frontmatter keys: allowed-tools",
        "demo-skill: remove agent-specific frontmatter keys for portability: allowed-tools",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
