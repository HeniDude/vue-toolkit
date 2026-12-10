# Performance measurements

Run `pnpm measure` from the repository root. The command rebuilds Vue and utils
before running `scripts/measure.mjs`. It prints a JSON report; it does not change
source files or the recorded reports.

To save only JSON after building:

```bash
pnpm --filter @henidude/vue-toolkit build
pnpm --filter @henidude/vue-toolkit-utils build
node --expose-gc scripts/measure.mjs > report.json
```

## Methodology

- Reports use Node.js 24.22.1 on macOS ARM64, one warm-up and seven measured samples
  per timing case. Timings are medians, in milliseconds. Explicit garbage collection
  runs before each sample, outside the measured interval.
- Storage uses Vue's real effect scopes and composables with an in-memory Storage
  implementation and Node's EventTarget. Setup, scope creation and cleanup are outside
  the timed intervals. Each sample performs 2,000 synchronous writes followed by
  200 synthetic native storage events. Each notification targets one key. Assertions
  verify values, write counts and complete listener cleanup.
- This isolates JavaScript notification overhead. It does not measure browser storage
  I/O, rendering, large-object serialization, startup time or memory usage. Timings
  are indicative, not browser performance guarantees or CI thresholds.
- Utils process the same deterministic array of 50,000 objects. Their implementations
  were not changed during this optimization; small timing differences are measurement
  variation, not evidence of a utils speedup.
- Bundle measurements use esbuild 0.27.7, ESM, ES2022, minification, tree shaking and
  production mode. Most rows exclude Vue as an external dependency. The `WithVue`
  rows include the Vue runtime and represent consumer-side tree shaking more closely.
  gzip measurements cover the emitted code only, excluding source maps.

## Storage routing results

The [baseline](baseline.json) uses the storage implementation from commit `3a8470f`.
The [optimized report](optimized.json) uses the implementation added in this change.
Both reports were collected on the same machine with the methodology above.

| Scenario                                                     |    Before |    After |
| ------------------------------------------------------------ | --------: | -------: |
| Native listeners, 1,000 distinct keys                        |     1,000 |        1 |
| Native handler callbacks for 200 events, 1,000 distinct keys |   200,000 |      200 |
| 2,000 writes, 1,000 distinct keys                            | 13.869 ms | 0.962 ms |
| 200 events, 1,000 distinct keys                              |  7.781 ms | 0.260 ms |
| 2,000 writes, 25 subscribers sharing one key                 |  8.035 ms | 7.166 ms |
| 200 events, 25 subscribers sharing one key                   |  1.404 ms | 0.745 ms |

Subscriptions are now indexed by key, with one native event handler per
window/storage area. Unrelated keys are not traversed on writes or native updates.
Shared-key updates still need to update every matching subscriber. Clear events
visit every key. Synchronous deep watching, serialization, write counts and default
cloning semantics remain unchanged; writes are not batched or deferred.

The router adds code: the complete minified Vue export bundle (Vue external) grows
from 10,090 to 10,625 bytes; gzip grows from 3,731 to 3,949 bytes. A `useLocalStorage`
consumer with Vue external grows from 3,198 to 3,733 bytes (1,152 to 1,378 gzip bytes).
This is a deliberate size/runtime tradeoff for subscription scaling and lifecycle
handling, rather than a reduction in every metric.

## Tree shaking

The optimized consumer bundle importing only `useToggle`, including Vue, is
13,030 bytes versus 13,009 bytes when compiling its source directly. `clamp` is
173 bytes through either entry point. Other library implementations are removed.

With Vue external, the `useToggle` barrel import is 1,869 bytes versus 241 bytes for
the direct source. That gap comes from retained external Vue import declarations,
not retained storage or observer implementations. The bundled-Vue comparison avoids
mistaking this artifact for a frontend runtime-code regression.

`pnpm check:bundle` checks relative overhead against direct source imports, allowing
256 bytes for `useToggle` with Vue bundled and 32 bytes for `clamp`. These deterministic
size checks run after builds in `pnpm check` and CI. The timing benchmark stays manual.

## Further work

Large-object serialization and browser storage I/O need separate measurements before
changing persistence policy. Batching or shallow watching would change observable
behavior and should be introduced only through an explicit API decision. Observer
pooling and additional utils optimizations likewise need representative workloads.
