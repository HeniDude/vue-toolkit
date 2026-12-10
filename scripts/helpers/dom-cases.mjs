import { effectScope, nextTick, shallowRef } from 'vue'
import {
    useClickOutside,
    useEventListener,
    useIntersectionObserver,
    useKeydown,
    useResizeObserver,
} from '../../packages/vue/dist/index.js'

const samples = 7
const round = (value) => Number(value.toFixed(3))
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const ensure = (condition, message) => {
    if (!condition) throw new Error(message)
}
const heap = () =>
    globalThis.process?.memoryUsage?.().heapUsed ??
    globalThis.performance?.memory?.usedJSHeapSize ??
    null

class Target extends EventTarget {
    active = 0
    addEventListener(...args) {
        this.active++
        super.addEventListener(...args)
    }
    removeEventListener(...args) {
        this.active--
        super.removeEventListener(...args)
    }
}

function eventSample(count, mode) {
    const target = new Target()
    const scope = effectScope()
    const callbacks = { count: 0 }
    const input =
        mode === 'ref'
            ? shallowRef(target)
            : mode === 'getter'
              ? () => target
              : mode === 'null'
                ? null
                : target
    const started = performance.now()
    scope.run(() => {
        for (let index = 0; index < count; index++) {
            useEventListener(input, 'bench', () => {
                callbacks.count++
            })
        }
    })
    const setupMs = performance.now() - started
    const effects = scope.effects.length
    const dispatchStarted = performance.now()
    for (let index = 0; index < 50; index++) target.dispatchEvent(new Event('bench'))
    const dispatchMs = performance.now() - dispatchStarted
    const teardownStarted = performance.now()
    scope.stop()
    const teardownMs = performance.now() - teardownStarted
    ensure(target.active === 0, 'Event handlers remain registered after scope disposal')
    ensure(callbacks.count === (mode === 'null' ? 0 : count * 50), 'Unexpected callback count')
    target.dispatchEvent(new Event('bench'))
    ensure(callbacks.count === (mode === 'null' ? 0 : count * 50), 'Stopped callbacks still run')
    return { setupMs, dispatchMs, teardownMs, effects, activeAfterStop: target.active }
}

function eventMeasurements(count, mode) {
    eventSample(count, mode)
    const results = Array.from({ length: samples }, () => {
        globalThis.gc?.()
        return eventSample(count, mode)
    })
    return {
        count,
        mode,
        effects: results[0].effects,
        activeAfterStop: results[0].activeAfterStop,
        setupMs: round(median(results.map((value) => value.setupMs))),
        dispatchMs: round(median(results.map((value) => value.dispatchMs))),
        teardownMs: round(median(results.map((value) => value.teardownMs))),
    }
}

async function waitFor(check) {
    for (let frame = 0; frame < 60; frame++) {
        if (check()) return
        await new Promise(requestAnimationFrame)
    }
    ensure(check(), 'Observer callbacks did not arrive within 60 animation frames')
}

async function observerSample(count, type) {
    const name = type === 'resize' ? 'ResizeObserver' : 'IntersectionObserver'
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name)
    const Native = globalThis[name]
    const active = new Set()
    let created = 0
    let notifications = 0
    class Tracked extends Native {
        constructor(callback, options) {
            super(callback, options)
            active.add(this)
            created++
        }
        disconnect() {
            active.delete(this)
            super.disconnect()
        }
    }
    Object.defineProperty(globalThis, name, { configurable: true, value: Tracked })
    const container = document.createElement('div')
    container.style.cssText = 'position:fixed;left:-10000px;top:0;width:10px;'
    const elements = Array.from({ length: count }, () => {
        const element = document.createElement('div')
        element.style.cssText = 'width:10px;height:1px;'
        container.append(element)
        return element
    })
    document.body.append(container)
    const scope = effectScope()
    try {
        const started = performance.now()
        scope.run(() => {
            for (const element of elements) {
                const callback = () => {
                    notifications++
                }
                if (type === 'resize') useResizeObserver(element, callback)
                else useIntersectionObserver(element, callback)
            }
        })
        const setupMs = performance.now() - started
        const effects = scope.effects.length
        await waitFor(() => notifications >= count)
        const startedTeardown = performance.now()
        scope.stop()
        const teardownMs = performance.now() - startedTeardown
        ensure(active.size === 0, 'Native observers remain connected after scope disposal')
        const callbacksAtStop = notifications
        for (const element of elements) element.style.width = '11px'
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
        ensure(notifications === callbacksAtStop, 'Disconnected observer callback still runs')
        return { setupMs, teardownMs, created, effects, activeAfterStop: active.size }
    } finally {
        scope.stop()
        container.remove()
        if (descriptor) Object.defineProperty(globalThis, name, descriptor)
        else delete globalThis[name]
    }
}

