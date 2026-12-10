# Vue Toolkit Utils

Framework-independent TypeScript utilities. No runtime dependencies or Vue imports.
The ESM entry point includes TypeScript declarations and supports tree shaking.

```ts
import {
    clamp,
    roundTo,
    uniqueBy,
    groupBy,
    pick,
    omit,
    chunk,
    partition,
    sortBy,
    keyBy,
    deepClone,
    isPlainObject,
} from '@henicanan/vue-toolkit-utils'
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

### Chunking and partitioning

```ts
chunk([1, 2, 3, 4, 5], 2) // [[1, 2], [3, 4], [5]]
partition([1, 2, 3, 4], (value) => value % 2 === 0) // [[2, 4], [1, 3]]

const mixed: (string | number)[] = ['one', 2, 'three']
const [strings, numbers] = partition(mixed, (value): value is string => typeof value === 'string')
// strings: string[], numbers: number[]
```

`chunk(items, size)` returns new arrays in input order. Size must be a positive
safe integer, including for empty input; otherwise it throws `RangeError`. The
final chunk may be smaller. Sparse positions are preserved.

`partition(items, predicate)` returns `[matched, unmatched]`, preserving order and
item references in both arrays. The predicate receives the original item and index.
Type guards narrow both result arrays; use a guard that fully identifies the type
it asserts, rather than a partial condition such as "positive number". Sparse holes
are skipped. Neither function modifies the input.

### Sorting and indexing

```ts
sortBy(users, 'id') // ascending, new array
sortBy(users, (user) => user.role, 'desc') // descending, stable for equal keys
const byId = keyBy(users, 'id') // Map<number, User>
byId.get(1) // last user with id 1
```

`sortBy(items, key, order = 'asc')` accepts a string/number-valued property or a
`(item, index) => string | number` callback. The callback runs once per present item
before sorting, with the original index. Sorting is stable, including in descending
order; equal keys retain input order. String comparison follows JavaScript's
lexicographic UTF-16 ordering, without locale-specific collation. Numbers compare
numerically. Mixed keys put numbers before strings in ascending order, with the
reverse in descending order. NaN keys always sort last. Other key types throw
`TypeError`; orders other than `asc` and `desc` throw `RangeError`.

`keyBy(items, key)` accepts the same property/callback selectors as `groupBy` and
returns a `Map` with the last item for each key. Updating a duplicate key retains
that key's first insertion position. Map equality and arbitrary key types work as
described above. Both functions skip sparse holes, preserve item references, and
leave the input unchanged.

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

### Deep cloning

```ts
const original = { createdAt: new Date(), items: [{ id: 1 }] }
const copy = deepClone(original)
copy.items[0]!.id = 2 // original remains unchanged
```

`deepClone<T>(value)` wraps the native `structuredClone` API with a consistent
package export. It supports cycles, repeated references, Date, RegExp, Map, Set,
ArrayBuffer and typed arrays. Ordinary buffers are copied without transfer or
detachment. SharedArrayBuffer, when supported, retains shared-memory semantics.

Functions, symbol values, proxies (including Vue reactive proxies), weak
collections and DOM nodes are unsupported and throw the platform's `DataCloneError`.
User-defined class prototypes, methods, non-enumerable and symbol-keyed properties,
property descriptors, and RegExp `lastIndex` are not preserved. Getters can be
evaluated. Use this for supported data, not for cloning arbitrary class instances;
the generic return type does not guarantee class methods survive at runtime.

A runtime with native `structuredClone` is required (available in this project's
Node.js baseline and modern browsers). Missing support throws an explicit error;
there is no JSON fallback or polyfill. See the [structured clone algorithm](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm)
for the platform's supported types and limitations.

### Plain objects

```ts
isPlainObject({ id: 1 }) // true
isPlainObject(Object.create(null)) // true
isPlainObject(new Date()) // false
isPlainObject([]) // false
```

`isPlainObject(value)` is a type guard from `unknown` to
`Record<PropertyKey, unknown>`. It accepts ordinary objects, including objects from
other realms, and null-prototype dictionaries. It rejects class instances and
objects with custom prototype chains. It does not recursively validate properties
or distinguish transparent proxies from their targets. Proxy inspection errors
are not suppressed.

## Development

Run from the repository root:

```bash
pnpm --filter @henicanan/vue-toolkit-utils test
pnpm --filter @henicanan/vue-toolkit-utils typecheck
pnpm --filter @henicanan/vue-toolkit-utils build
pnpm --filter @henicanan/vue-toolkit-utils lint
pnpm --filter @henicanan/vue-toolkit-utils lint:fix
pnpm --filter @henicanan/vue-toolkit-utils format
pnpm --filter @henicanan/vue-toolkit-utils format:check
```

Type checking includes the sources, tests (including API type assertions), and
build configuration. ESLint and Prettier configurations are local to this package;
generated output and coverage files are excluded.
