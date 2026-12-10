import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import {
    getCurrentInstance,
    onMounted,
    readonly,
    shallowReadonly,
    shallowRef,
    watch,
    type Ref,
    type WatchStopHandle,
} from 'vue'

export interface UseIntersectionObserverOptions {
    root?: MaybeRefOrGetter<Element | Document | null | undefined>
    rootMargin?: MaybeRefOrGetter<string>
    threshold?: MaybeRefOrGetter<number | number[]>
}

export function useIntersectionObserver(
    target: MaybeRefOrGetter<Element | null | undefined>,
    callback?: IntersectionObserverCallback,
    options: UseIntersectionObserverOptions = {},
): {
    isIntersecting: Readonly<Ref<boolean>>
    isSupported: Readonly<Ref<boolean>>
    entry: Readonly<Ref<IntersectionObserverEntry | undefined>>
    stop: () => void
} {
    const isIntersecting = shallowRef(false)
    const isSupported = shallowRef(false)
    const entry = shallowRef<IntersectionObserverEntry>()
    let stopWatch: WatchStopHandle | undefined
    let stopped = false

    function start() {
        if (stopped) return
        const sources: [
            () => Element | null | undefined,
            () => Element | Document | null,
            () => string,
            () => number | number[],
        ] = [
            () => toValue(target),
            () => toValue(options.root) ?? null,
            () => toValue(options.rootMargin ?? '0px'),
            () => {
                const threshold = toValue(options.threshold ?? 0)
                return Array.isArray(threshold) ? [...threshold] : threshold
            },
        ]
        stopWatch = watch(
            sources,
            ([element, root, rootMargin, threshold], _, onCleanup) => {
                isIntersecting.value = false
                entry.value = undefined
                isSupported.value = typeof IntersectionObserver !== 'undefined'
                if (!element || !isSupported.value) return

                let active = true
                const observer = new IntersectionObserver(
                    (entries, instance) => {
                        if (!active) return
                        for (const next of entries) {
                            if (next.target === element) {
                                entry.value = next
                                isIntersecting.value = next.isIntersecting
                            }
                        }
                        callback?.(entries, instance)
                    },
                    { root, rootMargin, threshold },
                )
                onCleanup(() => {
                    active = false
                    observer.disconnect()
                })
                observer.observe(element)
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
    onDispose(stop)

    return {
        isIntersecting: readonly(isIntersecting),
        isSupported: readonly(isSupported),
        entry: shallowReadonly(entry),
        stop,
    }
}
