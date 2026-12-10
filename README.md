# Vue Toolkit

Monorepo with independent packages for Vue, TypeScript, and SCSS.

| Package                       | Contents                        | Documentation                     |
| ----------------------------- | ------------------------------- | --------------------------------- |
| `@henidude/vue-toolkit`       | Vue composables                 | [Vue](packages/vue/README.md)     |
| `@henidude/vue-toolkit-utils` | Framework-independent utilities | [Utils](packages/utils/README.md) |
| `@henidude/vue-toolkit-scss`  | Breakpoints and SCSS mixins     | [SCSS](packages/scss/README.md)   |

CLI and playground development is currently on hold. Their existing code remains
in the repository and is included in build checks.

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
| `pnpm build`        | Vue, utils, CLI, and the existing playground                               |

Root commands delegate to workspace packages that provide the corresponding script
using `pnpm -r --if-present`. SCSS has no separate build: its tests compile the Sass
sources. The playground's Vue component types are checked during its build, after
the Vue package has generated the declarations it imports.

To run checks for a single package:

```bash
pnpm --filter @henidude/vue-toolkit test
pnpm --filter @henidude/vue-toolkit-utils lint
pnpm --filter @henidude/vue-toolkit-scss format:check
```

## CI

The [CI workflow](.github/workflows/ci.yml) installs dependencies from the lockfile
and runs `pnpm check` on Ubuntu with Node.js 24 for each push and pull request.
Manual runs are also available. The pnpm version comes from `packageManager`,
the store is cached, and new changes cancel outdated runs on the same branch.

Checks require no additional secrets. The workflow has read-only access to the
repository contents and does not publish packages. It starts running on GitHub
once the workflow file is pushed, provided Actions are enabled for the repository.
Requiring successful CI before merging a PR is configured separately in branch rules.
