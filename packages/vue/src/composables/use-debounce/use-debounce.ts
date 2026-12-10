import {
    type MaybeRefOrGetter,
    onScopeDispose,
    type ShallowRef,
    shallowRef,
    toValue,
    watch,
    shallowReadonly,
} from 'vue'

export function useDebounce<T>(
    source: MaybeRefOrGetter<T>,
    delay: MaybeRefOrGetter<number> = 300,
): Readonly<ShallowRef<T>> {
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

    onScopeDispose(() => {
        if (timer) {
            clearTimeout(timer)
        }
    })

    return shallowReadonly(debouncedValue)
}
