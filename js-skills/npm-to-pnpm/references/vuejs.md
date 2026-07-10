# VueJS Migration Notes

Use this reference when the repository has `vue`, `@vue/*`, `vue.config.*`, `vite.config.*` with Vue plugins, Nuxt-independent Vue apps, or scripts that invoke Vue CLI/Vite Vue tooling.

## Files To Inspect

- Root and app-level `package.json` files for `vue`, `@vue/*`, `@vitejs/plugin-vue`, Vue CLI, Vite, scripts, and workspace metadata.
- Vue and build config: `vue.config.*`, `vite.config.*`, `webpack.config.*`, `tsconfig*.json`, `jsconfig.json`.
- App structure and output: `src/`, `public/`, `dist/`, `coverage/`.
- CI, Docker, and deployment config that run npm commands, cache dependencies, or publish `dist/`.
- Monorepo config when Vue apps or shared Vue component packages live in workspaces.

## Cache And Generated State

Clear npm-built state before validating the pnpm install:

```bash
rm -rf node_modules dist coverage
pnpm install
pnpm build
```

Do not commit `dist/` or `coverage/` unless the repository already requires it. Update CI cache keys and dependency cache paths from npm to pnpm.

## Scripts And Commands

Keep Vue scripts unchanged when they call local binaries:

```json
{
  "scripts": {
    "dev": "vite",
    "serve": "vue-cli-service serve",
    "build": "vite build",
    "test": "vitest run"
  }
}
```

Convert package-manager callers:

- `npm run dev` -> `pnpm dev`
- `npm run serve` -> `pnpm serve`
- `npm run build` -> `pnpm build`
- `npm test` -> `pnpm test`
- `npx vite ...` or `npm exec vite ...` -> `pnpm exec vite ...`
- `npx vue-cli-service ...` -> `pnpm exec vue-cli-service ...` when Vue CLI is a dependency
- One-off generators such as `npx create-vue` -> `pnpm dlx create-vue`

## Dependency And Tooling Notes

For Vite Vue apps, preserve `@vitejs/plugin-vue` and any existing JSX, Vue Router, Pinia, or testing packages. For Vue CLI apps, preserve `@vue/cli-service` scripts and plugin packages.

If pnpm exposes missing dependencies in Vue plugins, loaders, or test setup files, add the missing dependency to the package that imports it. Use hoisting settings only after confirming a plugin cannot resolve dependencies correctly under pnpm's default layout.

For workspaces, include Vue app and shared package globs in `pnpm-workspace.yaml`. If local component libraries are consumed by the app, validate both the library build and the app build.

## Validation

Run the existing checks through pnpm:

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

For workspaces, use `pnpm --filter <app-name> build` and `pnpm -r test` when those scripts exist. Skip unavailable scripts.
