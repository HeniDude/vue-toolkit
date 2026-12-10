import { timerDelay } from '../../internal/timer-delay'
import { onDispose, type MaybeRefOrGetter } from '../../internal/vue-compat'
/** Schedules the latest arguments after a quiet period. Calls return void; flush returns the result. */
export function useDebounceFn<Args extends unknown[], Result>(
    callback: (...args: Args) => Result,
    delay: MaybeRefOrGetter<number> = 300,
) {
    let timer: ReturnType<typeof setTimeout> | undefined
    let pending: Args | undefined

    function cancel() {
        if (timer !== undefined) clearTimeout(timer)
        timer = undefined
        pending = undefined
    }

    function flush(): Result | undefined {
        const args = pending
        cancel()
        if (typeof window !== 'undefined' && args) return callback(...args)
    }

    function debounced(...args: Args): void {
        if (typeof window === 'undefined') return
        const milliseconds = timerDelay(delay)
        cancel()
        pending = args
        timer = setTimeout(flush, milliseconds)
    }

    onDispose(cancel)

    return Object.assign(debounced, { cancel, flush })
}
