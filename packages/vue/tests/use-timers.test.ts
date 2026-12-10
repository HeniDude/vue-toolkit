import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isReadonly, ref } from 'vue'
import { useIntervalFn, useTimeoutFn } from '../src'

const cleanups: Array<() => void> = []
beforeEach(() => {
    vi.useFakeTimers()
})
afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => cleanup())
    vi.useRealTimers()
})
function scope() {
    const owner = effectScope()
    cleanups.push(() => owner.stop())
    return owner
}

describe('useTimeoutFn', () => {
    it('starts idle, preserves arguments, and clears pending state before invoking', () => {
        const callback = vi.fn((value: string) => {
            expect(timer.isPending.value).toBe(false)
            return value
        })
        const timer = scope().run(() => useTimeoutFn(callback, 100))!
        expect(isReadonly(timer.isPending)).toBe(true)
        expect(vi.getTimerCount()).toBe(0)
        timer.start('result')
        expect(timer.isPending.value).toBe(true)
        vi.advanceTimersByTime(99)
        expect(callback).not.toHaveBeenCalled()
        vi.advanceTimersByTime(1)
        expect(callback).toHaveBeenCalledExactlyOnceWith('result')
        expect(timer.isPending.value).toBe(false)
    })

    it('restarts using the latest arguments and reads reactive delay only on start', () => {
        const delay = ref(100)
        const callback = vi.fn()
        const timer = scope().run(() => useTimeoutFn(callback, () => delay.value))!
        timer.start('old')
        vi.advanceTimersByTime(50)
        delay.value = 20
        timer.start('latest')
        delay.value = 500
        vi.advanceTimersByTime(20)
        expect(callback).toHaveBeenCalledExactlyOnceWith('latest')
        vi.advanceTimersByTime(500)
        expect(callback).toHaveBeenCalledOnce()
    })

    it('supports cancellation, restart, zero delay, and rescheduling from the callback', () => {
        let calls = 0
        const timer = scope().run(() =>
            useTimeoutFn(() => {
                calls++
                if (calls === 1) timer.start()
            }, 0),
        )!
        timer.start()
        timer.stop()
        timer.stop()
        vi.runAllTimers()
        expect(calls).toBe(0)
        timer.start()
        vi.runAllTimers()
        expect(calls).toBe(2)
        expect(timer.isPending.value).toBe(false)
    })

    it('cleans up on disposal and cannot restart from retained controls', () => {
        const owner = scope()
        const callback = vi.fn()
        const timer = owner.run(() => useTimeoutFn(callback))!
        timer.start()
        owner.stop()
        timer.start()
        vi.runAllTimers()
        expect(callback).not.toHaveBeenCalled()
        expect(timer.isPending.value).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('validates delay without scheduling timers', () => {
        for (const delay of [-1, NaN, Infinity]) {
            const timer = scope().run(() => useTimeoutFn(vi.fn(), delay))!
            expect(() => timer.start()).toThrow(RangeError)
            expect(timer.isPending.value).toBe(false)
        }
        expect(vi.getTimerCount()).toBe(0)
    })
})

describe('useIntervalFn', () => {
    it('starts paused, resumes idempotently and invokes after each full interval', () => {
        const callback = vi.fn()
        const timer = scope().run(() => useIntervalFn(callback, 100))!
        expect(isReadonly(timer.isActive)).toBe(true)
        expect(timer.isActive.value).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
        timer.resume()
        timer.resume()
        expect(vi.getTimerCount()).toBe(1)
        expect(callback).not.toHaveBeenCalled()
        vi.advanceTimersByTime(250)
        expect(callback).toHaveBeenCalledTimes(2)
        timer.pause()
        vi.advanceTimersByTime(500)
        expect(callback).toHaveBeenCalledTimes(2)
        expect(timer.isActive.value).toBe(false)
    })

    it('reads a new reactive interval on resume after pausing', () => {
        const delay = ref(100)
        const callback = vi.fn()
        const timer = scope().run(() => useIntervalFn(callback, delay))!
        timer.resume()
        delay.value = 20
        vi.advanceTimersByTime(100)
        expect(callback).toHaveBeenCalledOnce()
        timer.pause()
        timer.resume()
        vi.advanceTimersByTime(40)
        expect(callback).toHaveBeenCalledTimes(3)
    })

    it('cleans up and cannot resume after scope disposal', () => {
        const owner = scope()
        const callback = vi.fn()
        const timer = owner.run(() => useIntervalFn(callback))!
        timer.resume()
        owner.stop()
        timer.resume()
        vi.advanceTimersByTime(5000)
        expect(callback).not.toHaveBeenCalled()
        expect(timer.isActive.value).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('can pause from inside the callback', () => {
        const callback = vi.fn(() => timer.pause())
        const timer = scope().run(() => useIntervalFn(callback, 10))!
        timer.resume()
        vi.advanceTimersByTime(100)
        expect(callback).toHaveBeenCalledOnce()
        expect(timer.isActive.value).toBe(false)
    })

    it('rejects invalid and zero intervals', () => {
        for (const delay of [0, -1, NaN, Infinity]) {
            const timer = scope().run(() => useIntervalFn(vi.fn(), delay))!
            expect(() => timer.resume()).toThrow(RangeError)
            expect(timer.isActive.value).toBe(false)
        }
        expect(vi.getTimerCount()).toBe(0)
    })
})
