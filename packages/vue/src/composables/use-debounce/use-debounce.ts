import { onDispose, toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import { type Ref, shallowRef, watch, shallowReadonly } from 'vue'

export function useDebounce<T>(
    source: MaybeRefOrGetter<T>,
    delay: MaybeRefOrGetter<number> = 300,
): Readonly<Ref<T>> {
    const debouncedValue = shallowRef<T>(toValue(source))

    let timer: ReturnType<typeof setTimeout> | undefined

    watch(
        () => toValue(source),
        (value) => {
            if (timer) {
                clearTimeout(timer)
            }

            timer = setTimeout(() => {
                debouncedValue.value = value
                timer = undefined
            }, toValue(delay))
        },
    )

    onDispose(() => {
        if (timer) {
            clearTimeout(timer)
        }
    })

    return shallowReadonly(debouncedValue) as Readonly<Ref<T>>
}
