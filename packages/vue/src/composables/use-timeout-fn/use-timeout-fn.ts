import {
    getCurrentScope,
    onScopeDispose,
    readonly,
    shallowRef,
    toValue,
    type MaybeRefOrGetter,
} from 'vue'

/** An initially idle timeout. start() replaces the pending call and reads the current delay. */
export function useTimeoutFn<Args extends unknown[]>(
    callback: (...args: Args) => void,
    delay: MaybeRefOrGetter<number> = 1000,
) {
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

    if (getCurrentScope())
        onScopeDispose(() => {
            disposed = true
            stop()
        })

    return { start, stop, isPending: readonly(isPending) }
}
