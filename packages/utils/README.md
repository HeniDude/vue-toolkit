# Vue Toolkit Utils

Framework-independent TypeScript utilities. No runtime dependencies or Vue imports.
The ESM entry point includes TypeScript declarations and supports tree shaking.

```ts
import { clamp, roundTo, uniqueBy, groupBy, pick, omit } from '@henidude/vue-toolkit-utils'
```

## Numbers

```ts
clamp(120, 0, 100) // 100
roundTo(1.005, 2) // 1.01
roundTo(1234.56, -2) // 1200
```

`clamp(value, min, max)` uses inclusive bounds. Infinite values and bounds are
supported; a NaN value propagates. NaN bounds or `min > max` throw `RangeError`.

`roundTo(value, precision = 0)` rounds to decimal places, including negative places
for tens, hundreds, etc. Precision must be an integer from -15 through 15, otherwise
it throws `RangeError`. Ties follow `Math.round` toward positive infinity:
`roundTo(-1.005, 2)` is `-1`. NaN, infinities, and negative zero are preserved.
Decimal exponent shifting avoids the usual `1.005 * 100` rounding pitfall, but the
result is still an IEEE 754 number, with its normal representational limits.

## Collections

```ts
const users = [
    { id: 1, role: 'admin' },
    { id: 2, role: 'editor' },
    { id: 1, role: 'editor' },
]

uniqueBy(users, 'id') // first two users
uniqueBy(users, (user) => user.id) // same result

const roles = groupBy(users, 'role') // Map<string, User[]>
roles.get('editor') // second and third users
groupBy(users, (_, index) => index % 2) // Map<number, User[]>
```

Both functions accept readonly arrays and either a property key (including symbols)
or a `(item, index) => key` callback. They return new collections without modifying
the input; item references are retained. Sparse array holes are skipped.

`uniqueBy` preserves input order and keeps the first item per key. `groupBy` returns
a `Map`, preserving the first occurrence order of groups and input order within
each group. Map keys can be strings, numbers, symbols, objects, or any other values;
`1` and `'1'` remain separate, and `'__proto__'` is an ordinary key.

Key equality follows `Set` / `Map` (SameValueZero): NaN keys compare equal, positive
and negative zero share a key, and objects are compared by identity.

## Objects

```ts
const user = { id: 1, name: 'Ada', enabled: true }
pick(user, ['id', 'name']) // { id: 1, name: 'Ada' }
omit(user, ['enabled']) // { id: 1, name: 'Ada' }
```

`pick<T, K>(source, keys)` returns `Pick<T, K>`; `omit<T, K>(source, keys)` returns
`Omit<T, K>`. Unknown keys are rejected by TypeScript; missing optional fields are
skipped. Both return new ordinary objects containing only own enumerable
properties, including numeric and symbol keys. They are intended for plain data
objects; inherited and non-enumerable fields are excluded.

Copies are shallow, so nested values retain their references. Selected getters
are evaluated; property descriptors and prototypes are not preserved. Special
names such as `__proto__` are copied as data properties without changing the
result's prototype. Inputs are never modified.

## Development

Run from the repository root:

```bash
pnpm --filter @henidude/vue-toolkit-utils test
pnpm --filter @henidude/vue-toolkit-utils typecheck
pnpm --filter @henidude/vue-toolkit-utils build
pnpm --filter @henidude/vue-toolkit-utils lint
pnpm --filter @henidude/vue-toolkit-utils lint:fix
pnpm --filter @henidude/vue-toolkit-utils format
pnpm --filter @henidude/vue-toolkit-utils format:check
```

Type checking includes the sources, tests (including API type assertions), and
build configuration. ESLint and Prettier configurations are local to this package;
generated output and coverage files are excluded.
