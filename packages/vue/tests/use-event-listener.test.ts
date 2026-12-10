import { effectScope } from './helpers/scope'
import { describe, expect, it, vi } from 'vitest'
import { nextTick, readonly, shallowRef } from 'vue'
import { useEventListener } from '../src'

describe('useEventListener', () => {
    it('follows a nullable reactive target and cleans up old subscriptions', async () => {
        const scope = effectScope()
        const target = shallowRef<EventTarget | null>(null)
        const listener = vi.fn()
        const first = new EventTarget()
        const second = new EventTarget()
        scope.run(() => useEventListener(() => target.value, 'change', listener))
        target.value = first
        await nextTick()
        first.dispatchEvent(new Event('change'))
        target.value = second
        await nextTick()
        first.dispatchEvent(new Event('change'))
        second.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledTimes(2)
        scope.stop()
        second.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledTimes(2)
    })

    it('returns a permanent, idempotent stop function', async () => {
        const first = new EventTarget()
        const target = shallowRef(first)
        const listener = vi.fn()
        const stop = useEventListener(target, 'change', listener)
        first.dispatchEvent(new Event('change'))
        stop()
        stop()
        target.value = new EventTarget()
        await nextTick()
        first.dispatchEvent(new Event('change'))
        target.value.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledTimes(1)
    })

    it('supports listener objects and preserves options for removal', () => {
        const target = new EventTarget()
        const remove = vi.spyOn(target, 'removeEventListener')
        const listener = { handleEvent: vi.fn() }
        const options = { capture: true, once: true }
        const stop = useEventListener(target, 'change', listener, options)
        options.capture = false
        target.dispatchEvent(new Event('change'))
        target.dispatchEvent(new Event('change'))
        expect(listener.handleEvent).toHaveBeenCalledTimes(1)
        stop()
        expect(remove).toHaveBeenCalledWith('change', listener, { capture: true, once: true })
    })

    it('subscribes immediately to a fixed target and removes it only once', () => {
        const target = new EventTarget()
        const remove = vi.spyOn(target, 'removeEventListener')
        const listener = vi.fn()
        const scope = effectScope()
        const stop = scope.run(() => useEventListener(target, 'change', listener))!
        target.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledOnce()
        stop()
        stop()
        scope.stop()
        target.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledOnce()
        expect(remove).toHaveBeenCalledOnce()
    })

    it.each([null, undefined])('supports an absent fixed target: %s', (target) => {
        const scope = effectScope()
        const listener = vi.fn()
        const stop = scope.run(() => useEventListener(target, 'change', listener))!
        expect(() => {
            stop()
            stop()
            scope.stop()
        }).not.toThrow()
        expect(listener).not.toHaveBeenCalled()
    })

    it('follows readonly refs after rendering', async () => {
        const first = new EventTarget()
        const second = new EventTarget()
        const target = shallowRef(first)
        const listener = vi.fn()
        const scope = effectScope()
        scope.run(() => useEventListener(readonly(target), 'change', listener))
        target.value = second
        second.dispatchEvent(new Event('change'))
        expect(listener).not.toHaveBeenCalled()
        await nextTick()
        first.dispatchEvent(new Event('change'))
        second.dispatchEvent(new Event('change'))
        expect(listener).toHaveBeenCalledOnce()
        scope.stop()
    })

    it('cancels a queued target change when manually stopped', async () => {
        const first = new EventTarget()
        const second = new EventTarget()
        const target = shallowRef(first)
        const listener = vi.fn()
        const stop = useEventListener(target, 'change', listener)
        target.value = second
        stop()
        await nextTick()
        first.dispatchEvent(new Event('change'))
        second.dispatchEvent(new Event('change'))
        expect(listener).not.toHaveBeenCalled()
    })

    it('preserves native handler context, ordering and stopImmediatePropagation', () => {
        const target = new EventTarget()
        const calls: string[] = []
        const scope = effectScope()
        let block = false
        scope.run(() =>
            useEventListener(target, 'change', function (this: EventTarget, event: Event) {
                expect(this).toBe(target)
                calls.push('first')
                if (block) event.stopImmediatePropagation()
            }),
        )
        const external = () => {
            calls.push('external')
        }
        target.addEventListener('change', external)
        scope.run(() =>
            useEventListener(target, 'change', () => {
                calls.push('last')
            }),
        )
        target.dispatchEvent(new Event('change'))
        expect(calls).toEqual(['first', 'external', 'last'])
        calls.length = 0
        block = true
        target.dispatchEvent(new Event('change'))
        expect(calls).toEqual(['first'])
        scope.stop()
        target.removeEventListener('change', external)
    })

    it.each(['direct', 'ref', 'getter'] as const)(
        'supports once and AbortSignal with a %s target',
        (mode) => {
            const target = new EventTarget()
            const input =
                mode === 'direct' ? target : mode === 'ref' ? shallowRef(target) : () => target
            const once = vi.fn()
            const aborted = vi.fn()
            const controller = new AbortController()
            const scope = effectScope()
            scope.run(() => {
                useEventListener(input, 'change', once, { once: true })
                useEventListener(input, 'change', aborted, { signal: controller.signal })
            })
            controller.abort()
            target.dispatchEvent(new Event('change'))
            target.dispatchEvent(new Event('change'))
            expect(once).toHaveBeenCalledOnce()
            expect(aborted).not.toHaveBeenCalled()
            scope.stop()
        },
    )
})
