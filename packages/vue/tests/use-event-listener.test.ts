import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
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
})
