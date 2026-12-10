import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import type { Ref } from 'vue'
import { readonly, shallowRef } from 'vue'

/** An initially idle timeout. start() replaces the pending call and reads the current delay. */
export function useTimeoutFn<Args extends unknown[]>(
    callback: (...args: Args) => void,
    delay: MaybeRefOrGetter<number> = 1000,
): {
    start: (...args: Args) => void
    stop: () => void
    isPending: Readonly<Ref<boolean>>
} {
    const isPending = shallowRef(false)
    let timer: ReturnType<typeof setTimeout> | undefined
    let disposed = false

    function stop() {
        if (timer !== undefined) clearTimeout(timer)
        timer = undefined
        isPending.value = false
    }

    function start(...args: Args) {
        if (disposed || typeof window === 'undefined') return
        const milliseconds = toValue(delay)
        if (!Number.isFinite(milliseconds) || milliseconds < 0) {
            throw new RangeError('Timeout delay must be a non-negative finite number')
        }
        stop()
        isPending.value = true
        timer = setTimeout(() => {
            timer = undefined
            isPending.value = false
            callback(...args)
        }, milliseconds)
    }

    onDispose(() => {
        disposed = true
        stop()
    })

    return { start, stop, isPending: readonly(isPending) }
}
