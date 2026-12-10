import {
    getCurrentInstance,
    onMounted,
    readonly,
    shallowRef,
    toValue,
    watch,
    type MaybeRefOrGetter,
    type Ref,
} from 'vue'

/** False on the server and during hydration; starts observing after component mount. */
export function useMediaQuery(query: MaybeRefOrGetter<string>): Readonly<Ref<boolean>> {
    const matches = shallowRef(false)

    function start() {
        watch(
            () => toValue(query),
            (value, _, onCleanup) => {
                if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

                const media = window.matchMedia(value)
                const update = () => {
                    matches.value = media.matches
                }
                update()
                media.addEventListener('change', update)
                onCleanup(() => media.removeEventListener('change', update))
            },
            { immediate: true },
        )
    }

    if (getCurrentInstance()) onMounted(start)
    else start()

    return readonly(matches)
}
