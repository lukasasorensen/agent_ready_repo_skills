#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  ./setup-codex-skill.sh <skill-name> [--scope repo|global] [--force] [--dry-run]

Creates a Codex discovery symlink for a JavaScript skill in this repository.

Defaults:
  --scope repo    Link to .agents/skills/<skill-name>

Options:
  --scope repo    Create a repo-local Codex symlink under .agents/skills
  --scope global  Create a user-global Codex symlink under ~/.agents/skills
  --force         Replace an existing symlink or empty directory at the target
  --dry-run       Print what would be done without changing files
  -h, --help      Show this help

Examples:
  ./setup-codex-skill.sh npm-to-pnpm
  ./setup-codex-skill.sh npm-to-pnpm --scope global
EOF
}

repo_root() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  cd "$script_dir" && pwd
}

skill_name=""
scope="repo"
force="false"
dry_run="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --scope)
      if [[ $# -lt 2 ]]; then
        echo "error: --scope requires repo or global" >&2
        exit 2
      fi
      scope="$2"
      shift 2
      ;;
    --force)
      force="true"
      shift
      ;;
    --dry-run)
      dry_run="true"
      shift
      ;;
    -*)
      echo "error: unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      if [[ -n "$skill_name" ]]; then
        echo "error: expected one skill name, got extra argument: $1" >&2
        exit 2
      fi
      skill_name="$1"
      shift
      ;;
  esac
done

if [[ -z "$skill_name" ]]; then
  usage >&2
  exit 2
fi

if [[ ! "$skill_name" =~ ^[a-z0-9-]+$ ]]; then
  echo "error: skill name must use lowercase letters, digits, and hyphens only" >&2
  exit 2
fi

case "$scope" in
  repo|global) ;;
  *)
    echo "error: --scope must be repo or global" >&2
    exit 2
    ;;
esac

root="$(repo_root)"
skill_dir="$root/js-skills/$skill_name"
skill_file="$skill_dir/SKILL.md"

if [[ ! -d "$skill_dir" ]]; then
  echo "error: skill directory not found: $skill_dir" >&2
  exit 1
fi

if [[ ! -f "$skill_file" ]]; then
  echo "error: missing SKILL.md: $skill_file" >&2
  exit 1
fi

declared_name="$(
  awk '
    NR == 1 && $0 != "---" { exit 1 }
    NR > 1 && $0 == "---" { exit }
    NR > 1 && $1 == "name:" {
      sub(/^name:[[:space:]]*/, "", $0)
      gsub(/^["'\''"]|["'\''"]$/, "", $0)
      print $0
      exit
    }
  ' "$skill_file"
)"

if [[ "$declared_name" != "$skill_name" ]]; then
  echo "error: SKILL.md name '$declared_name' does not match directory '$skill_name'" >&2
  exit 1
fi

if [[ "$scope" == "repo" ]]; then
  link_parent="$root/.agents/skills"
  link_target="$link_parent/$skill_name"
  relative_source="../../js-skills/$skill_name"
else
  link_parent="$HOME/.agents/skills"
  link_target="$link_parent/$skill_name"
  relative_source="$skill_dir"
fi

run() {
  if [[ "$dry_run" == "true" ]]; then
    printf 'dry-run:'
    printf ' %q' "$@"
    printf '\n'
  else
    "$@"
  fi
}

if [[ -L "$link_target" ]]; then
  current_target="$(readlink "$link_target")"
  if [[ "$current_target" == "$relative_source" || "$(cd "$(dirname "$link_target")" && cd "$(dirname "$current_target")" 2>/dev/null && pwd)/$(basename "$current_target")" == "$skill_dir" ]]; then
    echo "ok: symlink already exists: $link_target -> $current_target"
    exit 0
  fi

  if [[ "$force" != "true" ]]; then
    echo "error: symlink already exists with a different target: $link_target -> $current_target" >&2
    echo "hint: rerun with --force to replace it" >&2
    exit 1
  fi

  run rm "$link_target"
elif [[ -e "$link_target" ]]; then
  if [[ "$force" != "true" ]]; then
    echo "error: target already exists and is not a symlink: $link_target" >&2
    echo "hint: rerun with --force only if it is safe to replace an empty directory" >&2
    exit 1
  fi

  if [[ -d "$link_target" ]] && [[ -z "$(find "$link_target" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
    run rmdir "$link_target"
  else
    echo "error: refusing to replace non-empty target: $link_target" >&2
    exit 1
  fi
fi

run mkdir -p "$link_parent"
run ln -s "$relative_source" "$link_target"

if [[ "$dry_run" == "true" ]]; then
  echo "ok: would create Codex $scope symlink: $link_target -> $relative_source"
else
  echo "ok: created Codex $scope symlink: $link_target -> $relative_source"
fi
