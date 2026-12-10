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
