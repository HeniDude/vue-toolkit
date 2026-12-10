import { unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, isReadonly, nextTick, ref, shallowRef } from 'vue'
import { useIntersectionObserver } from '../src'

const cleanups: Array<() => void> = []
afterEach(() => {
    cleanups
        .splice(0)
        .reverse()
        .forEach((cleanup) => cleanup())
    vi.unstubAllGlobals()
})

function scope() {
    const owner = effectScope()
    cleanups.push(() => owner.stop())
    return owner
}

function mockIntersection() {
    const observers: MockObserver[] = []
    class MockObserver {
        root = null
        rootMargin = '0px'
        thresholds = [0]
        observe = vi.fn()
        disconnect = vi.fn()
        unobserve = vi.fn()
        takeRecords = vi.fn<() => IntersectionObserverEntry[]>().mockReturnValue([])
        constructor(
            readonly callback: IntersectionObserverCallback,
            readonly options: IntersectionObserverInit,
        ) {
            observers.push(this)
        }
        emit(target: Element, ...states: boolean[]) {
            const entries = states.map(
                (isIntersecting) =>
                    ({
                        target,
                        isIntersecting,
                        intersectionRatio: isIntersecting ? 1 : 0,
                    }) as IntersectionObserverEntry,
            )
            this.callback(entries, this)
        }
    }
    vi.stubGlobal('IntersectionObserver', MockObserver)
    return observers
}

describe('useIntersectionObserver', () => {
    it('observes with native options and exposes the latest entry in a batch', () => {
        const observers = mockIntersection()
        const target = document.createElement('div')
        const root = document.createElement('main')
        const callback = vi.fn()
        const state = scope().run(() =>
            useIntersectionObserver(target, callback, {
                root,
                rootMargin: '20px',
                threshold: [0, 0.5, 1],
            }),
        )!
        expect(state.isSupported.value).toBe(true)
        expect(state.isIntersecting.value).toBe(false)
        expect(state.entry.value).toBeUndefined()
        expect(isReadonly(state.isIntersecting)).toBe(true)
        expect(isReadonly(state.entry)).toBe(true)
        expect(observers[0]!.options).toEqual({ root, rootMargin: '20px', threshold: [0, 0.5, 1] })
        expect(observers[0]!.observe).toHaveBeenCalledWith(target)
        observers[0]!.emit(target, false, true)
        expect(state.isIntersecting.value).toBe(true)
        expect(state.entry.value?.intersectionRatio).toBe(1)
        expect(callback).toHaveBeenCalledWith(
            [
                expect.objectContaining({ isIntersecting: false }),
                expect.objectContaining({ isIntersecting: true }),
            ],
            observers[0],
        )
        observers[0]!.emit(document.createElement('div'), false)
        expect(state.isIntersecting.value).toBe(true)
    })

    it('follows targets and reactive options, resets state and rejects late notifications', async () => {
        const observers = mockIntersection()
        const first = document.createElement('div')
        const target = shallowRef<Element | null>(first)
        const root = shallowRef<Element | null>(null)
        const margin = ref('0px')
        const threshold = ref([0])
        const callback = vi.fn()
        const state = scope().run(() =>
            useIntersectionObserver(target, callback, {
                root,
                rootMargin: () => margin.value,
                threshold,
            }),
        )!
        observers[0]!.emit(first, true)
        const second = document.createElement('div')
        target.value = second
        root.value = document.createElement('main')
        margin.value = '10px'
        threshold.value.push(0.5)
        await nextTick()
        expect(observers).toHaveLength(2)
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
        expect(state.isIntersecting.value).toBe(false)
        expect(state.entry.value).toBeUndefined()
        expect(observers[1]!.options).toEqual({
            root: root.value,
            rootMargin: '10px',
            threshold: [0, 0.5],
        })
        observers[0]!.emit(first, true)
        expect(state.isIntersecting.value).toBe(false)
        expect(callback).toHaveBeenCalledOnce()
        observers[1]!.emit(second, true)
        expect(state.isIntersecting.value).toBe(true)
    })

    it('disconnects on target removal and makes stop permanent', async () => {
        const observers = mockIntersection()
        const target = shallowRef<Element | null>(document.createElement('div'))
        const state = scope().run(() => useIntersectionObserver(target))!
        observers[0]!.emit(target.value!, true)
        target.value = null
        await nextTick()
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
        expect(state.isIntersecting.value).toBe(false)
        expect(state.entry.value).toBeUndefined()
        state.stop()
        state.stop()
        target.value = document.createElement('div')
        await nextTick()
        expect(observers).toHaveLength(1)
    })

    it('disconnects on scope disposal and keeps the last reported state', () => {
        const observers = mockIntersection()
        const target = document.createElement('div')
        const owner = scope()
        const callback = vi.fn()
        const state = owner.run(() => useIntersectionObserver(target, callback))!
        observers[0]!.emit(target, true)
        owner.stop()
        observers[0]!.emit(target, false)
        expect(state.isIntersecting.value).toBe(true)
        expect(callback).toHaveBeenCalledOnce()
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
    })

    it('handles null targets and missing API support', () => {
        const observers = mockIntersection()
        const empty = scope().run(() => useIntersectionObserver(null))!
        expect(empty.isSupported.value).toBe(true)
        expect(observers).toHaveLength(0)
        vi.stubGlobal('IntersectionObserver', undefined)
        const unsupported = scope().run(() =>
            useIntersectionObserver(document.createElement('div')),
        )!
        expect(unsupported.isSupported.value).toBe(false)
        expect(unsupported.isIntersecting.value).toBe(false)
    })

    it('starts after mount and disconnects on unmount', async () => {
        const observers = mockIntersection()
        const target = shallowRef<Element | null>(null)
        const app = createApp({
            setup() {
                useIntersectionObserver(target)
                expect(observers).toHaveLength(0)
                return () => h('div', { ref: target })
            },
        })
        app.mount(document.createElement('div'))
        await nextTick()
        expect(observers).toHaveLength(1)
        unmountApp(app)
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
    })

    it('does not start if stopped before mount', () => {
        const observers = mockIntersection()
        const app = createApp({
            setup() {
                useIntersectionObserver(document.createElement('div')).stop()
                return () => h('div')
            },
        })
        app.mount(document.createElement('div'))
        expect(observers).toHaveLength(0)
        unmountApp(app)
    })
})
