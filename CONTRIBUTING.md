# Contributing

The conventions for this repo (tooling, layout, tests, versioning, docs) are kept in [AGENTS.md](./AGENTS.md) so that
humans and AI coding agents follow the same rules. In short:

1. `bun install`, then `bun run dev` to work on a page.
2. Put pure logic in `src/lib/` (or a tool's `src/viz/`) with a `*.test.ts` next to it; keep the DOM code thin.
3. Update the tool's `README.md` and the root `README.md` when behavior changes.
4. Bump the version (`bun run version:patch|minor|major`) in the same PR as the change and add an entry to
   `CHANGELOG.md`; docs-only changes need none.
5. Run `bun run lint`, `bun run test` and `bun run build` before opening a pull request; CI runs the same.
6. Keep pull requests small and focused, and describe what was and was not tested.
