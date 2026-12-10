import { unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, isReadonly, nextTick, ref, shallowRef } from 'vue'
import { useClickOutside, useKeydown, useResizeObserver, useScrollLock } from '../src'

const cleanups: Array<() => void> = []

afterEach(() => {
    cleanups
        .splice(0)
        .reverse()
        .forEach((cleanup) => cleanup())
    document.body.replaceChildren()
    document.body.removeAttribute('style')
    vi.unstubAllGlobals()
})

function scope() {
    const value = effectScope()
    cleanups.push(() => value.stop())
    return value
}

function element(tag = 'div') {
    const value = document.createElement(tag)
    document.body.append(value)
    return value
}

function pointer(target: Element) {
    target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
}

function key(target: EventTarget, value = 'Escape', options: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
        key: value,
        bubbles: true,
        cancelable: true,
        composed: true,
        ...options,
    })
    target.dispatchEvent(event)
    return event
}

describe('useClickOutside', () => {
    it('ignores descendants and reactive exceptions, supports enabled and manual stop', () => {
        const panel = element()
        const child = document.createElement('button')
        panel.append(child)
        const ignored = element('button')
        const ignore = ref([ignored])
        const enabled = ref(true)
        const handler = vi.fn()
        const stop = scope().run(() => useClickOutside(panel, handler, { ignore, enabled }))!
        pointer(child)
        pointer(ignored)
        expect(handler).not.toHaveBeenCalled()
        ignore.value = []
        pointer(ignored)
        expect(handler).toHaveBeenCalledOnce()
        enabled.value = false
        pointer(document.body)
        stop()
        stop()
        enabled.value = true
        pointer(document.body)
        expect(handler).toHaveBeenCalledOnce()
    })

    it('follows nullable targets and removes listeners on disposal', async () => {
        const target = shallowRef<HTMLElement | null>(null)
        const first = element()
        const second = element()
        const handler = vi.fn()
        const owner = scope()
        owner.run(() => useClickOutside(target, handler))
        pointer(document.body)
        expect(handler).not.toHaveBeenCalled()
        target.value = first
        await nextTick()
        pointer(first)
        pointer(second)
        target.value = second
        await nextTick()
        pointer(first)
        expect(handler).toHaveBeenCalledTimes(2)
        owner.stop()
        pointer(document.body)
        expect(handler).toHaveBeenCalledTimes(2)
    })

    it('uses the composed path for shadow DOM and capture before stopped bubbling', () => {
        const host = element()
        const shadow = host.attachShadow({ mode: 'open' })
        const inner = document.createElement('button')
        shadow.append(inner)
        const handler = vi.fn()
        scope().run(() => useClickOutside(inner, handler))
        pointer(inner)
        expect(handler).not.toHaveBeenCalled()
        const outside = element()
        outside.addEventListener('pointerdown', (event) => event.stopPropagation())
        pointer(outside)
        expect(handler).toHaveBeenCalledOnce()
    })
})

