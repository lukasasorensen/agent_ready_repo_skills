# Angular Migration Notes

Use this reference when the repository has `@angular/*`, `angular.json`, `.angular/`, `ng` scripts, or Angular CLI/Nx Angular targets.

## Files To Inspect

- Root and project-level `package.json` files for `@angular/*`, `@angular/cli`, `rxjs`, `zone.js`, `typescript`, scripts, and workspace metadata.
- Angular workspace config: `angular.json`, `workspace.json`, `project.json`, `nx.json`.
- TypeScript configs: `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, and referenced project configs.
- Generated state: `node_modules/`, `.angular/cache`, `dist/`, `coverage/`.
- CI, Docker, and deployment files that run `ng`, `nx`, `npm`, `npx`, or cache Angular build output.

## Cache And Generated State

Clear npm-built local state before validating the pnpm install:

```bash
rm -rf node_modules .angular/cache dist
pnpm install
pnpm build
```

Do not commit `.angular/cache`, `dist/`, or `coverage/`. In CI, update dependency cache keys from `package-lock.json` to `pnpm-lock.yaml`; keep Angular build caching only if the repository already uses it intentionally.

## Scripts And Commands

Keep Angular scripts unchanged when they call local binaries:

```json
{
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "test": "ng test"
  }
}
```

Convert package-manager wrappers around those scripts:

- `npm start` or `npm run start` -> `pnpm start`
- `npm run build` -> `pnpm build`
- `npm test` -> `pnpm test`
- `npx ng ...` or `npm exec ng ...` -> `pnpm exec ng ...`
- `npx @angular/cli ...` for one-off CLI usage -> `pnpm dlx @angular/cli ...`
- `npm -w <workspace> run build` -> `pnpm --filter <workspace> build`

For Nx Angular repositories, preserve `nx` commands and convert only npm/npx callers:

- `npx nx build <project>` -> `pnpm exec nx build <project>`
- `npm run affected -- --target=build` -> `pnpm affected -- --target=build` when the script exists

## Dependency And Workspace Notes

Angular packages are sensitive to peer dependency ranges across `@angular/*`, `@angular-devkit/*`, `rxjs`, `zone.js`, and `typescript`. Do not change versions during package-manager migration unless pnpm exposes an existing invalid peer relationship that blocks install.

If a workspace package imports a dependency that was previously available through npm's flatter `node_modules`, add that dependency to the importing package. Avoid `node-linker=hoisted` unless an Angular builder or third-party plugin has a confirmed pnpm compatibility issue.

## Validation

Run the existing Angular checks through pnpm:

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

For multi-project workspaces, prefer the repository's existing targets, such as `pnpm exec nx affected --target=build`, `pnpm exec nx affected --target=test`, or `pnpm -r build`. Skip unavailable scripts.
