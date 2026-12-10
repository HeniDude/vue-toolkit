import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import type { Ref } from 'vue'
import { getCurrentInstance, onMounted, readonly, shallowRef } from 'vue'

export interface UseClipboardOptions {
    copiedDuration?: number
}

export function useClipboard(options: UseClipboardOptions = {}): {
    copy: (text: MaybeRefOrGetter<string>) => Promise<boolean>
    copied: Readonly<Ref<boolean>>
    isSupported: Readonly<Ref<boolean>>
    error: Readonly<Ref<Error | undefined>>
    stop: () => void
} {
    const duration = options.copiedDuration ?? 1500
    if (!Number.isFinite(duration) || duration < 0) {
        throw new RangeError('copiedDuration must be a non-negative finite number')
    }
    const copied = shallowRef(false)
    const isSupported = shallowRef(false)
    const error = shallowRef<Error>()
    let timer: ReturnType<typeof setTimeout> | undefined
    let request = 0
    let stopped = false

    function clipboard() {
        return typeof navigator === 'undefined' ? undefined : navigator.clipboard
    }

    function checkSupport() {
        if (stopped) return
        try {
            isSupported.value = typeof clipboard()?.writeText === 'function'
        } catch {
            isSupported.value = false
        }
    }

    function clearTimer() {
        if (timer !== undefined) clearTimeout(timer)
        timer = undefined
    }

    /** Resolves to false on failure; only the latest request updates the exposed state. */
    async function copy(text: MaybeRefOrGetter<string>): Promise<boolean> {
        if (stopped) return false
        const current = ++request
        clearTimer()
        copied.value = false
        error.value = undefined
        checkSupport()
        try {
            const api = clipboard()
            if (!isSupported.value || !api) throw new Error('Clipboard API is not available')
            await api.writeText(toValue(text))
            if (!stopped && current === request) {
                copied.value = true
                timer = setTimeout(() => {
                    copied.value = false
                    timer = undefined
                }, duration)
            }
            return true
        } catch (cause) {
            if (!stopped && current === request) {
                error.value = cause instanceof Error ? cause : new Error(String(cause))
            }
            return false
        }
    }

    function stop() {
        stopped = true
        request++
        clearTimer()
        copied.value = false
    }

    if (getCurrentInstance()) onMounted(checkSupport)
    else checkSupport()
    onDispose(stop)

    return {
        copy,
        copied: readonly(copied),
        isSupported: readonly(isSupported),
        error: readonly(error),
        stop,
    }
}
