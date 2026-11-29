# Upstream

- Source: https://github.com/dmmulroy/anti-slop
- Commit: `d2a9aea3b896ffcb291a85f2c1301aa2543ad8c8` (inferred: every copied file is byte-identical to the pristine snapshot recorded at that commit in `~/projects/scout`)
- Source path: `skills/install-anti-slop/assets/anti-slop/`
- Installed: 2026-11-29, via the `install-anti-slop` skill.

## Installed plugins

- `tools/oxlint/anti-slop/index.ts` (`anti-slop`), registered in `.oxlintrc.json` with every rule at `"error"`, alongside `oxc/no-accumulating-spread`.
- `tools/oxlint/anti-slop/effect/` is copied but not registered: the repo has no direct `effect` dependency.

## Local deviations

None.

`vendor/eslint-stylistic/UPSTREAM.md` records the provenance of the vendored Stylistic code.
