# Vue Toolkit

Vue 3.0+ composables. Import from `@henicanan/vue-toolkit` and call inside
`setup()` to dispose timers and subscriptions automatically. Vue 3.2+ also supports
calling composables inside an active effect scope.

## Scope and cleanup

Create composables synchronously inside component `setup()` or, on Vue 3.2+, an
active effect scope. Automatic cleanup runs on component unmount or scope disposal.
On Vue 3.0/3.1, use component setup because native effect scopes are unavailable.

`useDebounce`, `useMediaQuery`, `useBreakpoints`, and `useDocumentVisibility` expose
no explicit stop control. Always give them a component or active scope owner.
Calling them without an owner in the browser can leave watchers/listeners active.
For Vue 3.2+, an explicit scope also works outside a component:

```ts
import { effectScope } from 'vue'
import { useMediaQuery } from '@henicanan/vue-toolkit'

const scope = effectScope()
const wide = scope.run(() => useMediaQuery('(min-width: 800px)'))!
// When the consumer is finished:
scope.stop()
```

APIs exposing cleanup controls can also be used without a scope if the caller
cleans up explicitly. Use their documented `stop()`, `cancel()`, or `pause()` methods;
these controls differ in whether later calls can restart the operation.

## State

```ts
const { value, toggle, setTrue, setFalse } = useToggle(false)
```

`value` is a readonly boolean ref. `toggle()` returns the new value.

## Delayed functions

```ts
const save = useDebounceFn((text: string) => persist(text), 300)
save('draft')
save.cancel()
save.flush()

const onScroll = useThrottleFn((position: number) => update(position), 100)
onScroll(42)
onScroll.cancel()
```

Debounce invokes the latest arguments after a quiet period. `flush()` runs a pending
call immediately and returns its result, or `undefined` if nothing is pending.
Throttle invokes the first call immediately and retains the latest trailing call,
with at least one interval between invocations. `cancel()` also resets its interval.
Both wrappers return `void` when called, accept a number, ref or getter for the delay
(milliseconds), and read that delay on each call. Changing the delay alone does not
reschedule an existing timer. Delays must be finite and non-negative; zero is supported.
Invalid delays throw `RangeError` before invoking a callback or changing a pending call.
Use arrow callbacks or bind methods that need `this`.

Without `window`, calling either wrapper is a no-op: no callbacks run and no timers
are created. `flush()` returns `undefined`. Server calls are not queued for mount;
call the wrapper again from client code when needed. This is the same browser-only
execution policy as the controlled timers below.

## Events

```ts
const button = ref<HTMLButtonElement | null>(null)
const stop = useEventListener(
    button,
    'click',
    (event) => {
        console.log(event.clientX)
    },
    { passive: true },
)
```

Accepts an EventTarget, nullable ref, or getter. Reactive target changes rebind the
listener after rendering. `stop()` permanently removes the listener and watcher.
Fixed targets are subscribed directly without a Vue watcher; a fixed null or
undefined target is a no-op. Refs and getters retain reactive tracking, including
getters whose initial result is null. Native handler context, ordering and event
options are preserved; listeners are not delegated through a shared callback.
For SSR, pass browser globals through a guarded getter:

```ts
useEventListener(() => (typeof window === 'undefined' ? undefined : window), 'resize', onResize)
```

## Outside clicks

```ts
const panel = ref<HTMLElement | null>(null)
const trigger = ref<HTMLElement | null>(null)
const enabled = ref(true)
const stop = useClickOutside(panel, () => closeMenu(), {
    ignore: [trigger],
    enabled,
})
```

Listens for `pointerdown` in capture phase on the target's owner document. Handles
mouse, touch, and pen input. Descendants and ignored elements are detected through
the event's composed path, including open shadow DOM. Closed shadow roots hide
their internal elements: pass the host as the target or ignored element.
Targets and ignored elements accept an element, nullable ref, or getter. The ignore
array and `enabled` also accept refs or getters. A missing target never fires the
handler. Target document changes rebind the listener after rendering. `stop()` is permanent.

## Keyboard shortcuts

