# ankigen

Every push to `main` publishes `ankigen`, `@ankigen/cli` and `@ankigen/mcp` to npm when it carries a `fix:` or `feat:` commit: semantic-release reads the commit types. Treat every commit message as a release decision.

## Commits

Write Conventional Commits in English, one logical change per commit. Choose the type by what a package user can observe:

- `fix:` a bug a user could hit is gone → patch
- `perf:` the same behaviour, measurably faster or lighter → patch
- `feat:` a user can do something new → minor
- `feat!:` or a `BREAKING CHANGE:` footer when a user must change their code, spec or MCP calls → major
- `docs:`, `test:`, `refactor:`, `chore:`, `ci:`, `build:` for anything a package user cannot observe → no release

Scope names the package the change touches: `feat(cli):`, `fix(core):`, `feat(mcp):`.

When one change both fixes user-visible behaviour and cleans up internals, split it into two commits so the version bump and the release notes describe only what users get.