describe('useKeydown', () => {
    it('matches reactive keys and exact modifiers, and prevents only matching events', () => {
        const keys = ref<string | string[]>('k')
        const handler = vi.fn()
        scope().run(() => useKeydown(keys, handler, { ctrl: true, preventDefault: true }))
        expect(key(window, 'k').defaultPrevented).toBe(false)
        expect(key(window, 'k', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false)
        expect(key(window, 'K', { ctrlKey: true }).defaultPrevented).toBe(true)
        keys.value = ['s', 'Enter']
        key(window, 'k', { ctrlKey: true })
        key(window, 'Enter', { ctrlKey: true })
        expect(handler).toHaveBeenCalledTimes(2)
    })

    it('can ignore editable controls, repeated keys, and IME composition', () => {
        const handler = vi.fn()
        scope().run(() => useKeydown('Escape', handler, { ignoreEditable: true, repeat: false }))
        key(element('input'))
        key(element('textarea'))
        key(element('select'))
        const editor = element()
        editor.contentEditable = 'true'
        const nested = document.createElement('span')
        editor.append(nested)
        key(nested)
        key(window, 'Escape', { repeat: true })
        key(window, 'Escape', { isComposing: true })
        expect(handler).not.toHaveBeenCalled()
        key(window)
        expect(handler).toHaveBeenCalledOnce()
    })

    it('follows a reactive target, accepts input by default, and stops on scope disposal', async () => {
        const first = element('input')
        const second = element('input')
        const target = shallowRef<HTMLElement | null>(first)
        const handler = vi.fn()
        const owner = scope()
        owner.run(() => useKeydown('Escape', handler, { target }))
        key(first)
        target.value = second
        await nextTick()
        key(first)
        key(second)
        expect(handler).toHaveBeenCalledTimes(2)
        owner.stop()
        key(second)
        expect(handler).toHaveBeenCalledTimes(2)
    })

    it('returns a permanent stop function', () => {
        const handler = vi.fn()
        const stop = useKeydown('Escape', handler)
        key(window)
        stop()
        stop()
        key(window)
        expect(handler).toHaveBeenCalledOnce()
    })
})

describe('useScrollLock', () => {
    it('keeps the body locked until all owners release it and restores priorities', async () => {
        document.body.style.setProperty('overflow', 'scroll', 'important')
        document.body.style.color = 'red'
        const first = scope().run(() => useScrollLock(undefined, true))!
        const secondOwner = scope()
        const second = secondOwner.run(() => useScrollLock(undefined, true))!
        expect(isReadonly(first.isLocked)).toBe(true)
        expect(document.body.style.overflow).toBe('hidden')
        first.unlock()
        await nextTick()
        expect(document.body.style.overflow).toBe('hidden')
        expect(second.isLocked.value).toBe(true)
        secondOwner.stop()
        expect(document.body.style.overflow).toBe('scroll')
        expect(document.body.style.getPropertyPriority('overflow')).toBe('important')
        expect(document.body.style.color).toBe('red')
    })

    it('follows nullable targets and preserves individual overflow axes', async () => {
        const first = element()
        first.style.setProperty('overflow-x', 'auto', 'important')
        first.style.overflowY = 'scroll'
        const target = shallowRef<HTMLElement | null>(null)
        const control = scope().run(() => useScrollLock(target, true))!
        target.value = first
        await nextTick()
        expect(first.style.overflow).toBe('hidden')
        const second = element()
        target.value = second
        await nextTick()
        expect(first.style.overflowX).toBe('auto')
        expect(first.style.getPropertyPriority('overflow-x')).toBe('important')
        expect(first.style.overflowY).toBe('scroll')
        expect(second.style.overflow).toBe('hidden')
        control.stop()
        control.lock()
        await nextTick()
        expect(second.style.overflow).toBe('')
        expect(control.isLocked.value).toBe(false)
    })

    it('supports repeated lock/unlock cycles and restores absent styles', async () => {
        const control = scope().run(() => useScrollLock())!
        expect(document.body.style.overflow).toBe('')
        for (let index = 0; index < 2; index++) {
            control.lock()
            await nextTick()
            expect(document.body.style.overflow).toBe('hidden')
            control.unlock()
            await nextTick()
            expect(document.body.style.overflow).toBe('')
        }
    })
})

function mockResize() {
    const observers: MockObserver[] = []
    class MockObserver {
        observe = vi.fn()
        disconnect = vi.fn()
        unobserve = vi.fn()
        constructor(readonly callback: ResizeObserverCallback) {
            observers.push(this)
        }
        emit(target: Element, width: number, height: number) {
            const entry = { target, contentRect: { width, height } } as ResizeObserverEntry
            this.callback([entry], this)
        }
    }
    vi.stubGlobal('ResizeObserver', MockObserver)
    return observers
}

describe('useResizeObserver', () => {
    it('updates readonly dimensions, forwards entries, and observes with box options', () => {
        const observers = mockResize()
        const target = element()
        const callback = vi.fn()
        const result = scope().run(() =>
            useResizeObserver(target, callback, { box: 'border-box' }),
        )!
        expect(result.width.value).toBeUndefined()
        expect(isReadonly(result.width)).toBe(true)
        expect(isReadonly(result.height)).toBe(true)
        expect(observers[0]!.observe).toHaveBeenCalledWith(target, { box: 'border-box' })
        observers[0]!.emit(target, 120, 45)
        expect([result.width.value, result.height.value]).toEqual([120, 45])
        expect(callback).toHaveBeenCalledWith([expect.objectContaining({ target })], observers[0])
    })

    it('disconnects old targets, resets dimensions, and rejects late callbacks', async () => {
        const observers = mockResize()
        const first = element()
        const second = element()
        const target = shallowRef<Element | null>(first)
        const callback = vi.fn()
        const owner = scope()
        const result = owner.run(() => useResizeObserver(target, callback))!
        observers[0]!.emit(first, 10, 20)
        target.value = second
        await nextTick()
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
        expect(result.width.value).toBeUndefined()
        observers[0]!.emit(first, 99, 99)
        expect(result.width.value).toBeUndefined()
        observers[1]!.emit(second, 30, 40)
        owner.stop()
        observers[1]!.emit(second, 100, 100)
        expect(observers[1]!.disconnect).toHaveBeenCalledOnce()
        expect([result.width.value, result.height.value]).toEqual([30, 40])
        expect(callback).toHaveBeenCalledTimes(2)
    })

    it('handles null targets, removal, manual stop, and missing browser support', async () => {
        const observers = mockResize()
        const target = shallowRef<Element | null>(null)
        const result = scope().run(() => useResizeObserver(target))!
        expect(observers).toHaveLength(0)
        target.value = element()
        await nextTick()
        expect(observers).toHaveLength(1)
        target.value = null
        await nextTick()
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
        result.stop()
        result.stop()
        target.value = element()
        await nextTick()
        expect(observers).toHaveLength(1)
        vi.stubGlobal('ResizeObserver', undefined)
        const unsupported = scope().run(() => useResizeObserver(element()))!
        expect(unsupported.width.value).toBeUndefined()
    })
})

describe('component lifecycle', () => {
    it('defers DOM effects until mount and releases all resources on unmount', async () => {
        const observers = mockResize()
        const outside = vi.fn()
        const keydown = vi.fn()
        const target = shallowRef<HTMLElement | null>(null)
        const app = createApp({
            setup() {
                useClickOutside(target, outside)
                useKeydown('Escape', keydown)
                useScrollLock(undefined, true)
                useResizeObserver(target)
                expect(document.body.style.overflow).toBe('')
                expect(observers).toHaveLength(0)
                return () => h('div', { ref: target })
            },
        })
        cleanups.push(() => unmountApp(app))
        app.mount(element())
        await nextTick()
        expect(document.body.style.overflow).toBe('hidden')
        expect(observers).toHaveLength(1)
        pointer(document.body)
        key(window)
        expect(outside).toHaveBeenCalledOnce()
        expect(keydown).toHaveBeenCalledOnce()
        unmountApp(app)
        pointer(document.body)
        key(window)
        expect(outside).toHaveBeenCalledOnce()
        expect(keydown).toHaveBeenCalledOnce()
        expect(document.body.style.overflow).toBe('')
        expect(observers[0]!.disconnect).toHaveBeenCalledOnce()
    })

    it('does not start stopped scroll locks or observers after mount', () => {
        const observers = mockResize()
        const app = createApp({
            setup() {
                useScrollLock(undefined, true).stop()
                useResizeObserver(document.body).stop()
                return () => h('div')
            },
        })
        cleanups.push(() => unmountApp(app))
        app.mount(element())
        expect(document.body.style.overflow).toBe('')
        expect(observers).toHaveLength(0)
    })
})