```ts
const stopEscape = useKeydown('Escape', () => closeMenu())
const stopSave = useKeydown(['s', 'Enter'], () => save(), {
    ctrl: true,
    preventDefault: true,
    ignoreEditable: true,
    repeat: false,
})
```

Keys accept a string, array, ref, or getter and match `KeyboardEvent.key`.
Single-character keys are case-insensitive; named keys such as `Escape` are exact.
Modifiers (`ctrl`, `alt`, `shift`, `meta`) must match exactly and default to `false`.
Set `meta: true` instead of `ctrl: true` for a Command shortcut.

The default target is `window`; `target` can be a window, document, HTML element,
nullable ref, or getter. Reactive target changes rebind after rendering. Repeated
events and editable controls are allowed by default. `repeat: false` skips repeats;
`ignoreEditable: true` skips inputs, textareas, selects, and contenteditable elements.
IME composition is always ignored. `preventDefault` applies only to matching events.
The returned function permanently stops the listener.

## Scroll locking

```ts
const { isLocked, lock, unlock, stop } = useScrollLock()
lock()
unlock()

// Lock a specific element immediately after mount:
const panelLock = useScrollLock(panel, true)
```

Defaults to `document.body`, initially unlocked. The target accepts an HTML element,
nullable ref, or getter. `isLocked` is a readonly ref of the requested lock state;
style changes follow rendering, so a missing target can be locked when it appears.
In components, locking starts after mount. On the server it has no DOM effects.

Multiple instances share a lock counter for each element. The last release restores
the original inline overflow values and priorities, preserving unrelated styles.
`stop()` releases this instance's lock, resets its state, and disables future calls
to `lock()`. Scope disposal does the same. Scroll locking uses `overflow: hidden`;
it does not compensate for scrollbar width or prevent touch gestures separately.

## Element resizing

```ts
const panel = ref<HTMLElement | null>(null)
const { width, height, stop } = useResizeObserver(panel)

// Optional native callback and observation options:
useResizeObserver(panel, (entries) => updateLayout(entries), { box: 'border-box' })
```

Accepts an element, nullable ref, or getter. Observation starts after component mount,
or immediately in a standalone effect scope. Changing the target disconnects the
previous observer after rendering and resets the dimensions to `undefined`.
`width` and `height` are readonly refs, populated from `entry.contentRect` after the
first notification. They always describe the content box in CSS pixels, even when
the `box` option selects another box to observe.

SSR and browsers without `ResizeObserver` leave dimensions undefined. No polyfill
is included. `stop()` permanently disconnects and keeps the last reported dimensions;
scope disposal also disconnects. Notifications from a disconnected observer are ignored.

## Media queries and breakpoints

```ts
const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
const breakpoints = useBreakpoints({ sm: 640, md: 768, lg: 1024 })
const desktop = breakpoints.greaterOrEqual('lg')
const mobile = breakpoints.smaller('md')
const tablet = breakpoints.between('md', 'lg')
```

Media queries and breakpoint methods return readonly boolean refs. They are `false`
on the server and initially during component hydration; browser observation starts
after mount. In a standalone effect scope it starts immediately when available.
Create breakpoint subscriptions during setup, just like other composables.

Queries accept a string, ref or getter. Breakpoints accept an object, ref or getter
whose values are non-negative finite pixel thresholds. `greaterOrEqual` includes
the threshold, `smaller` excludes it, and `between` includes the lower bound and
excludes the upper bound. Exclusive comparisons require CSS Media Queries Level 4
range syntax support in the browser. `between` rejects equal or reversed thresholds
with `RangeError`, including during SSR subscription creation. Reactive changes
revalidate the range before replacing the browser query. Errors from reactive
updates follow Vue's watcher error handling.

## Debounced values

```ts
const search = ref('')
const debouncedSearch = useDebounce(search, 300)
```

Accepts a value, ref or getter. Returns its initial value immediately and delays
subsequent updates. Observes replacements, not deep object mutations.
The delay accepts a number, ref, or getter and is read when a value update is scheduled.
It must be finite and non-negative; zero schedules an asynchronous update. Invalid
values throw `RangeError` through Vue's watcher error handling and leave an existing
pending update intact. Changing only the delay does not reschedule an update.
Without `window`, returns the initial value without creating a watcher or timer.

