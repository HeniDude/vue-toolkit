import {type MaybeRefOrGetter, onScopeDispose, type Ref, shallowRef, toValue, watch} from "vue";


export function useDebounce<T>(
    source: MaybeRefOrGetter<T>,
    delay = 300,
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
            }, delay)
        }
    )

    onScopeDispose(() => {
        if (timer) {
            clearTimeout(timer)
        }
    })

    return debouncedValue
}