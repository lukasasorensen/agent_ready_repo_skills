# Migration Checklist

Use this reference for repositories with more than one package-manager touchpoint.

## Files To Inspect

- `package.json`: root scripts, `packageManager`, `engines`, `workspaces`, publish scripts, `preinstall` guards.
- Lockfiles: `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`.
- Workspace config: root `workspaces`, `pnpm-workspace.yaml`, Lerna/Nx/Turborepo/Rush config.
- Package-manager config: `.npmrc`, `.pnpmrc`, `.yarnrc`, `.yarnrc.yml`.
- CI: `.github/workflows/*`, `.gitlab-ci.yml`, `circle.yml`, `.circleci/*`, `azure-pipelines.yml`, Jenkins files.
- Containers: `Dockerfile*`, `docker-compose*.yml`, devcontainer files.
- Docs and scripts: `README*`, `CONTRIBUTING*`, `Makefile`, `Taskfile*`, `scripts/*`, shell scripts.

## Workspaces

For npm workspaces in root `package.json`:

```json
{
  "workspaces": ["packages/*", "apps/*"]
}
```

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

Keep the `workspaces` field unless the repo's tooling does not need it; some tools read it independently of npm.

Use `pnpm --filter <name> <script>` for targeted workspace commands. Use `pnpm -r <script>` for recursive workspace scripts.

## package.json

Add a pinned package manager at the root:

```json
{
  "packageManager": "pnpm@10.0.0"
}
```

Prefer the latest pnpm version already used by the repository, CI image, or team docs. If none is present, use the locally available pnpm version from `pnpm --version`; if pnpm is unavailable, choose a current stable version only after checking current docs or ask the user.

Convert scripts only when they invoke the package manager directly:

- `npm run build` -> `pnpm build` or `pnpm run build`
- `npm exec vite` -> `pnpm exec vite`
- `npx prettier . --check` -> `pnpm exec prettier . --check` when `prettier` is a dependency
- `npx create-*` -> `pnpm dlx create-*` when the package is intentionally downloaded ad hoc

## CI And Docker

Typical GitHub Actions setup:

```yaml
- uses: pnpm/action-setup@v4
  with:
    version: 10
- uses: actions/setup-node@v4
  with:
    node-version-file: .nvmrc
    cache: pnpm
- run: pnpm install --frozen-lockfile
```

Typical Docker setup:

```Dockerfile
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
```

Keep build-cache ordering equivalent to the npm version. Copy workspace package manifests before install when the existing Dockerfile did that for cache efficiency.

## .npmrc

Keep registry and auth settings:

```ini
registry=https://registry.npmjs.org/
@scope:registry=https://registry.example.com/
//registry.example.com/:_authToken=${NPM_TOKEN}
```

Review npm-specific settings before copying them to pnpm behavior. Common pnpm settings that may be useful only when needed:

```ini
strict-peer-dependencies=false
auto-install-peers=true
node-linker=hoisted
public-hoist-pattern[]=*
```

Add these only for a demonstrated compatibility need.

## Validation

Minimum validation after static edits:

```bash
pnpm install
pnpm test
pnpm build
```

For workspaces:

```bash
pnpm install
pnpm -r test
pnpm -r build
```

When install fails because a package relied on npm's flatter `node_modules`, first identify the missing dependency and add it explicitly to the package that imports it. Use hoisting settings only as a compatibility escape hatch.
