import { getCurrentInstance, onMounted, readonly, shallowRef, type Ref } from 'vue'
import { useEventListener } from '../use-event-listener'

/** Defaults to visible for SSR and hydration; reads the document after mount. */
export function useDocumentVisibility(): Readonly<Ref<DocumentVisibilityState>> {
    const visibility = shallowRef<DocumentVisibilityState>('visible')

    function start() {
        if (typeof document === 'undefined') return
        const host = document
        const update = () => {
            visibility.value = host.visibilityState
        }
        update()
        useEventListener(host, 'visibilitychange', update)
    }

    if (getCurrentInstance()) onMounted(start)
    else start()

    return readonly(visibility)
}
