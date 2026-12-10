import { effectScope } from './helpers/scope'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isReadonly, ref } from 'vue'
import { useDebounceFn, useThrottleFn, useToggle } from '../src'

beforeEach(() => {
    vi.stubGlobal('window', {})
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
})

describe('useToggle', () => {
    it('exposes readonly, independent state and explicit actions', () => {
        const first = useToggle()
        const second = useToggle(true)
        expect(isReadonly(first.value)).toBe(true)
        expect(first.toggle()).toBe(true)
        first.setFalse()
        expect(first.value.value).toBe(false)
        first.setTrue()
        expect(first.value.value).toBe(true)
        first.toggle()
        expect(second.value.value).toBe(true)
    })
})

describe('useDebounceFn', () => {
    it('waits for a quiet period and preserves the latest arguments', () => {
        vi.useFakeTimers()
        const callback = vi.fn()
        const run = useDebounceFn(callback, 100)
        run('first', 1)
        vi.advanceTimersByTime(75)
        run('last', 2)
        vi.advanceTimersByTime(99)
        expect(callback).not.toHaveBeenCalled()
        vi.advanceTimersByTime(1)
        expect(callback).toHaveBeenCalledExactlyOnceWith('last', 2)
    })

    it('flushes once, returns the result, and cancels pending calls', () => {
        vi.useFakeTimers()
        const callback = vi.fn((value: number) => value * 2)
        const run = useDebounceFn(callback)
        run(3)
        expect(run.flush()).toBe(6)
        expect(run.flush()).toBeUndefined()
        run(4)
        run.cancel()
        vi.runAllTimers()
        expect(callback).toHaveBeenCalledTimes(1)
    })

    it('reads reactive delay on each call and clears timers on scope disposal', () => {
        vi.useFakeTimers()
        const scope = effectScope()
        const delay = ref(100)
        const callback = vi.fn()
        const run = scope.run(() => useDebounceFn(callback, () => delay.value))!
        delay.value = 20
        run()
        vi.advanceTimersByTime(20)
        expect(callback).toHaveBeenCalledTimes(1)
        run()
        scope.stop()
        expect(vi.getTimerCount()).toBe(0)
        vi.runAllTimers()
        expect(callback).toHaveBeenCalledTimes(1)
    })
})

describe('useThrottleFn', () => {
    it('runs immediately and uses the latest trailing arguments at each boundary', () => {
        vi.useFakeTimers()
        const callback = vi.fn()
        const run = useThrottleFn(callback, 100)
        run('first')
        expect(callback).toHaveBeenCalledExactlyOnceWith('first')
        vi.advanceTimersByTime(30)
        run('second')
        vi.advanceTimersByTime(30)
        run('last')
        vi.advanceTimersByTime(39)
        expect(callback).toHaveBeenCalledTimes(1)
        vi.advanceTimersByTime(1)
        expect(callback.mock.calls).toEqual([['first'], ['last']])
        run('next')
        vi.advanceTimersByTime(100)
        expect(callback.mock.calls).toEqual([['first'], ['last'], ['next']])
        vi.advanceTimersByTime(100)
        expect(callback).toHaveBeenCalledTimes(3)
    })

    it('cancels the trailing call and allows a new immediate call', () => {
        vi.useFakeTimers()
        const callback = vi.fn()
        const run = useThrottleFn(callback, 100)
        run(1)
        run(2)
        run.cancel()
        run(3)
        vi.runAllTimers()
        expect(callback.mock.calls).toEqual([[1], [3]])
    })

    it('clears trailing calls on scope disposal', () => {
        vi.useFakeTimers()
        const scope = effectScope()
        const callback = vi.fn()
        const run = scope.run(() => useThrottleFn(callback))!
        run()
        run()
        scope.stop()
        expect(vi.getTimerCount()).toBe(0)
        vi.runAllTimers()
        expect(callback).toHaveBeenCalledTimes(1)
    })

    it('accepts a reactive interval and runs every call for zero delay', () => {
        vi.useFakeTimers()
        const delay = ref(100)
        const callback = vi.fn()
        const run = useThrottleFn(callback, delay)
        run(1)
        delay.value = 0
        run(2)
        run(3)
        expect(callback.mock.calls).toEqual([[1], [2], [3]])
        expect(vi.getTimerCount()).toBe(0)
    })
})

describe.each([
    ['debounce', useDebounceFn],
    ['throttle', useThrottleFn],
] as const)('%s delay validation', (_, create) => {
    it.each([-1, NaN, Infinity, -Infinity])('rejects %s before invoking or scheduling', (delay) => {
        vi.useFakeTimers()
        const callback = vi.fn()
        const run = create(callback, delay)
        expect(() => run()).toThrow(RangeError)
        expect(callback).not.toHaveBeenCalled()
        expect(vi.getTimerCount()).toBe(0)
    })

    it('keeps the previous pending call when a new delay is invalid', () => {
        vi.useFakeTimers()
        const delay = ref(100)
        const callback = vi.fn()
        const run = create(callback, () => delay.value)
        run('first')
        run('kept')
        delay.value = NaN
        expect(() => run('invalid')).toThrow(RangeError)
        vi.advanceTimersByTime(100)
        expect(callback).toHaveBeenLastCalledWith('kept')
        run.cancel()
    })
})
