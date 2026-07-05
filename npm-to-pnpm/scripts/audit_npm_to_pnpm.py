#!/usr/bin/env python3
"""Scan a JS/TS repository for npm-to-pnpm migration touchpoints."""

from __future__ import annotations

import json
import sys
from pathlib import Path

SKIP_DIRS = {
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
}

# Treat common project metadata and prose files as scan candidates while avoiding
# binary assets. The empty suffix catches files such as Makefile-like scripts.
TEXT_EXTS = {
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
}

# These names matter even when their suffix would not normally be scanned.
# For example, Dockerfile and .npmrc have no useful extension.
IMPORTANT_NAMES = {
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
}

# Keep the search terms intentionally small and explainable. The goal is to
# find likely migration touchpoints, not to parse every possible shell command.
NEEDLES = ("npm ", "npm ci", "npm install", "npm run", "npx ", "package-lock.json", "npm-shrinkwrap.json")


def is_text_candidate(path: Path) -> bool:
    return path.name in IMPORTANT_NAMES or path.suffix in TEXT_EXTS


def walk_files(root: Path):
    for path in root.rglob("*"):
        # Skip dependency/build output directories because they are large,
        # generated, and often contain irrelevant copies of package metadata.
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.is_file():
            yield path


def rel(path: Path, root: Path) -> str:
    return str(path.relative_to(root))


def load_package(path: Path):
    try:
        return json.loads(path.read_text())
    except Exception as exc:  # noqa: BLE001 - audit should report parse failures, not crash.
        # A malformed package.json is still important migration context, so
        # return an error marker and let the report continue.
        return {"__error__": str(exc)}


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    if not root.exists():
        print(f"Repository path does not exist: {root}", file=sys.stderr)
        return 2

    # Collect package metadata first because it gives the fastest overview of
    # workspace shape, package-manager pinning, and npm-specific scripts.
    package_files = sorted(walk_files(root), key=lambda p: rel(p, root))
    package_files = [p for p in package_files if p.name == "package.json"]
    lockfiles = [p for p in walk_files(root) if p.name in {"package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml"}]
    workspace_files = [p for p in walk_files(root) if p.name == "pnpm-workspace.yaml"]

    print(f"Repository: {root}")
    print("\nPackage files:")
    for package_file in package_files:
        data = load_package(package_file)
        flags = []
        if "__error__" in data:
            flags.append(f"parse-error={data['__error__']}")
        else:
            if data.get("workspaces"):
                flags.append("workspaces")
            if data.get("packageManager"):
                flags.append(f"packageManager={data['packageManager']}")
            scripts = data.get("scripts") or {}
            # Only flag scripts that directly invoke npm/npx. Ordinary scripts
            # such as "vite build" usually do not need package-manager edits.
            npm_scripts = [name for name, command in scripts.items() if isinstance(command, str) and ("npm " in command or "npx " in command)]
            if npm_scripts:
                flags.append("npm-in-scripts=" + ",".join(npm_scripts))
        suffix = f" ({'; '.join(flags)})" if flags else ""
        print(f"  - {rel(package_file, root)}{suffix}")

    print("\nLock/workspace files:")
    for path in sorted(lockfiles + workspace_files, key=lambda p: rel(p, root)):
        print(f"  - {rel(path, root)}")

    print("\nText references:")
    for path in sorted(walk_files(root), key=lambda p: rel(p, root)):
        if not is_text_candidate(path):
            continue
        try:
            # errors="ignore" keeps the audit resilient if a mostly-text file
            # contains an invalid byte sequence.
            text = path.read_text(errors="ignore")
        except OSError:
            continue
        hits = []
        for lineno, line in enumerate(text.splitlines(), start=1):
            if any(needle in line for needle in NEEDLES):
                hits.append((lineno, line.strip()))
        if hits:
            print(f"  - {rel(path, root)}")
            # Limit noisy files so CI logs and lockfiles do not drown out the
            # useful migration hints.
            for lineno, line in hits[:8]:
                print(f"      {lineno}: {line[:180]}")
            if len(hits) > 8:
                print(f"      ... {len(hits) - 8} more")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
