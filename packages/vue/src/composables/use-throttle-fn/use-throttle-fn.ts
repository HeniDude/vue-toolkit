import { getCurrentScope, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'

/** Runs immediately, then at most once per interval, retaining the latest trailing call. */
export function useThrottleFn<Args extends unknown[], Result>(
    callback: (...args: Args) => Result,
    delay: MaybeRefOrGetter<number> = 300,
) {
    let timer: ReturnType<typeof setTimeout> | undefined
    let lastCall: number | undefined
    let pending: Args | undefined

    function cancel() {
        if (timer !== undefined) clearTimeout(timer)
        timer = undefined
        lastCall = undefined
        pending = undefined
    }

    function invoke() {
        const args = pending
        pending = undefined
        timer = undefined
        lastCall = Date.now()
        if (args) callback(...args)
    }

    function throttled(...args: Args): void {
        pending = args
        const remaining = lastCall === undefined
            ? 0
            : Math.max(0, toValue(delay)) - (Date.now() - lastCall)

        if (remaining <= 0) {
            if (timer !== undefined) clearTimeout(timer)
            invoke()
        }
        else if (timer === undefined) {
            timer = setTimeout(invoke, remaining)
        }
    }

    if (getCurrentScope()) onScopeDispose(cancel)

    return Object.assign(throttled, { cancel })
}
