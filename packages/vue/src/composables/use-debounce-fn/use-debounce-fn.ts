import { getCurrentScope, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'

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
        if (args) return callback(...args)
    }

    function debounced(...args: Args): void {
        cancel()
        pending = args
        timer = setTimeout(flush, Math.max(0, toValue(delay)))
    }

    if (getCurrentScope()) onScopeDispose(cancel)

    return Object.assign(debounced, { cancel, flush })
}
