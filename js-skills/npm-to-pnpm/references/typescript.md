# TypeScript Migration Notes

Use this reference when the repository has `typescript`, `tsconfig*.json`, project references, declaration builds, `ts-node`, `tsx`, `tsc`, or TypeScript code generation scripts.

## Files To Inspect

- Root and package-level `package.json` files for `typescript`, `ts-node`, `tsx`, `tslib`, type packages, scripts, and workspace metadata.
- TypeScript configs: `tsconfig.json`, `tsconfig.*.json`, referenced project configs, and generated config files.
- Build output and incremental state: `dist/`, `lib/`, `build/`, `types/`, `*.tsbuildinfo`, `coverage/`.
- Tooling config that loads TypeScript directly: Jest/Vitest, ESLint, Storybook, `tsup`, `rollup`, `webpack`, `vite`, codegen, and migration scripts.
- CI, Docker, and publishing workflows that run `npm`, `npx`, `tsc`, type checks, or declaration publishing.

## Cache And Generated State

Clear npm-built dependencies and stale TypeScript output before validation when practical:

```bash
rm -rf node_modules dist lib build types coverage
find . -name '*.tsbuildinfo' -type f -delete
pnpm install
pnpm build
```

If the repository tracks generated declarations or build output intentionally, do not remove them from git. Delete only local generated state for validation.

## Scripts And Commands

Keep TypeScript scripts unchanged when they call local binaries:

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "build": "tsc -p tsconfig.build.json",
    "dev": "tsx src/index.ts"
  }
}
```

Convert package-manager callers:

- `npm run typecheck` -> `pnpm typecheck`
- `npm run build` -> `pnpm build`
- `npm test` -> `pnpm test`
- `npx tsc --noEmit` or `npm exec tsc -- --noEmit` -> `pnpm exec tsc --noEmit`
- `npx ts-node ...` -> `pnpm exec ts-node ...` when `ts-node` is a dependency
- `npx tsx ...` -> `pnpm exec tsx ...` when `tsx` is a dependency
- One-off generators such as `npx openapi-typescript ...` -> `pnpm dlx openapi-typescript ...` only when the package is intentionally not installed

## Dependency And Workspace Notes

pnpm's stricter dependency isolation can reveal undeclared runtime or type dependencies. If TypeScript compilation fails with missing modules or missing types, add the dependency to the package that imports it. Do not hide missing dependencies with hoisting settings unless a third-party tool has a confirmed resolution issue.

For project references, make sure every referenced package is included in `pnpm-workspace.yaml` and that build order still works through the repo's existing script. Use `pnpm -r build` or `pnpm --filter <package> build` only when it matches the repository's package graph.

Preserve `tslib` when `importHelpers` is enabled. Preserve existing `@types/*` packages and compiler options unless the task also asks for a TypeScript upgrade.

## Validation

Run the existing checks through pnpm:

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
pnpm lint
```

For libraries, also run the existing declaration or package validation command when present, such as `pnpm pack --dry-run`, `pnpm exec publint`, or a repository-specific release check.