## Persistent state

```ts
const {
    value: settings,
    remove,
    error,
    isSupported,
    stop,
} = useLocalStorage('settings', {
    theme: 'light',
})
settings.value.theme = 'dark'
remove()

const { value: draft } = useSessionStorage('draft', '')
draft.value = 'Work in progress'
```

Both composables return a writable `value` ref, readonly `error` and `isSupported`
refs, and `remove()` / `stop()` methods. Defaults are cloned through the serializer
so nested mutations do not alter the fallback. JSON serialization is the default;
values must be JSON-compatible and stored data must have the expected shape. No
schema validation or merging with defaults is performed. A custom serializer can
handle other types:

```ts
const date = useLocalStorage('last-visit', new Date(), {
    serializer: {
        read: (raw) => new Date(raw),
        write: (value) => value.toISOString(),
    },
})
```

In components, reads and subscriptions start after mount, preserving the initial
default during SSR and hydration. A standalone effect scope starts immediately
when storage is available. `isSupported` indicates API availability, not guaranteed
read/write permission. Before mount and on the server it is `false`.

Assignments and nested mutations are saved synchronously. Missing keys are not
written automatically. `remove()` deletes the key and resets to a fresh default
without recreating the stored value. The key can be a string, ref, or getter;
switching it loads the new key without writing either key.

Instances in this module using the same storage and key synchronize within the
current window. Subscriptions are indexed by key and share one native `storage`
listener per window/storage area. The last subscriber releases that listener;
changing a key moves its subscription without replacing the shared handler.
Native `storage` events handle other documents: localStorage can
sync across same-origin tabs; sessionStorage remains scoped to its tab and can
sync with its same-origin frames. Updates, removals, and `clear()` are supported.
Direct same-window calls to native storage are not observed by existing instances.

Storage access, serialization, quota, and parsing failures are exposed through
`error` instead of thrown. Invalid stored data falls back to the default and is
left untouched until a successful write. Values remain editable when storage is
unavailable. `stop()` and scope disposal stop persistence and synchronization;
the local ref remains usable. After stopping, `remove()` only resets local state.

## Clipboard

```ts
const { copy, copied, isSupported, error } = useClipboard({ copiedDuration: 1500 })
const success = await copy('Text to copy')
```

`copy()` accepts a string, ref, or getter and resolves to a boolean. Failures are
available through the readonly `error` ref and do not reject the promise. The
readonly `copied` flag resets after `copiedDuration` milliseconds (default 1500).
The duration must be finite and non-negative. Only the latest started request
updates state; all calls resolve according to their own native operation's result.

Support detection starts after component mount, or immediately in standalone
scopes, and refreshes on each copy. Uses `navigator.clipboard.writeText`, requiring
a secure context and browser permission; call from a user action such as a button
click. There is no legacy fallback. `stop()` and scope disposal clear the timer,
reset `copied`, and ignore pending results. Further calls to `copy()` return false.
An already started native write cannot be cancelled.

## Element intersection

```ts
const target = ref<HTMLElement | null>(null)
const { isIntersecting, entry, isSupported, stop } = useIntersectionObserver(
    target,
    (entries) => updateVisibility(entries),
    { rootMargin: '100px', threshold: [0, 0.5, 1] },
)
```

Accepts an element, nullable ref, or getter, an optional native callback, and options.
`root` accepts an element, document, nullable ref, or getter (default: viewport).
`rootMargin` and `threshold` also accept refs or getters. Changing the target or
options recreates the observer after rendering and resets the state.

`isIntersecting`, `entry`, and `isSupported` are readonly refs. Intersection starts
as `false` and the entry is undefined until the first notification. A batch uses
the last entry matching the target. Observation starts after component mount or
immediately in a standalone scope. SSR and unsupported browsers have no observer.
Native option validation errors are not suppressed; no polyfill is included.
`stop()` and scope disposal permanently disconnect, retain the last reported state,
and ignore notifications from old observers.

## Controlled timers