async function observerMeasurements(count, type) {
    await observerSample(count, type)
    const results = []
    for (let index = 0; index < samples; index++) results.push(await observerSample(count, type))
    return {
        count,
        type,
        created: results[0].created,
        effects: results[0].effects,
        activeAfterStop: results[0].activeAfterStop,
        setupMs: round(median(results.map((value) => value.setupMs))),
        teardownMs: round(median(results.map((value) => value.teardownMs))),
    }
}

function wrapperSample(count, type) {
    const eventType = type === 'clickOutside' ? 'pointerdown' : 'keydown'
    const addDescriptor = Object.getOwnPropertyDescriptor(document, 'addEventListener')
    const removeDescriptor = Object.getOwnPropertyDescriptor(document, 'removeEventListener')
    const add = document.addEventListener
    const remove = document.removeEventListener
    let active = 0
    let callbacks = 0
    document.addEventListener = function (event, ...args) {
        if (event === eventType) active++
        return add.call(this, event, ...args)
    }
    document.removeEventListener = function (event, ...args) {
        if (event === eventType) active--
        return remove.call(this, event, ...args)
    }
    const panel = document.createElement('div')
    document.body.append(panel)
    const scope = effectScope()
    try {
        const started = performance.now()
        scope.run(() => {
            for (let index = 0; index < count; index++) {
                const callback = () => {
                    callbacks++
                }
                if (type === 'clickOutside') useClickOutside(panel, callback)
                else useKeydown('BenchmarkKey', callback, { target: document })
            }
        })
        const setupMs = performance.now() - started
        const effects = scope.effects.length
        const listeners = active
        const dispatchStarted = performance.now()
        for (let index = 0; index < 50; index++) {
            if (type === 'clickOutside')
                document.body.dispatchEvent(
                    new PointerEvent('pointerdown', { bubbles: true, composed: true }),
                )
            else
                document.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'BenchmarkKey', bubbles: true }),
                )
        }
        const dispatchMs = performance.now() - dispatchStarted
        const teardownStarted = performance.now()
        scope.stop()
        const teardownMs = performance.now() - teardownStarted
        ensure(active === 0, 'Wrapper listeners remain after disposal')
        ensure(callbacks === count * 50, 'Unexpected wrapper callback count')
        if (type === 'clickOutside')
            document.body.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, composed: true }),
            )
        else
            document.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'BenchmarkKey', bubbles: true }),
            )
        ensure(callbacks === count * 50, 'Stopped wrapper callbacks still run')
        return { setupMs, dispatchMs, teardownMs, effects, listeners, activeAfterStop: active }
    } finally {
        scope.stop()
        panel.remove()
        if (addDescriptor) Object.defineProperty(document, 'addEventListener', addDescriptor)
        else delete document.addEventListener
        if (removeDescriptor)
            Object.defineProperty(document, 'removeEventListener', removeDescriptor)
        else delete document.removeEventListener
    }
}

function wrapperMeasurements(count, type) {
    wrapperSample(count, type)
    const results = Array.from({ length: samples }, () => wrapperSample(count, type))
    return {
        count,
        type,
        effects: results[0].effects,
        listeners: results[0].listeners,
        activeAfterStop: results[0].activeAfterStop,
        setupMs: round(median(results.map((value) => value.setupMs))),
        dispatchMs: round(median(results.map((value) => value.dispatchMs))),
        teardownMs: round(median(results.map((value) => value.teardownMs))),
    }
}

async function lifecycleMeasurements() {
    // Warm up Vue and event paths before sampling heap growth.
    for (let index = 0; index < 10; index++) eventSample(100, 'direct')
    await new Promise((resolve) => setTimeout(resolve, 0))
    globalThis.gc?.()
    const heapBefore = heap()
    for (let index = 0; index < 100; index++) eventSample(100, 'direct')
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    globalThis.gc?.()
    const heapAfter = heap()
    return {
        cycles: 100,
        listenersPerCycle: 100,
        activeAfterEveryStop: 0,
        forcedGc: typeof globalThis.gc === 'function',
        heapBefore,
        heapAfter,
        heapDeltaBytes: heapBefore === null || heapAfter === null ? null : heapAfter - heapBefore,
    }
}

export async function runDomMeasurements() {
    const browser = typeof document !== 'undefined'
    const observers = []
    if (browser) {
        for (const type of ['resize', 'intersection']) {
            const name = type === 'resize' ? 'ResizeObserver' : 'IntersectionObserver'
            if (typeof globalThis[name] === 'function') {
                for (const count of [100, 1000])
                    observers.push(await observerMeasurements(count, type))
            }
        }
    }
    return {
        environment: {
            runtime: browser ? navigator.userAgent : globalThis.process.version,
            samples,
            production: true,
        },
        events: ['direct', 'ref', 'getter', 'null'].map((mode) => eventMeasurements(1000, mode)),
        observers,
        browserHelpers: browser
            ? ['clickOutside', 'keydown'].map((type) => wrapperMeasurements(1000, type))
            : [],
        lifecycle: await lifecycleMeasurements(),
    }
}
