import { onDispose, toValue, type MaybeRefOrGetter } from './vue-compat'
import {
    getCurrentInstance,
    onMounted,
    readonly,
    ref,
    shallowRef,
    watch,
    type Ref,
    type WatchStopHandle,
} from 'vue'
import { subscribeToStorage, type StorageSubscription } from './storage-subscriptions'

export interface StorageSerializer<T> {
    read: (raw: string) => T
    write: (value: T) => string
}

export interface UseStorageOptions<T> {
    serializer?: StorageSerializer<T>
}

export interface UseStorageReturn<T> {
    value: Ref<T>
    error: Readonly<Ref<Error | undefined>>
    isSupported: Readonly<Ref<boolean>>
    remove: () => void
    stop: () => void
}

/** Shared implementation; not part of the public composable exports. */
export function useStorage<T>(
    type: 'localStorage' | 'sessionStorage',
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T>,
): UseStorageReturn<T> {
    const error = shallowRef<Error>()
    const isSupported = shallowRef(false)
    const serializer: StorageSerializer<T> = options.serializer ?? {
        read: (raw) => JSON.parse(raw) as T,
        write: (value) => {
            const raw = JSON.stringify(value)
            if (raw === undefined) throw new TypeError('Storage values must be serializable')
            return raw
        },
    }
    const report = (cause: unknown) => {
        error.value = cause instanceof Error ? cause : new Error(String(cause))
    }

    // Keep an independent default so nested mutations do not change remove()'s fallback.
    let defaultRaw: string | undefined
    let defaultError: Error | undefined
    try {
        defaultRaw = serializer.write(initialValue)
    } catch (cause) {
        report(cause)
        defaultError = error.value
    }
    function freshDefault(): T {
        if (defaultRaw === undefined) return initialValue
        try {
            return serializer.read(defaultRaw)
        } catch (cause) {
            report(cause)
            defaultError = error.value
            return initialValue
        }
    }

    const value = ref(freshDefault()) as Ref<T>
    let storage: Storage | undefined
    let activeKey = ''
    let updating = false
    let stopped = false
    let stopValue: WatchStopHandle | undefined
    let stopKey: WatchStopHandle | undefined
    let subscription: StorageSubscription | undefined

    function assign(next: T) {
        updating = true
        try {
            value.value = next
        } finally {
            updating = false
        }
    }

    function receive(changedKey: string | null, raw: string | null) {
        if (stopped || (changedKey !== null && changedKey !== activeKey)) return
        try {
            const next = raw === null ? freshDefault() : serializer.read(raw)
            assign(next)
            error.value = raw === null ? defaultError : undefined
        } catch (cause) {
            assign(freshDefault())
            report(cause)
        }
    }

    function start() {
        if (stopped || typeof window === 'undefined') return
        try {
            storage = window[type]
            isSupported.value = storage != null
        } catch (cause) {
            report(cause)
            return
        }
        if (!storage) return
        const area = storage
        const host = window
        stopKey = watch(
            () => toValue(key),
            (next) => {
                activeKey = next
                const previous = subscription
                subscription = subscribeToStorage(host, area, next, receive)
                previous?.stop()
                try {
                    receive(activeKey, area.getItem(activeKey))
                } catch (cause) {
                    assign(freshDefault())
                    report(cause)
                }
            },
            { immediate: true, flush: 'sync' },
        )

        stopValue = watch(
            value,
            (next) => {
                if (updating) return
                try {
                    const raw = serializer.write(next)
                    area.setItem(activeKey, raw)
                    error.value = undefined
                    subscription?.notify(raw)
                } catch (cause) {
                    report(cause)
                }
            },
            { deep: true, flush: 'sync' },
        )
    }

    function remove() {
        assign(freshDefault())
        if (!storage || stopped) return
        try {
            storage.removeItem(activeKey)
            error.value = defaultError
            subscription?.notify(null)
        } catch (cause) {
            report(cause)
        }
    }

    function stop() {
        stopped = true
        stopValue?.()
        stopKey?.()
        subscription?.stop()
    }

    if (getCurrentInstance()) onMounted(start)
    else start()
    onDispose(stop)

    return { value, error: readonly(error), isSupported: readonly(isSupported), remove, stop }
}
