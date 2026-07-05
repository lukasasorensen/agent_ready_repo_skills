# Next.js Migration Notes

Use this reference when the repository has `next` in dependencies, `next.config.*`, `app/`, `pages/`, `.next/`, or scripts that invoke `next`.

## Files To Inspect

- Root and app-level `package.json` files for `next`, `react`, `react-dom`, scripts, `packageManager`, and workspaces.
- Next config: `next.config.js`, `next.config.mjs`, `next.config.ts`.
- Build artifacts and caches: `.next/`, `.next/cache`, generated standalone output.
- CI, Docker, and deployment files that cache dependencies or `.next/cache`.
- Monorepo config when the Next app is under `apps/*`, `packages/*`, or another workspace.

## Cache And Generated State

Before the first pnpm validation, clear generated local state that may have been created with npm:

```bash
rm -rf node_modules .next
pnpm install
pnpm build
```

`.next/cache` is safe to clear when switching package managers or debugging stale build output. In CI, keep caching `.next/cache` for build speed, but update dependency cache keys and paths from npm to pnpm:

- Replace `package-lock.json` hash keys with `pnpm-lock.yaml`.
- Replace npm cache paths such as `~/.npm` with the repo's pnpm store strategy when present.
- For GitHub Actions using `actions/setup-node`, use `cache: pnpm`.

Do not commit `.next/` or `.next/cache`.

## Scripts And Commands

Keep normal Next scripts unchanged unless they call npm or npx:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  }
}
```

Convert callers around those scripts:

- `npm run dev` -> `pnpm dev`
- `npm run build` -> `pnpm build`
- `npm run start` -> `pnpm start`
- `npx next ...` or `npm exec next ...` -> `pnpm exec next ...`
- `npx @next/codemod ...` -> `pnpm dlx @next/codemod ...` when intentionally downloading the codemod

If the repo uses `next lint`, preserve existing behavior during package-manager migration unless the task also asks for a Next.js version upgrade.

## CI, Docker, And Deployment

Use `pnpm install --frozen-lockfile` in CI after `pnpm-lock.yaml` exists. For Dockerfiles, copy `pnpm-lock.yaml`, `pnpm-workspace.yaml` when present, and relevant package manifests before running install. Preserve the existing layer ordering where it was designed for build caching.

When `next.config.*` uses `output: 'standalone'`, keep the standalone deployment flow. After `next build`, `.next/standalone` contains the traced server and selected `node_modules`. If the existing deployment serves static assets from the Node server, keep or update the copy steps for `public` and `.next/static`.

In monorepos, make sure `pnpm-workspace.yaml` includes the Next app package. If standalone output misses files imported from outside the app folder, review `outputFileTracingRoot` and narrow `outputFileTracingIncludes` rather than adding broad hoisting settings.

## Validation

Run the repository's existing checks through pnpm:

```bash
pnpm install
pnpm build
pnpm lint
pnpm test
```

Skip unavailable scripts. Start `pnpm dev` only when interactive validation is needed.

If validation fails because a package relied on npm's flatter `node_modules`, identify the missing import and add that dependency to the package that imports it. Use pnpm hoisting settings only after confirming an explicit compatibility issue.
