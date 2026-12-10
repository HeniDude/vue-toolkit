# Vue Toolkit

Vue 3.3+ composables. Import from `@henidude/vue-toolkit` and call inside
`setup()` or an active effect scope to dispose timers and subscriptions automatically.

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
reschedule an existing timer. Use arrow callbacks or bind methods that need `this`.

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
range syntax support in the browser.

## Debounced values

```ts
const search = ref('')
const debouncedSearch = useDebounce(search, 300)
```

Accepts a value, ref or getter. Returns its initial value immediately and delays
subsequent updates. Observes replacements, not deep object mutations.

## Development

Run from the repository root:

```bash
pnpm --filter @henidude/vue-toolkit lint
pnpm --filter @henidude/vue-toolkit lint:fix
pnpm --filter @henidude/vue-toolkit format:check
pnpm --filter @henidude/vue-toolkit format
```

ESLint checks TypeScript sources, tests, and JavaScript configuration files.
Prettier formats the package, including JSON and Markdown. Generated `dist` and
coverage files are excluded. Both configurations are local to this package.
