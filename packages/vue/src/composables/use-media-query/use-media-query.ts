import { toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import { getCurrentInstance, onMounted, readonly, shallowRef, watch, type Ref } from 'vue'

/** False on the server and during hydration; starts observing after component mount. */
export function useMediaQuery(query: MaybeRefOrGetter<string>): Readonly<Ref<boolean>> {
    const matches = shallowRef(false)

    function start() {
        watch(
            () => toValue(query),
            (value, _, onCleanup) => {
                // Vue may return undefined after routing a query getter error to errorHandler.
                if (typeof value !== 'string') return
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
