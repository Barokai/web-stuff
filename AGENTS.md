# AGENTS.md

Instructions for AI coding agents (and humans) working in this repo. **This file is the source of truth**;
`CLAUDE.md` only imports it. Update this file when conventions or layout change.

## What this repo is

Small standalone browser tools (audio visualizer, CIDR calculator, camera filters) built as one Vite
multi-page app and deployed to GitHub Pages from `main`. No framework: plain TypeScript and DOM APIs.

## Conventions

- **Bun** for everything: `bun install`, `bun run dev | build | test | typecheck | lint`. Don't add npm/yarn lockfiles.
- Bun is pinned in `package.json` (`packageManager`), Node in `.node-version`; CI reads both.
- One root `package.json` and `tsconfig.json`. Tools don't get their own packages.
- Every page must be listed in `build.rollupOptions.input` in `vite.config.ts`, or it won't be deployed.
- Pages load their script as `<script type="module" src="./src/script.ts">`; Vite bundles it. Never commit `dist/`.
- Tool docs live in `<tool>/README.md` and are rendered with `renderDocs` from `shared/docs.ts` (imported with `?raw`).
  Keep them accurate when behavior changes.
- Put pure logic in `src/lib/` with a `*.test.ts` next to it (Vitest). The UI code stays thin.
- Keep the root `README.md` (tool table, commands, layout) in sync with what's actually in the repo.

## Versions

- The version lives in `package.json` and is shown in the footer of every page (`shared/version.ts`, injected by Vite);
  tapping it opens the "About" overlay. Keep its privacy text there true when a tool starts storing or sending something.
- **Always recommend bumping the version, in the same PR as the change** (not afterwards), together with the README and PR
  description checks. Rule of thumb: `bun run version:patch` (fixes, tweaks), `version:minor` (features), `version:major`
  (breaking changes). Ask the user if unsure; a docs-only change needs no bump.
- Every bump needs an entry at the top of `CHANGELOG.md` (a test compares it with `package.json`). It is shown in the "About"
  overlay, so write it for the people using the tools: one short bullet per change they notice, no internals.
- After the merge, `.github/workflows/tag.yml` tags the commit as `v<version>`. Never create these tags by hand.

## Before you finish

Run `bun run lint`, `bun run test` and `bun run build`; CI runs the same and blocks the deploy if one fails.

## Commits and pull requests

- Conventional Commits: `type(scope): subject`, English, imperative, no trailing period, first line max 72 characters. The scope is optional.
- Types: `feat` (new capability), `fix` (bug, security, runtime dependency update), `docs`, `refactor`, `perf`, `test`, `build` (toolchain, dev dependencies), `ci` (workflows, Renovate config), `style`, `revert`. Avoid `chore`; use it only if no other type fits.
- Breaking change: `!` after the type or scope, e.g. `feat(api)!: drop v1`.
- Dependency updates (Renovate): `build(deps)` for the grouped minor and patch updates (runtime, dev, toolchain) and dev majors, `fix(deps)` for runtime majors, `ci(deps)` for GitHub Actions.
- The PR title becomes the squash commit on `main`, so it follows the same format.
- PR description: compact, 2-6 lines or bullets with what and why and how it was verified. No filler sections.
