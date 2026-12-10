# Releasing packages

The public packages are `@henicanan/vue-toolkit`, `@henicanan/vue-toolkit-utils`,
and `@henicanan/vue-toolkit-scss`. They have independent versions. The root workspace,
CLI, playground, and compatibility fixtures are private and must not be published.
Vue and utils are ESM-only; SCSS ships source modules. No playground build runs
when packing or installing a library.

## Record changes

Run `pnpm changeset` after a user-facing change, select only affected public packages,
and write an English summary. Use patch for fixes, minor for additions, and major
for breaking changes. Review pre-1.0 breaking changes deliberately with maintainers.
Infrastructure-only changes do not require a package version bump.

Inspect the plan with `pnpm changeset status`. A compatibility changeset is included;
it has not been applied. Current package versions remain unchanged.

## Prepare a release

1. Run `pnpm install --frozen-lockfile` and `pnpm check`.
2. Run `pnpm check:vue` and `pnpm check:nuxt`, or confirm their CI jobs passed.
3. Run `pnpm version:packages` to apply pending changesets and generate changelogs.
4. Run `pnpm install --lockfile-only` and review versions, changelogs, and lockfile.
5. Run `pnpm check` again against the versioned packages.

Versioning changes files but does not publish. No versioning, commits, tags, pushes,
or publication should happen as an incidental part of an ordinary validation run.

`pnpm check:packages` writes archives under `.cache/packages/` and verifies that
only the manifest, README, LICENSE, and declared distribution files are included.
It checks installed declarations with strict TypeScript, named ESM imports,
Vue SSR, and Sass `pkg:` imports. Loading Sass modules alone must emit no CSS.
Keep package LICENSE files identical to the root MIT license.
Vue and utils rebuild via `prepack`, so manual packing cannot use stale output.

## Publish manually when explicitly authorized

Before the first release, confirm ownership of the `@henicanan` npm scope,
package-name availability, authentication, and permission to publish public packages.
These account-level prerequisites are not checked by local validation.

After release changes have been reviewed and merged, run from the repository root:

```bash
pnpm exec changeset publish
```

This command publishes eligible public packages to npm and creates release tags.
It requires explicit authorization and authenticated npm access. It does not push
git tags; review and push them separately when authorized. Never put npm tokens
in repository files. No publish workflow, credential, or automatic git operation
is configured in this repository.

After publication, verify registry metadata and perform a fresh installation from
npm. The archive consumer checks validate local package contents, not registry state.
