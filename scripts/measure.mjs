import assert from 'node:assert/strict'
import { setMaxListeners } from 'node:events'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'
import { bundleSize } from './helpers/bundle.mjs'

const vueRequire = createRequire(new URL('../packages/vue/package.json', import.meta.url))
const { effectScope } = vueRequire('vue')
const { useLocalStorage } = await import('../packages/vue/dist/index.js')
const utils = await import('../packages/utils/dist/index.js')

const samples = 7
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const rounded = (value) => Number(value.toFixed(3))

function memoryStorage(counters) {
    const values = new Map()
    return {
        get length() {
            return values.size
        },
        key: (index) => [...values.keys()][index] ?? null,
        getItem: (key) => values.get(key) ?? null,
        setItem(key, value) {
            counters.writes++
            values.set(key, value)
        },
        removeItem: (key) => values.delete(key),
        clear: () => values.clear(),
    }
}

class Host extends EventTarget {
    handlers = new Map()
    callbacks = 0
    constructor(counters) {
        super()
        setMaxListeners(0, this)
        this.localStorage = memoryStorage(counters)
    }
    addEventListener(type, handler, options) {
        if (type !== 'storage') return super.addEventListener(type, handler, options)
        const wrapped = (event) => {
            this.callbacks++
            handler(event)
        }
        this.handlers.set(handler, wrapped)
        super.addEventListener(type, wrapped, options)
    }
    removeEventListener(type, handler, options) {
        super.removeEventListener(type, this.handlers.get(handler) ?? handler, options)
        this.handlers.delete(handler)
    }
    emit(key, newValue) {
        const event = new Event('storage')
        Object.defineProperties(event, {
            storageArea: { value: this.localStorage },
            key: { value: key },
            newValue: { value: newValue },
        })
        this.dispatchEvent(event)
    }
}

function storageSample(count, sharedKey = false) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
    const counters = { writes: 0 }
    const host = new Host(counters)
    Object.defineProperty(globalThis, 'window', { configurable: true, value: host })
    const scope = effectScope()
    try {
        const states = scope.run(() =>
            Array.from({ length: count }, (_, index) =>
                useLocalStorage(sharedKey ? 'shared' : `key-${index}`, 0),
            ),
        )
        const listeners = host.handlers.size
        const writeStart = performance.now()
        for (let index = 1; index <= 2000; index++) states[0].value.value = index
        const writeMs = performance.now() - writeStart
        const eventStart = performance.now()
        for (let index = 1; index <= 200; index++)
            host.emit(sharedKey ? 'shared' : 'key-0', String(index))
        const eventMs = performance.now() - eventStart
        assert.equal(states[0].value.value, 200)
        assert.equal(counters.writes, 2000)
        if (sharedKey) assert.equal(states.at(-1).value.value, 200)
        else if (count > 1) assert.equal(states.at(-1).value.value, 0)
        return {
            writeMs,
            eventMs,
            listeners,
            eventCallbacks: host.callbacks,
            writes: counters.writes,
        }
    } finally {
        scope.stop()
        assert.equal(host.handlers.size, 0, 'Storage listeners must be released')
        if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
        else delete globalThis.window
    }
}

function measureStorage(count, sharedKey = false) {
    storageSample(count, sharedKey)
    const results = Array.from({ length: samples }, () => {
        globalThis.gc?.()
        return storageSample(count, sharedKey)
    })
    return {
        subscribers: count,
        sharedKey,
        writes: results[0].writes,
        listeners: results[0].listeners,
        eventCallbacks: results[0].eventCallbacks,
        writeMs: rounded(median(results.map((result) => result.writeMs))),
        eventMs: rounded(median(results.map((result) => result.eventMs))),
    }
}

function measureOperation(operation) {
    operation()
    const timings = Array.from({ length: samples }, () => {
        globalThis.gc?.()
        const start = performance.now()
        const result = operation()
        assert.ok(result)
        return performance.now() - start
    })
    return rounded(median(timings))
}

const sizes = {}
for (const [label, module, name, withVue] of [
    ['vueAll', './packages/vue/dist/index.js', '*'],
    ['useToggle', './packages/vue/dist/index.js', 'useToggle'],
    ['useToggleDirect', './packages/vue/src/composables/use-toggle/use-toggle.ts', 'useToggle'],
    ['useToggleWithVue', './packages/vue/dist/index.js', 'useToggle', true],
    [
        'useToggleDirectWithVue',
        './packages/vue/src/composables/use-toggle/use-toggle.ts',
        'useToggle',
        true,
    ],
    ['useLocalStorage', './packages/vue/dist/index.js', 'useLocalStorage'],
    ['utilsAll', './packages/utils/dist/index.js', '*'],
    ['clamp', './packages/utils/dist/index.js', 'clamp'],
    ['clampDirect', './packages/utils/src/clamp.ts', 'clamp'],
])
    sizes[label] = await bundleSize(module, name, withVue)

const items = Array.from({ length: 50000 }, (_, index) => ({
    id: index % 5000,
    score: index % 997,
}))
const report = {
    environment: { node: process.version, platform: process.platform, arch: process.arch, samples },
    bundleSizes: sizes,
    storage: [
        measureStorage(1),
        measureStorage(100),
        measureStorage(1000),
        measureStorage(25, true),
    ],
    utils: {
        items: items.length,
        medianMs: {
            groupBy: measureOperation(() => utils.groupBy(items, 'id')),
            uniqueBy: measureOperation(() => utils.uniqueBy(items, 'id')),
            sortBy: measureOperation(() => utils.sortBy(items, 'score')),
            keyBy: measureOperation(() => utils.keyBy(items, 'id')),
            partition: measureOperation(() =>
                utils.partition(items, (item) => item.score % 2 === 0),
            ),
            chunk: measureOperation(() => utils.chunk(items, 100)),
        },
    },
}
console.log(JSON.stringify(report, null, 2))
