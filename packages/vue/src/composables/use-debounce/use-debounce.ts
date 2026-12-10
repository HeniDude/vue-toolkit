import { timerDelay } from '../../internal/timer-delay'
import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import { type Ref, shallowRef, watch, shallowReadonly } from 'vue'

export function useDebounce<T>(
    source: MaybeRefOrGetter<T>,
    delay: MaybeRefOrGetter<number> = 300,
): Readonly<Ref<T>> {
    const debouncedValue = shallowRef<T>(toValue(source))

    if (typeof window === 'undefined') return shallowReadonly(debouncedValue) as Readonly<Ref<T>>

    let timer: ReturnType<typeof setTimeout> | undefined

    watch(
        () => toValue(source),
        (value) => {
            const milliseconds = timerDelay(delay)
            if (timer !== undefined) {
                clearTimeout(timer)
            }

            timer = setTimeout(() => {
                debouncedValue.value = value
                timer = undefined
            }, milliseconds)
        },
    )

    onDispose(() => {
        if (timer !== undefined) {
            clearTimeout(timer)
        }
    })

    return shallowReadonly(debouncedValue) as Readonly<Ref<T>>
}
