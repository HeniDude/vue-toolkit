type Subscriber = (key: string, raw: string | null) => void

interface Receiver {
    receive: Subscriber
    active: boolean
}

export interface StorageSubscription {
    notify: (raw: string | null) => void
    stop: () => void
}

interface StorageHub {
    listeners: Map<string, Set<Receiver>>
    dispose: () => void
}

const hosts = new WeakMap<Window, Map<Storage, StorageHub>>()

function dispatch(
    hub: StorageHub,
    key: string,
    raw: string | null,
    source?: Receiver,
    snapshot?: readonly Receiver[],
) {
    const listeners = hub.listeners.get(key)
    if (!listeners) return
    // Snapshot recipients so reentrant subscriptions do not join the current update.
    for (const receiver of snapshot ?? [...listeners]) {
        if (receiver !== source && receiver.active) receiver.receive(key, raw)
    }
}

/** Shares native listeners per window/storage area and routes notifications by key. */
export function subscribeToStorage(
    host: Window,
    area: Storage,
    key: string,
    listener: Subscriber,
): StorageSubscription {
    let areas = hosts.get(host)
    if (!areas) {
        areas = new Map()
        hosts.set(host, areas)
    }
    let hub = areas.get(area)
    if (!hub) {
        const listeners = new Map<string, Set<Receiver>>()
        const current: StorageHub = {
            listeners,
            dispose() {
                host.removeEventListener('storage', onStorage)
                areas.delete(area)
                if (!areas.size) hosts.delete(host)
            },
        }
        function onStorage(event: StorageEvent) {
            if (event.storageArea !== area) return
            if (event.key !== null) dispatch(current, event.key, event.newValue)
            else {
                const snapshot = [...listeners].map(
                    ([changedKey, group]) => [changedKey, [...group]] as const,
                )
                for (const [changedKey, group] of snapshot)
                    dispatch(current, changedKey, null, undefined, group)
            }
        }
        hub = current
        areas.set(area, hub)
        host.addEventListener('storage', onStorage)
    }
    const current = hub
    const listeners = current.listeners.get(key) ?? new Set<Receiver>()
    const receiver: Receiver = { receive: listener, active: true }
    listeners.add(receiver)
    current.listeners.set(key, listeners)
    return {
        notify(raw) {
            if (receiver.active) dispatch(current, key, raw, receiver)
        },
        stop() {
            if (!receiver.active) return
            receiver.active = false
            listeners.delete(receiver)
            if (!listeners.size) current.listeners.delete(key)
            if (!current.listeners.size) current.dispose()
        },
    }
}
