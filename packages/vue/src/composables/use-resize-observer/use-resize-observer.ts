import {
    getCurrentInstance,
    getCurrentScope,
    onMounted,
    onScopeDispose,
    readonly,
    shallowRef,
    toValue,
    watch,
    type MaybeRefOrGetter,
    type WatchStopHandle,
} from 'vue'

/** Tracks contentRect dimensions; unavailable until the first observer notification. */
export function useResizeObserver(
    target: MaybeRefOrGetter<Element | null | undefined>,
    callback?: ResizeObserverCallback,
    options: ResizeObserverOptions = {},
) {
    const width = shallowRef<number>()
    const height = shallowRef<number>()
    let stopWatch: WatchStopHandle | undefined
    let stopped = false
    const observeOptions = { ...options }

    function start() {
        if (stopped) return
        stopWatch = watch(
            () => toValue(target),
            (element, _, onCleanup) => {
                width.value = undefined
                height.value = undefined
                if (!element || typeof ResizeObserver === 'undefined') return

                let active = true
                const observer = new ResizeObserver((entries, instance) => {
                    if (!active) return
                    const entry = entries.find((entry) => entry.target === element)
                    if (entry) {
                        width.value = entry.contentRect.width
                        height.value = entry.contentRect.height
                    }
                    callback?.(entries, instance)
                })
                onCleanup(() => {
                    active = false
                    observer.disconnect()
                })
                observer.observe(element, observeOptions)
            },
            { immediate: true, flush: 'post' },
        )
    }

    function stop() {
        stopped = true
        stopWatch?.()
    }

    if (getCurrentInstance()) onMounted(start)
    else start()
    if (getCurrentScope()) onScopeDispose(stop)

    return { width: readonly(width), height: readonly(height), stop }
}
