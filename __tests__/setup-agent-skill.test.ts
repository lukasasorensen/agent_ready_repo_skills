import { existsSync, mkdirSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import { ensureLink, main, parseArgs, planLink, type SetupOptions } from "../scripts/setup-agent-skill.ts";

function makeTempRepo(): string {
  const path = join(tmpdir(), `rjls-agent-setup-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  mkdirSync(path, { recursive: true });
  return path;
}

function makeOptions(root: string, overrides: Partial<SetupOptions> = {}): SetupOptions {
  return {
    agent: "codex",
    skillName: "demo-skill",
    scope: "repo",
    surface: "github",
    force: false,
    dryRun: false,
    root,
    home: join(root, "home"),
    ...overrides,
  };
}

function writeSkill(root: string, name = "demo-skill"): void {
  const skillDir = join(root, "js-skills", name);
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(join(skillDir, "SKILL.md"), `---\nname: ${name}\ndescription: Use when testing.\n---\n`);
}

describe("setup-agent-skill", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("plans repo-local discovery targets for supported agents", () => {
    const root = makeTempRepo();
    try {
      expect(planLink(makeOptions(root, { agent: "codex" })).target).toBe(join(root, ".agents", "skills", "demo-skill"));
      expect(planLink(makeOptions(root, { agent: "claude" })).target).toBe(join(root, ".claude", "skills", "demo-skill"));
      expect(planLink(makeOptions(root, { agent: "copilot" })).target).toBe(join(root, ".github", "skills", "demo-skill"));
      expect(planLink(makeOptions(root, { agent: "copilot", surface: "agents" })).target).toBe(
        join(root, ".agents", "skills", "demo-skill"),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("creates relative symlinks without copying the source skill", () => {
    const root = makeTempRepo();
    try {
      writeSkill(root);
      const options = makeOptions(root, { agent: "claude" });
      const plan = planLink(options);

      expect(ensureLink(plan, options)).toContain("ok: created claude repo symlink");
      expect(existsSync(plan.target)).toBe(true);
      expect(readlinkSync(plan.target)).toBe("../../js-skills/demo-skill");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rejects unsupported Copilot global scope", () => {
    const root = makeTempRepo();
    try {
      expect(() => planLink(makeOptions(root, { agent: "copilot", scope: "global" }))).toThrow(
        "global scope is not supported for Copilot",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("parses agent and skill arguments in wrapper-compatible order", () => {
    const parsed = parseArgs(["node", "setup", "--agent", "codex", "demo-skill"], { HOME: "/tmp/home" });

    expect(parsed).toMatchObject({
      agent: "codex",
      skillName: "demo-skill",
      scope: "repo",
      surface: "github",
    });
  });

  test("main reports invalid skill names", () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const log = jest.spyOn(console, "log").mockImplementation(() => undefined);

    expect(main(["node", "setup", "Bad_Name", "--agent", "codex"])).toBe(1);
    expect(error.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n")).toContain(
      "skill name must use lowercase letters, digits, and hyphens only",
    );
    expect(log).not.toHaveBeenCalled();
  });
});
