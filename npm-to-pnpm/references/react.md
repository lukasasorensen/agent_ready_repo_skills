# React Migration Notes

Use this reference when the repository has `react` or `react-dom` without Next.js-specific project files, Create React App, Vite React, React Router, Remix-independent React apps, or scripts that invoke React tooling.

## Files To Inspect

- Root and app-level `package.json` files for `react`, `react-dom`, React scripts, Vite, testing tools, and workspace metadata.
- Build configs: `vite.config.*`, `webpack.config.*`, `craco.config.*`, `react-app-rewired` config, `tsconfig*.json`.
- App entry points and generated output folders: `src/`, `public/`, `build/`, `dist/`, `coverage/`.
- CI, Docker, and hosting config that run npm commands, cache dependencies, or upload `build/` or `dist/`.
- Monorepo config when the React app lives under `apps/*`, `packages/*`, or another workspace.

## Cache And Generated State

Before the first pnpm validation, clear npm-built dependencies and generated output:

```bash
rm -rf node_modules build dist coverage
pnpm install
pnpm build
```

Do not commit generated output unless the repository already does so intentionally. Update CI cache keys from `package-lock.json` to `pnpm-lock.yaml` and use `cache: pnpm` with `actions/setup-node` when applicable.

## Scripts And Commands

Keep framework scripts unchanged when they call local binaries:

```json
{
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "start": "react-scripts start",
    "build": "vite build",
    "test": "vitest run"
  }
}
```

Convert package-manager callers:

- `npm start` or `npm run start` -> `pnpm start`
- `npm run dev` -> `pnpm dev`
- `npm run build` -> `pnpm build`
- `npm test` -> `pnpm test`
- `npx vite ...` or `npm exec vite ...` -> `pnpm exec vite ...`
- `npx react-scripts ...` -> `pnpm exec react-scripts ...` when `react-scripts` is a dependency
- One-off generators such as `npx create-vite` -> `pnpm dlx create-vite`

## Dependency And Tooling Notes

Create React App and older Webpack setups sometimes rely on implicit transitive dependencies. If pnpm validation reports a missing import, add the missing package to the package that imports it rather than enabling broad hoisting.

For Vite React apps, preserve the existing Vite plugin package, usually `@vitejs/plugin-react` or `@vitejs/plugin-react-swc`. Do not change Vite, React, or TypeScript versions as part of a package-manager-only migration.

For workspaces, make sure shared UI packages and the React app are included in `pnpm-workspace.yaml`. Use `pnpm --filter <app-name> build` for targeted app validation.

## Validation

Run the repo's existing checks through pnpm:

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

For apps that only expose a dev server and no production build, run the available static checks and state that interactive browser validation is still needed.
