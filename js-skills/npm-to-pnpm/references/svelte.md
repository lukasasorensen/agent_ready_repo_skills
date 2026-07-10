# Svelte Migration Notes

Use this reference when the repository has `svelte`, `@sveltejs/*`, `svelte.config.*`, SvelteKit, or scripts that invoke `svelte-kit`, `vite`, or Svelte tooling.

## Files To Inspect

- Root and app-level `package.json` files for `svelte`, `@sveltejs/kit`, adapters, Vite, scripts, and workspace metadata.
- Svelte and build config: `svelte.config.*`, `vite.config.*`, `tsconfig*.json`, `jsconfig.json`.
- App structure and generated output: `src/`, `static/`, `.svelte-kit/`, `build/`, `dist/`, `coverage/`.
- CI, Docker, and deployment config for npm commands, adapter output, dependency caching, or generated build directories.
- Monorepo config when Svelte apps or shared packages live in workspaces.

## Cache And Generated State

Clear npm-built state before validating pnpm:

```bash
rm -rf node_modules .svelte-kit build dist coverage
pnpm install
pnpm build
```

Do not commit `.svelte-kit/`, `build/`, `dist/`, or `coverage/` unless the repository already does so intentionally. Update CI cache keys from `package-lock.json` to `pnpm-lock.yaml`.

## Scripts And Commands

Keep Svelte scripts unchanged when they call local binaries:

```json
{
  "scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "preview": "vite preview",
    "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json"
  }
}
```

Convert package-manager callers:

- `npm run dev` -> `pnpm dev`
- `npm run build` -> `pnpm build`
- `npm run preview` -> `pnpm preview`
- `npm run check` -> `pnpm check`
- `npx svelte-kit ...` or `npm exec svelte-kit ...` -> `pnpm exec svelte-kit ...`
- `npx svelte-check ...` -> `pnpm exec svelte-check ...` when `svelte-check` is a dependency
- One-off generators such as `npx sv create` -> `pnpm dlx sv create`

## Dependency And Tooling Notes

SvelteKit projects often generate type files during `svelte-kit sync`, `dev`, or `build`. If validation starts from a clean tree, run the existing `check` or `prepare` script through pnpm before judging TypeScript errors caused by missing generated files.

Preserve existing adapter packages such as `@sveltejs/adapter-node`, `@sveltejs/adapter-vercel`, or `@sveltejs/adapter-static`. Do not change SvelteKit, Vite, adapter, or TypeScript versions during package-manager migration unless install fails due to an existing incompatible peer range.

For workspaces, ensure `pnpm-workspace.yaml` includes the Svelte app and any local packages imported by it. Add explicit dependencies to the importing package if pnpm exposes missing transitive imports.

## Validation

Run the existing checks through pnpm:

```bash
pnpm install
pnpm check
pnpm build
pnpm test
```

Skip unavailable scripts. For adapter-based deployments, preserve the existing deployment validation command and update only package-manager invocations.
