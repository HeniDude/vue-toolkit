# Vue Toolkit

Monorepo with independent packages for Vue, TypeScript, and SCSS.

| Package                       | Contents                        | Documentation                     |
| ----------------------------- | ------------------------------- | --------------------------------- |
| `@henicanan/vue-toolkit`       | Vue composables                 | [Vue](packages/vue/README.md)     |
| `@henicanan/vue-toolkit-utils` | Framework-independent utilities | [Utils](packages/utils/README.md) |
| `@henicanan/vue-toolkit-scss`  | Breakpoints and SCSS mixins     | [SCSS](packages/scss/README.md)   |

CLI and playground development is currently on hold. CLI remains part of package
build checks. The playground is a private development workspace and is excluded
from root builds and published library packages.

## Getting started

Development requires Node.js **22.13+**. Node.js 24 is recommended and used in CI.
The pnpm version is pinned in `package.json`: **11.1.3**.

```bash
pnpm install --frozen-lockfile
pnpm check
```

To update dependencies intentionally, use `pnpm add` or `pnpm install` and include
the updated `pnpm-lock.yaml` in your commit.

## Checks

`pnpm check` runs the following commands in sequence and stops on the first failure:

| Command             | Coverage                                                                   |
| ------------------- | -------------------------------------------------------------------------- |
| `pnpm lint`         | ESLint in Vue and utils, including tests and JS configuration files        |
| `pnpm format:check` | Prettier in Vue, utils, and SCSS                                           |
| `pnpm typecheck`    | Vue and utils types, including tests and build configurations; CLI sources |
| `pnpm test`         | All Vue, utils, and SCSS tests                                             |
| `pnpm build`        | Package builds under `packages/*`: Vue, utils, and CLI                     |
| `pnpm check:bundle` | Tree-shaking budgets for selected public imports after building            |

Root commands delegate to workspace packages that provide the corresponding script
using `pnpm -r --if-present`. SCSS has no separate build: its tests compile the Sass
sources. The root build explicitly selects `packages/*`, so neither `pnpm build`
nor `pnpm check` builds the playground. To build it manually, use
`pnpm build:playground`; this first builds the Vue package to generate the
declarations the playground imports.

Library package manifests restrict published files to their own `dist` directories
or SCSS source modules. The root workspace and playground are both marked private.
Installing a library package does not include or build the playground.

`check:bundle` compares consumer bundles for `useToggle`, `useEventListener` and `clamp` against direct
source imports. It runs after the builds and is also part of CI. Timing benchmarks
are kept separate from pass/fail checks because wall-clock results vary by machine.

To run checks for a single package:

```bash
pnpm --filter @henicanan/vue-toolkit test
pnpm --filter @henicanan/vue-toolkit-utils lint
pnpm --filter @henicanan/vue-toolkit-scss format:check
```

## Performance measurements

```bash
pnpm measure
pnpm measure:dom
```

This builds Vue and utils and prints a JSON report containing minified/gzip bundle
sizes, storage subscription counters, and median operation timings. See
[benchmark methodology and results](benchmarks/README.md) for the recorded baseline,
optimized results, limitations, and commands for saving a new report.
`measure:dom` measures fixed/reactive event subscriptions and repeated scope cleanup
in Node, and generates a standalone browser fixture under `.cache/dom-bench/` for
native ResizeObserver, IntersectionObserver and event-wrapper measurements.

## CI

The [CI workflow](.github/workflows/ci.yml) installs dependencies from the lockfile
and runs `pnpm check` on Ubuntu with Node.js 24 for each push and pull request.
Manual runs are also available. The pnpm version comes from `packageManager`,
the store is cached, and new changes cancel outdated runs on the same branch.

Checks require no additional secrets. The workflow has read-only access to the
repository contents and does not publish packages. It starts running on GitHub
once the workflow file is pushed, provided Actions are enabled for the repository.
Requiring successful CI before merging a PR is configured separately in branch rules.

## Compatibility and releases

`pnpm check:vue` builds the Vue package and checks representative Vue 3 releases
in isolated installations. Pass an exact version to check one release, for example
`pnpm check:vue 3.0.0`. `pnpm check:nuxt` verifies a packed consumer in Nuxt 3.21.11.
Both commands install fixture dependencies under ignored `.cache/` directories.
The CI workflow runs the Vue version matrix and Nuxt smoke check as separate jobs.

`pnpm check:packages` packs Vue, utils, and SCSS, verifies their file allowlists and
metadata, installs the archives in a consumer, and checks TypeScript, ESM, SSR, and
Sass imports. It is included in `pnpm check` and never publishes. CLI is private
while its development is on hold.

Changesets manages independent public package versions and English changelogs.
See [release instructions](RELEASING.md). No automated publishing is configured.
