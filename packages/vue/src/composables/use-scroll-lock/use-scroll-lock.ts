import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import type { Ref } from 'vue'
import {
    getCurrentInstance,
    onMounted,
    readonly,
    shallowRef,
    watch,
    type WatchStopHandle,
} from 'vue'

const locks = new WeakMap<HTMLElement, { count: number; restore: () => void }>()

function acquire(element: HTMLElement): () => void {
    let lock = locks.get(element)
    if (!lock) {
        const { style } = element
        const previous = ['overflow', 'overflow-x', 'overflow-y'].map((property) => ({
            property,
            value: style.getPropertyValue(property),
            priority: style.getPropertyPriority(property),
        }))
        lock = {
            count: 0,
            restore() {
                style.removeProperty('overflow')
                style.removeProperty('overflow-x')
                style.removeProperty('overflow-y')
                for (const { property, value, priority } of previous) {
                    if (value) style.setProperty(property, value, priority)
                }
            },
        }
        locks.set(element, lock)
        style.setProperty('overflow', 'hidden', 'important')
    }
    lock.count++
    const current = lock
    return () => {
        if (--current.count === 0) {
            current.restore()
            locks.delete(element)
        }
    }
}

/** Locks overflow until the last owner releases it; DOM changes occur after rendering. */
export function useScrollLock(
    target: MaybeRefOrGetter<HTMLElement | null | undefined> = () =>
        typeof document === 'undefined' ? undefined : document.body,
    initialValue = false,
): {
    isLocked: Readonly<Ref<boolean>>
    lock: () => void
    unlock: () => void
    stop: () => void
} {
    const isLocked = shallowRef(initialValue)
    let stopWatch: WatchStopHandle | undefined
    let stopped = false

    function start() {
        if (stopped) return
        const sources: [() => HTMLElement | null | undefined, Ref<boolean>] = [
            () => toValue(target),
            isLocked,
        ]
        stopWatch = watch(
            sources,
            ([element, locked], _, onCleanup) => {
                if (element && locked) onCleanup(acquire(element))
            },
            { immediate: true, flush: 'post' },
        )
    }

    function lock() {
        if (!stopped) isLocked.value = true
    }

    function unlock() {
        isLocked.value = false
    }

    function stop() {
        stopped = true
        stopWatch?.()
        isLocked.value = false
    }

    if (getCurrentInstance()) onMounted(start)
    else start()
    onDispose(stop)

    return { isLocked: readonly(isLocked), lock, unlock, stop }
}
