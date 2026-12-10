import { getCurrentScope, isRef, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'

type Target<T> = MaybeRefOrGetter<T | null | undefined>

export function useEventListener<K extends keyof WindowEventMap>(
    target: Target<Window>,
    event: K,
    listener: (event: WindowEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
): () => void
export function useEventListener<K extends keyof DocumentEventMap>(
    target: Target<Document>,
    event: K,
    listener: (event: DocumentEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
): () => void
export function useEventListener<K extends keyof HTMLElementEventMap>(
    target: Target<HTMLElement>,
    event: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
): () => void
export function useEventListener(
    target: Target<EventTarget>,
    event: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
): () => void
/** Follows reactive targets, removes the previous listener, and returns a permanent stop function. */
export function useEventListener(
    target: Target<EventTarget>,
    event: string,
    listener: ((event: never) => void) | EventListenerObject,
    options?: boolean | AddEventListenerOptions,
): () => void {
    // Capture options so later mutation cannot change the capture flag used for removal.
    const resolvedOptions = typeof options === 'object' ? { ...options } : options
    const handler = listener as EventListenerOrEventListenerObject
    if (!isRef(target) && typeof target !== 'function') {
        if (!target) return () => {}
        target.addEventListener(event, handler, resolvedOptions)
        let stopped = false
        const stop = () => {
            if (stopped) return
            stopped = true
            target.removeEventListener(event, handler, resolvedOptions)
        }
        if (getCurrentScope()) onScopeDispose(stop)
        return stop
    }

    const stop = watch(
        () => toValue(target),
        (element, _, onCleanup) => {
            if (!element) return
            element.addEventListener(event, handler, resolvedOptions)
            onCleanup(() => element.removeEventListener(event, handler, resolvedOptions))
        },
        { immediate: true, flush: 'post' },
    )

    if (getCurrentScope()) onScopeDispose(stop)
    return stop
}
