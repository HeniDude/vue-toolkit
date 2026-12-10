import { unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, isReadonly, ref } from 'vue'
import { useClipboard } from '../src'

const cleanups: Array<() => void> = []
afterEach(() => {
    cleanups
        .splice(0)
        .reverse()
        .forEach((cleanup) => cleanup())
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

function scope() {
    const owner = effectScope()
    cleanups.push(() => owner.stop())
    return owner
}

function mockClipboard() {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    return writeText
}

function deferred() {
    let resolve!: () => void
    let reject!: (error: Error) => void
    const promise = new Promise<void>((success, failure) => {
        resolve = success
        reject = failure
    })
    return { promise, resolve, reject }
}

describe('useClipboard', () => {
    it('copies reactive text and resets copied after the configured duration', async () => {
        vi.useFakeTimers()
        const write = mockClipboard()
        const state = scope().run(() => useClipboard({ copiedDuration: 100 }))!
        const text = ref('first')
        expect(state.isSupported.value).toBe(true)
        expect(isReadonly(state.copied)).toBe(true)
        expect(isReadonly(state.error)).toBe(true)
        text.value = 'second'
        expect(await state.copy(() => text.value)).toBe(true)
        expect(write).toHaveBeenCalledExactlyOnceWith('second')
        expect(state.copied.value).toBe(true)
        vi.advanceTimersByTime(99)
        expect(state.copied.value).toBe(true)
        vi.advanceTimersByTime(1)
        expect(state.copied.value).toBe(false)
    })

    it('reports a permission error without rejecting and can recover', async () => {
        const write = mockClipboard()
        write.mockRejectedValueOnce(new Error('permission denied'))
        const state = scope().run(() => useClipboard())!
        expect(await state.copy('text')).toBe(false)
        expect(state.error.value?.message).toBe('permission denied')
        expect(state.isSupported.value).toBe(true)
        expect(state.copied.value).toBe(false)
        expect(await state.copy('retry')).toBe(true)
        expect(state.error.value).toBeUndefined()
        expect(state.copied.value).toBe(true)
    })

    it('handles missing APIs and throwing getters', async () => {
        vi.stubGlobal('navigator', {})
        const state = scope().run(() => useClipboard())!
        expect(state.isSupported.value).toBe(false)
        expect(await state.copy('text')).toBe(false)
        expect(state.error.value).toBeInstanceOf(Error)
        vi.stubGlobal('navigator', {
            get clipboard() {
                throw new Error('denied')
            },
        })
        const denied = scope().run(() => useClipboard())!
        expect(await denied.copy('text')).toBe(false)
        expect(denied.error.value?.message).toBe('denied')
    })

    it('keeps state from the latest request when earlier requests finish later', async () => {
        vi.useFakeTimers()
        const write = mockClipboard()
        const first = deferred()
        const second = deferred()
        write.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
        const state = scope().run(() => useClipboard())!
        const old = state.copy('old')
        const latest = state.copy('latest')
        second.resolve()
        expect(await latest).toBe(true)
        first.reject(new Error('old failure'))
        expect(await old).toBe(false)
        expect(state.copied.value).toBe(true)
        expect(state.error.value).toBeUndefined()
        expect(vi.getTimerCount()).toBe(1)
    })

    it('does not let an old success override the latest failure', async () => {
        vi.useFakeTimers()
        const write = mockClipboard()
        const first = deferred()
        write.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error('latest failure'))
        const state = scope().run(() => useClipboard())!
        const old = state.copy('old')
        expect(await state.copy('latest')).toBe(false)
        first.resolve()
        expect(await old).toBe(true)
        expect(state.copied.value).toBe(false)
        expect(state.error.value?.message).toBe('latest failure')
        expect(vi.getTimerCount()).toBe(0)
    })

    it('clears the previous timer on a new copy and on disposal', async () => {
        vi.useFakeTimers()
        mockClipboard()
        const owner = scope()
        const state = owner.run(() => useClipboard({ copiedDuration: 100 }))!
        await state.copy('one')
        vi.advanceTimersByTime(50)
        await state.copy('two')
        vi.advanceTimersByTime(50)
        expect(state.copied.value).toBe(true)
        expect(vi.getTimerCount()).toBe(1)
        owner.stop()
        expect(vi.getTimerCount()).toBe(0)
        expect(state.copied.value).toBe(false)
        expect(await state.copy('three')).toBe(false)
    })

    it('ignores pending results after stop and never schedules a timer', async () => {
        vi.useFakeTimers()
        const write = mockClipboard()
        const pending = deferred()
        write.mockReturnValue(pending.promise)
        const state = scope().run(() => useClipboard())!
        const result = state.copy('text')
        state.stop()
        state.stop()
        pending.resolve()
        expect(await result).toBe(true)
        expect(state.copied.value).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('defers support detection until mount and handles unmount during copying', async () => {
        const write = mockClipboard()
        const pending = deferred()
        write.mockReturnValue(pending.promise)
        let state!: ReturnType<typeof useClipboard>
        const app = createApp({
            setup() {
                state = useClipboard()
                expect(state.isSupported.value).toBe(false)
                return () => h('div')
            },
        })
        app.mount(document.createElement('div'))
        expect(state.isSupported.value).toBe(true)
        const result = state.copy('text')
        unmountApp(app)
        pending.resolve()
        await result
        expect(state.copied.value).toBe(false)
    })

    it('rejects invalid timer options', () => {
        for (const copiedDuration of [-1, NaN, Infinity]) {
            expect(() => useClipboard({ copiedDuration })).toThrow(RangeError)
        }
    })
})