```ts
const timeout = useTimeoutFn((message: string) => notify(message), 2000)
timeout.start('Saved')
timeout.stop()
// timeout.isPending is a readonly boolean ref

const interval = useIntervalFn(() => refresh(), 1000)
interval.resume()
interval.pause()
// interval.isActive is a readonly boolean ref
```

Both timers start idle and require an explicit call. `useTimeoutFn.start()` replaces
the pending call, preserves its arguments, and clears `isPending` before invoking
the callback. `stop()` cancels the call; a later `start()` can restart it.

`useIntervalFn.resume()` starts an interval without an immediate callback; repeated
calls while active have no effect. `pause()` stops it, and resuming starts a full
new interval. Async callbacks are not awaited or serialized; handle their errors
and concurrency in the callback.

Delays accept a number, ref, or getter and are read on start/resume. Changing the
delay alone does not reschedule an active timer; pause and resume an interval to
apply a new delay. Timeout delays must be finite and non-negative; intervals must
be finite and positive. Invalid values throw `RangeError` before scheduling.
The default delay is 1000 ms. Native browser timer limits and throttling apply.

Without `window`, start/resume are no-ops. Scope disposal cancels timers and disables
retained start/resume controls. These functions do not automatically start after mount.

## Document visibility

```ts
const visibility = useDocumentVisibility()
const { pause, resume } = useIntervalFn(() => refresh(), 1000)
const updateTimer = () => {
    if (visibility.value === 'visible') resume()
    else pause()
}
onMounted(updateTimer)
watch(visibility, updateTimer)
```

Returns a readonly ref of `document.visibilityState` (`visible` or `hidden`).
Defaults to `visible` during SSR and initial component hydration, then reads the
actual state and listens for `visibilitychange` after mount. In a standalone effect
scope it starts immediately when a document is available. The listener is removed
on scope disposal. With no document, the value remains `visible`.

## Development

Run from the repository root:

```bash
pnpm --filter @henicanan/vue-toolkit lint
pnpm --filter @henicanan/vue-toolkit lint:fix
pnpm --filter @henicanan/vue-toolkit format:check
pnpm --filter @henicanan/vue-toolkit format
```

ESLint checks TypeScript sources, tests, and JavaScript configuration files.
Prettier formats the package, including JSON and Markdown. Generated `dist` and
coverage files are excluded. Both configurations are local to this package.

## Compatibility

The peer dependency is `vue: ^3.0.0`. CI runs the full test suite, source type checks,
packed declaration checks, and an ESM SSR consumer against Vue 3.0.0, 3.1.0, 3.2.0,
3.3.0, 3.4.0, 3.5.0, and 3.5.46. These are representative releases, not every patch.
The package is ESM-only and targets ES2022; older browsers need application-level
transpilation and any required browser API polyfills.

Vue 3.0/3.1 uses component unmount for automatic cleanup because native effect scopes
are unavailable. Use composables synchronously inside `setup()` on those versions.
See **Scope and cleanup** above for APIs requiring an owner and explicit cleanup controls.

Vue 3.0.0, 3.1.0, and 3.2.0 contain an upstream `HostElement` generic constraint error with
modern TypeScript. The consumer check tolerates only that exact Vue dependency
diagnostic; library declarations remain checked. Applications using these old Vue
types may need `skipLibCheck: true` or a newer Vue patch.

### Nuxt 3

Use named imports in a component's setup, without installing a Nuxt module:

```vue
<script setup lang="ts">
import { useLocalStorage } from '@henicanan/vue-toolkit'

const { value: settings } = useLocalStorage('settings', { theme: 'light' })
</script>

<template>
    <p>{{ settings.theme }}</p>
</template>
```

A separate CI fixture installs the packed package in Nuxt 3.21.11 and checks its
production client/server build and prerendered SSR output. It does not claim to test
every Nuxt 3 release or browser hydration. Browser-dependent state uses its documented
SSR default and initializes after mount. No automatic imports or Nuxt module are provided.

The [Nuxt hydration fixture](https://github.com/HeniDude/vue-toolkit/tree/main/scripts/fixtures/nuxt3#readme) documents a manual
Chromium check of hydration, persisted storage, media-query boundaries, DOM subscriptions,
observer cleanup, and remounting. These browser checks are separate from CI.
