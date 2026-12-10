import { unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, createSSRApp, h, isReadonly, nextTick, ref, watch } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useLocalStorage, useSessionStorage } from '../src'

const cleanups: Array<() => void> = []
beforeEach(() => {
    // Wrap native test storage: happy-dom binds methods through a Proxy, which prevents reliable spy restoration.
    for (const type of ['localStorage', 'sessionStorage'] as const) {
        const area = window[type]
        const wrapper: Storage = {
            get length() {
                return area.length
            },
            key: (index) => area.key(index),
            getItem: (key) => area.getItem(key),
            setItem: (key, value) => area.setItem(key, value),
            removeItem: (key) => area.removeItem(key),
            clear: () => area.clear(),
        }
        vi.spyOn(window, type, 'get').mockReturnValue(wrapper)
    }
})
afterEach(() => {
    cleanups
        .splice(0)
        .reverse()
        .forEach((cleanup) => cleanup())
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    document.body.replaceChildren()
})

function scope() {
    const owner = effectScope()
    cleanups.push(() => owner.stop())
    return owner
}

function storageEvent(area: Storage, key: string | null, newValue: string | null) {
    window.dispatchEvent(new StorageEvent('storage', { storageArea: area, key, newValue }))
}

describe.each([
    { type: 'localStorage' as const, use: useLocalStorage },
    { type: 'sessionStorage' as const, use: useSessionStorage },
])('$type', ({ type, use }) => {
    it('loads stored JSON and saves nested mutations without writing on initialization', () => {
        const area = window[type]
        area.setItem('settings', '{"theme":"dark"}')
        const write = vi.spyOn(window[type], 'setItem')
        const state = scope().run(() => use('settings', { theme: 'light' }))!
        expect(state.value.value.theme).toBe('dark')
        expect(state.isSupported.value).toBe(true)
        expect(isReadonly(state.error)).toBe(true)
        expect(isReadonly(state.isSupported)).toBe(true)
        expect(write).not.toHaveBeenCalled()
        state.value.value.theme = 'system'
        expect(area.getItem('settings')).toBe('{"theme":"system"}')
    })

    it('keeps defaults independent and removes a value without recreating the key', () => {
        const defaults = { nested: { count: 0 } }
        const state = scope().run(() => use('counter', defaults))!
        expect(window[type].getItem('counter')).toBeNull()
        state.value.value.nested.count = 5
        expect(defaults.nested.count).toBe(0)
        state.remove()
        expect(state.value.value.nested.count).toBe(0)
        expect(window[type].getItem('counter')).toBeNull()
    })

    it('synchronizes instances in the same window without feedback writes', () => {
        const first = scope().run(() => use('count', 0))!
        const second = scope().run(() => use('count', 10))!
        const write = vi.spyOn(window[type], 'setItem')
        first.value.value = 3
        expect(second.value.value).toBe(3)
        expect(write).toHaveBeenCalledTimes(1)
        second.value.value = 4
        expect(first.value.value).toBe(4)
        expect(write).toHaveBeenCalledTimes(2)
        first.remove()
        expect(first.value.value).toBe(0)
        expect(second.value.value).toBe(10)
        expect(window[type].getItem('count')).toBeNull()
    })

    it('handles external updates, deletions and clear while filtering storage areas and keys', () => {
        const state = scope().run(() => use('count', 0))!
        const other = type === 'localStorage' ? sessionStorage : localStorage
        const write = vi.spyOn(window[type], 'setItem')
        storageEvent(other, 'count', '99')
        storageEvent(window[type], 'unrelated', '99')
        expect(state.value.value).toBe(0)
        storageEvent(window[type], 'count', '5')
        expect(state.value.value).toBe(5)
        storageEvent(window[type], 'count', null)
        expect(state.value.value).toBe(0)
        storageEvent(window[type], 'count', '6')
        storageEvent(window[type], null, null)
        expect(state.value.value).toBe(0)
        expect(write).not.toHaveBeenCalled()
    })

    it('follows reactive keys and does not overwrite the old or new stored value when switching', () => {
        const area = window[type]
        area.setItem('first', '1')
        area.setItem('second', '2')
        const key = ref('first')
        const state = scope().run(() => use(() => key.value, 0))!
        const write = vi.spyOn(window[type], 'setItem')
        key.value = 'second'
        expect(state.value.value).toBe(2)
        expect(write).not.toHaveBeenCalled()
        state.value.value = 3
        expect(area.getItem('first')).toBe('1')
        expect(area.getItem('second')).toBe('3')
        storageEvent(area, 'first', '100')
        expect(state.value.value).toBe(3)
        key.value = 'missing'
        expect(state.value.value).toBe(0)
        expect(area.getItem('missing')).toBeNull()
    })

    it('reports corrupt JSON, keeps it untouched, and recovers after a valid write', () => {
        const area = window[type]
        area.setItem('count', 'broken')
        const state = scope().run(() => use('count', 0))!
        expect(state.value.value).toBe(0)
        expect(state.error.value).toBeInstanceOf(Error)
        expect(area.getItem('count')).toBe('broken')
        state.value.value = 7
        expect(area.getItem('count')).toBe('7')
        expect(state.error.value).toBeUndefined()
    })

    it('supports a custom serializer', () => {
        const state = scope().run(() =>
            use('date', new Date('2026-01-01'), {
                serializer: { read: (raw) => new Date(raw), write: (date) => date.toISOString() },
            }),
        )!
        state.value.value = new Date('2026-12-10')
        expect(window[type].getItem('date')).toBe('2026-12-10T00:00:00.000Z')
        state.remove()
        expect(state.value.value.toISOString()).toBe('2026-01-01T00:00:00.000Z')
    })

    it('removes all synchronization and persistence when stopped or disposed', () => {
        const owner = scope()
        const state = owner.run(() => use('count', 0))!
        const peer = scope().run(() => use('count', 0))!
        owner.stop()
        state.stop()
        peer.value.value = 2
        storageEvent(window[type], 'count', '3')
        expect(state.value.value).toBe(0)
        state.value.value = 4
        expect(window[type].getItem('count')).toBe('2')
    })

    it('shares one native listener across keys and removes it after the last subscriber', () => {
        const add = vi.spyOn(window, 'addEventListener')
        const remove = vi.spyOn(window, 'removeEventListener')
        const owner = scope()
        const states = owner.run(() =>
            Array.from({ length: 100 }, (_, index) => use(`key-${index}`, 0)),
        )!
        expect(add.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(1)
        states[0]!.stop()
        expect(remove.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(0)
        owner.stop()
        expect(remove.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(1)
        const fresh = scope().run(() => use('fresh', 0))!
        expect(add.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(2)
        storageEvent(window[type], 'fresh', '7')
        expect(fresh.value.value).toBe(7)
    })

    it('routes updates to the matching key and preserves deep synchronous persistence', () => {
        const unrelatedRead = vi.fn((raw: string) => JSON.parse(raw) as number)
        const first = scope().run(() => use('selected', { first: 0, second: 0 }))!
        const peer = scope().run(() => use('selected', { first: 0, second: 0 }))!
        const unrelated = scope().run(() =>
            use('other', 0, {
                serializer: { read: unrelatedRead, write: JSON.stringify },
            }),
        )!
        unrelatedRead.mockClear()
        const write = vi.spyOn(window[type], 'setItem')
        first.value.value.first = 1
        first.value.value.second = 2
        expect(peer.value.value).toEqual({ first: 1, second: 2 })
        expect(write).toHaveBeenCalledTimes(2)
        storageEvent(window[type], 'selected', '{"first":3,"second":4}')
        expect(first.value.value).toEqual({ first: 3, second: 4 })
        expect(peer.value.value).toEqual({ first: 3, second: 4 })
        expect(unrelated.value.value).toBe(0)
        expect(unrelatedRead).not.toHaveBeenCalled()
    })

    it('moves a subscription between keys without replacing the shared native handler', () => {
        const add = vi.spyOn(window, 'addEventListener')
        const remove = vi.spyOn(window, 'removeEventListener')
        const key = ref('first')
        const state = scope().run(() => use(key, 0))!
        const oldPeer = scope().run(() => use('first', 0))!
        const newPeer = scope().run(() => use('second', 0))!
        key.value = 'second'
        oldPeer.value.value = 1
        expect(state.value.value).toBe(0)
        newPeer.value.value = 2
        expect(state.value.value).toBe(2)
        state.value.value = 3
        expect(newPeer.value.value).toBe(3)
        expect(oldPeer.value.value).toBe(1)
        expect(add.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(1)
        expect(remove.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(0)
    })

    it('skips a subscriber stopped by another subscriber during notification', () => {
        const source = scope().run(() => use('shared', 0))!
        const first = scope().run(() => use('shared', 0))!
        const stopped = scope().run(() => use('shared', 0))!
        scope().run(() => watch(first.value, () => stopped.stop(), { flush: 'sync' }))
        source.value.value = 1
        expect(first.value.value).toBe(1)
        expect(stopped.value.value).toBe(0)
    })

    it('clears every key without writing defaults back to storage', () => {
        const first = scope().run(() => use('first', 1))!
        const second = scope().run(() => use('second', 2))!
        first.value.value = 10
        second.value.value = 20
        window[type].clear()
        const write = vi.spyOn(window[type], 'setItem')
        storageEvent(window[type], null, null)
        expect(first.value.value).toBe(1)
        expect(second.value.value).toBe(2)
        expect(write).not.toHaveBeenCalled()
    })

    it('does not deliver the same clear event again after a subscriber moves keys', () => {
        const key = ref('first')
        const movingRead = vi.fn((raw: string) => JSON.parse(raw) as number)
        const moving = scope().run(() =>
            use(key, 0, {
                serializer: { read: movingRead, write: JSON.stringify },
            }),
        )!
        const second = scope().run(() => use('second', 0))!
        moving.value.value = 1
        second.value.value = 2
        scope().run(() =>
            watch(
                moving.value,
                () => {
                    key.value = 'second'
                },
                { flush: 'sync' },
            ),
        )
        movingRead.mockClear()
        window[type].clear()
        storageEvent(window[type], null, null)
        expect(key.value).toBe('second')
        expect(moving.value.value).toBe(0)
        expect(second.value.value).toBe(0)
        // One reset for the old key and one read for the newly selected key.
        expect(movingRead).toHaveBeenCalledTimes(2)
    })
})

describe('storage failures and lifecycle', () => {
    it('uses separate handlers for local and session storage and cleans up each area independently', () => {
        const add = vi.spyOn(window, 'addEventListener')
        const remove = vi.spyOn(window, 'removeEventListener')
        const local = scope().run(() => useLocalStorage('shared', 0))!
        const session = scope().run(() => useSessionStorage('shared', 0))!
        expect(add.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(2)
        local.stop()
        expect(remove.mock.calls.filter(([event]) => event === 'storage')).toHaveLength(1)
        storageEvent(sessionStorage, 'shared', '3')
        expect(session.value.value).toBe(3)
        expect(local.value.value).toBe(0)
    })
    it('isolates localStorage from sessionStorage for the same key', () => {
        const local = scope().run(() => useLocalStorage('key', 0))!
        const session = scope().run(() => useSessionStorage('key', 0))!
        local.value.value = 10
        expect(session.value.value).toBe(0)
        expect(sessionStorage.getItem('key')).toBeNull()
    })

    it('handles denied storage access and keeps the ref usable', () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
            throw new Error('denied')
        })
        const state = scope().run(() => useLocalStorage('key', 0))!
        expect(state.isSupported.value).toBe(false)
        expect(state.error.value?.message).toBe('denied')
        state.value.value = 1
        expect(state.value.value).toBe(1)
    })

    it('handles read, write, and removal failures without throwing', () => {
        const get = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
            throw new Error('read')
        })
        const state = scope().run(() => useLocalStorage('key', 0))!
        expect(state.error.value?.message).toBe('read')
        get.mockRestore()
        vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
            throw new Error('quota')
        })
        expect(() => {
            state.value.value = 1
        }).not.toThrow()
        expect(state.error.value?.message).toBe('quota')
        vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
            throw new Error('remove')
        })
        expect(() => state.remove()).not.toThrow()
        expect(state.error.value?.message).toBe('remove')
    })

    it('reports unserializable values and does not replace valid stored data', () => {
        const state = scope().run(() => useLocalStorage<unknown>('key', 0))!
        state.value.value = 1n
        expect(state.error.value).toBeInstanceOf(Error)
        expect(localStorage.getItem('key')).toBeNull()
        const invalidDefault = scope().run(() => useLocalStorage('undefined', undefined))!
        expect(invalidDefault.error.value).toBeInstanceOf(Error)
    })

    it('reads only after mount and stops saving and listening after unmount', async () => {
        localStorage.setItem('key', '5')
        let state!: ReturnType<typeof useLocalStorage<number>>
        const app = createApp({
            setup() {
                state = useLocalStorage('key', 0)
                expect(state.value.value).toBe(0)
                expect(state.isSupported.value).toBe(false)
                return () => h('span', String(state.value.value))
            },
        })
        cleanups.push(() => unmountApp(app))
        const host = document.createElement('div')
        document.body.append(host)
        app.mount(host)
        await nextTick()
        expect(host.textContent).toBe('5')
        unmountApp(app)
        state.value.value = 8
        expect(localStorage.getItem('key')).toBe('5')
        storageEvent(localStorage, 'key', '9')
        expect(state.value.value).toBe(8)
    })

    it('does not initialize if stopped before mount', () => {
        const get = vi.spyOn(localStorage, 'getItem')
        const app = createApp({
            setup() {
                useLocalStorage('key', 0).stop()
                return () => h('div')
            },
        })
        cleanups.push(() => unmountApp(app))
        app.mount(document.createElement('div'))
        expect(get).not.toHaveBeenCalled()
    })

    it('hydrates with the default before reading the client value without a mismatch', async () => {
        localStorage.setItem('hydration', '5')
        const initialValues: number[] = []
        const component = {
            setup() {
                const state = useLocalStorage('hydration', 0)
                initialValues.push(state.value.value)
                return () => h('span', String(state.value.value))
            },
        }
        const html = await renderToString(createSSRApp(component))
        expect(html).toBe('<span>0</span>')
        const host = document.createElement('div')
        host.innerHTML = html
        document.body.append(host)
        const warn = vi.spyOn(console, 'warn')
        const app = createSSRApp(component)
        cleanups.push(() => unmountApp(app))
        app.mount(host)
        await nextTick()
        expect(initialValues).toEqual([0, 0])
        expect(host.textContent).toBe('5')
        expect(warn).not.toHaveBeenCalled()
    })
})
