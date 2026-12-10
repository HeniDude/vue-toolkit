import { timerDelay } from '../../internal/timer-delay'
import { onDispose, type MaybeRefOrGetter } from '../../internal/vue-compat'
import type { Ref } from 'vue'
import { readonly, shallowRef } from 'vue'

/** An initially paused interval. resume() is idempotent; pause/resume reads a new delay. */
export function useIntervalFn(
    callback: () => void,
    interval: MaybeRefOrGetter<number> = 1000,
): {
    pause: () => void
    resume: () => void
    isActive: Readonly<Ref<boolean>>
} {
    const isActive = shallowRef(false)
    let timer: ReturnType<typeof setInterval> | undefined
    let disposed = false

    function pause() {
        if (timer !== undefined) clearInterval(timer)
        timer = undefined
        isActive.value = false
    }

    function resume() {
        if (disposed || isActive.value || typeof window === 'undefined') return
        const milliseconds = timerDelay(interval, true)
        isActive.value = true
        timer = setInterval(callback, milliseconds)
    }

    onDispose(() => {
        disposed = true
        pause()
    })

    return { pause, resume, isActive: readonly(isActive) }
}
