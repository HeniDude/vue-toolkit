# Changesets

Run `pnpm changeset` for a user-facing change and select the affected public packages.
Use English summaries. Package versions are independent; CLI and playground are private.

Run `pnpm version:packages` only when preparing a release. This applies pending changesets,
updates versions and changelogs, and consumes the changeset files. It does not publish.
See [release instructions](../RELEASING.md) for validation and manual publishing.
