import {
    getCurrentInstance,
    getCurrentScope,
    onMounted,
    onScopeDispose,
    readonly,
    ref,
    shallowRef,
    toValue,
    watch,
    type MaybeRefOrGetter,
    type Ref,
    type WatchStopHandle,
} from 'vue'

export interface StorageSerializer<T> {
    read: (raw: string) => T
    write: (value: T) => string
}

export interface UseStorageOptions<T> {
    serializer?: StorageSerializer<T>
}

type Subscriber = (key: string | null, raw: string | null) => void
const subscribers = new WeakMap<Storage, Set<Subscriber>>()

/** Shared implementation; not part of the public composable exports. */
export function useStorage<T>(
    type: 'localStorage' | 'sessionStorage',
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T>,
) {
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
    let cleanup: (() => void) | undefined

    function assign(next: T) {
        updating = true
        try {
            value.value = next
        } finally {
            updating = false
        }
    }

    function receive(changedKey: string | null, raw: string | null) {
        if (changedKey !== null && changedKey !== activeKey) return
        try {
            const next = raw === null ? freshDefault() : serializer.read(raw)
            assign(next)
            error.value = raw === null ? defaultError : undefined
        } catch (cause) {
            assign(freshDefault())
            report(cause)
        }
    }

    function notify(raw: string | null) {
        if (!storage) return
        for (const listener of subscribers.get(storage) ?? []) {
            if (listener !== receive) listener(activeKey, raw)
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
        stopKey = watch(
            () => toValue(key),
            (next) => {
                activeKey = next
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
                    notify(raw)
                } catch (cause) {
                    report(cause)
                }
            },
            { deep: true, flush: 'sync' },
        )

        const listeners = subscribers.get(area) ?? new Set<Subscriber>()
        listeners.add(receive)
        subscribers.set(area, listeners)
        const onStorage = (event: StorageEvent) => {
            if (event.storageArea === area) receive(event.key, event.newValue)
        }
        window.addEventListener('storage', onStorage)
        const host = window
        cleanup = () => {
            listeners.delete(receive)
            if (!listeners.size) subscribers.delete(area)
            host.removeEventListener('storage', onStorage)
        }
    }

    function remove() {
        assign(freshDefault())
        if (!storage || stopped) return
        try {
            storage.removeItem(activeKey)
            error.value = defaultError
            notify(null)
        } catch (cause) {
            report(cause)
        }
    }

    function stop() {
        stopped = true
        stopValue?.()
        stopKey?.()
        cleanup?.()
    }

    if (getCurrentInstance()) onMounted(start)
    else start()
    if (getCurrentScope()) onScopeDispose(stop)

    return { value, error: readonly(error), isSupported: readonly(isSupported), remove, stop }
}
