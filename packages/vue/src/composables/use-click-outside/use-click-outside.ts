import { toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import { useEventListener } from '../use-event-listener'

type Target = MaybeRefOrGetter<Element | null | undefined>

export interface UseClickOutsideOptions {
    ignore?: MaybeRefOrGetter<readonly Target[]>
    enabled?: MaybeRefOrGetter<boolean>
}

/** Observes pointerdown in capture phase, including mouse, touch, and pen input. */
export function useClickOutside(
    target: Target,
    handler: (event: PointerEvent) => void,
    options: UseClickOutsideOptions = {},
): () => void {
    return useEventListener(
        () =>
            toValue(target)?.ownerDocument ??
            (typeof document === 'undefined' ? undefined : document),
        'pointerdown',
        (event) => {
            const element = toValue(target)
            if (!element || !toValue(options.enabled ?? true)) return

            const path = event.composedPath()
            if (path.includes(element)) return
            if (
                toValue(options.ignore ?? []).some((item) => {
                    const ignored = toValue(item)
                    return ignored != null && path.includes(ignored)
                })
            )
                return

            handler(event)
        },
        { capture: true },
    )
}
