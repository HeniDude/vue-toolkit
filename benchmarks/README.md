# Performance measurements

Run `pnpm measure` from the repository root. The command rebuilds Vue and utils
before running `scripts/measure.mjs`. It prints a JSON report; it does not change
source files or the recorded reports.

To save only JSON after building:

```bash
pnpm --filter @henicanan/vue-toolkit build
pnpm --filter @henicanan/vue-toolkit-utils build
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
The [optimized report](optimized.json) uses the storage routing implementation from
commit `7acd056`. These stored bundle sizes describe that revision; later changes
may produce different sizes when rerunning the scripts.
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
256 bytes each for `useToggle` and `useEventListener` with Vue bundled and 32 bytes for `clamp`. These deterministic
size checks run after builds in `pnpm check` and CI. The timing benchmark stays manual.

## DOM subscriptions and native observers

Run `pnpm measure:dom` to build the Vue package and collect Node event/lifecycle
measurements. It also generates a standalone browser fixture under
`.cache/dom-bench/current.html`; generated files are ignored by Git.

For native browser measurements, serve that fixture through the existing local
Vite server and open `/@fs/<absolute-workspace-path>/.cache/dom-bench/current.html`.
The page runs native ResizeObserver and IntersectionObserver cases and renders its
JSON report. No playground source changes are required. The fixture bundles Vue
and the library in production mode. No benchmark server is started by the script.
Keep the benchmark tab active while collecting native observer results.

To save Node JSON after building:

```bash
node --expose-gc scripts/measure-dom.mjs > dom-report.json
```

The optional first argument labels generated fixtures, for example
`node --expose-gc scripts/measure-dom.mjs candidate` writes `candidate.html` and
`candidate.mjs`. It labels the current build; it does not select a Git revision.

Recorded data:

- [Node baseline](dom-node-baseline.json) and [Node optimized](dom-node-optimized.json).
- [Browser baseline](dom-browser-baseline.json) and [Browser optimized](dom-browser-optimized.json).

The baseline uses `useEventListener` from commit `7acd056`; the optimized reports
use the fixed-target fast path in this change. Each timing uses one warm-up and
seven samples. Event cases create 1,000 subscriptions, dispatch 50 events and dispose
the owning scope. Callback counts and zero active registrations are asserted.
The reported `effects` count inspects Vue 3.5's scope bookkeeping for diagnostic
purposes; it is not an application-facing Vue API contract.

| Browser event case (1,000 subscriptions) | Before |  After |
| ---------------------------------------- | -----: | -----: |
| Fixed target watcher count               |  1,000 |      0 |
| Fixed target setup                       | 1.3 ms | 0.8 ms |
| Fixed target disposal                    | 1.2 ms | 1.0 ms |
| Fixed target, 50 event dispatches        | 5.8 ms | 5.7 ms |
| Null target watcher count                |  1,000 |      0 |
| Ref/getter watcher count                 |  1,000 |  1,000 |

Fixed targets now subscribe directly, while refs and getters keep reactive rebinding.
The emitted event handlers are unchanged; most dispatch time is native callback work.
These are local browser medians with coarse timing resolution, not universal speedups.

Native observer cases create 100 or 1,000 real elements and observers, wait for the
initial native notifications, stop the scope and mutate the elements. They assert
that observers are disconnected and no post-stop callbacks arrive. All cases passed.
The recorded optimized setup medians for 1,000 observers were 1.2 ms (resize) and
2.0 ms (intersection). Observer implementations were not changed; differences from
baseline timings are run-to-run variation.

The optimized browser report additionally measures 1,000 `useClickOutside` and
`useKeydown` instances on one document. Their 50 synthetic events took 10.7 ms and
8.7 ms respectively, representing 50,000 handler calls. Each instance still owns its
native listener and reactive target watcher. Those diagnostic cases were added after
the initial baseline; no before/after speedup is claimed for these wrappers.

Observer pooling is deferred because callbacks receive the native observer, including
methods such as `disconnect()` and `unobserve()`. Sharing it changes isolation between
instances. Event delegation likewise changes ordering relative to external handlers
and can change `stopImmediatePropagation` behavior. Existing native semantics are
covered by tests and remain intact.

### Cleanup and heap samples

The lifecycle case runs 100 cycles of 100 fixed-target listeners and asserts zero
active registrations after every disposal. Node samples use explicit GC when launched
with `--expose-gc`; browser samples do not force GC. Heap readings are included for
diagnostics, including positive deltas, and vary with the runtime, JIT, GC timing and
Vite's injected development client. They do not prove the absence or presence of a
memory leak. No browser heap-snapshot retention analysis was performed.

## Further work

Large-object serialization and browser storage I/O need separate measurements before
changing persistence policy. Batching or shallow watching would change observable
behavior and should be introduced only through an explicit API decision. Observer
pooling and additional utils optimizations likewise need representative workloads
and an explicit decision about callback isolation and native API semantics.
