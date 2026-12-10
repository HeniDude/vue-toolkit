import { toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import { useEventListener } from '../use-event-listener'

export interface UseKeydownOptions {
    target?: MaybeRefOrGetter<Window | Document | HTMLElement | null | undefined>
    ctrl?: boolean
    alt?: boolean
    shift?: boolean
    meta?: boolean
    repeat?: boolean
    ignoreEditable?: boolean
    preventDefault?: boolean
}

/** Matches event.key and exact modifiers; ignores IME composition. */
export function useKeydown(
    keys: MaybeRefOrGetter<string | readonly string[]>,
    handler: (event: KeyboardEvent) => void,
    options: UseKeydownOptions = {},
): () => void {
    return useEventListener(
        () =>
            options.target === undefined
                ? typeof window === 'undefined'
                    ? undefined
                    : window
                : toValue(options.target),
        'keydown',
        (rawEvent) => {
            const event = rawEvent as KeyboardEvent
            if (event.isComposing || (event.repeat && options.repeat === false)) return
            if (
                event.ctrlKey !== (options.ctrl ?? false) ||
                event.altKey !== (options.alt ?? false) ||
                event.shiftKey !== (options.shift ?? false) ||
                event.metaKey !== (options.meta ?? false)
            )
                return

            if (
                options.ignoreEditable &&
                event.composedPath().some((node) => {
                    // Structural checks also work for elements from another window.
                    if (!('tagName' in node)) return false
                    const element = node as HTMLElement
                    return (
                        ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) ||
                        element.isContentEditable
                    )
                })
            )
                return

            const resolvedKeys = toValue(keys)
            const values = typeof resolvedKeys === 'string' ? [resolvedKeys] : resolvedKeys
            const normalize = (key: string) => (key.length === 1 ? key.toLowerCase() : key)
            if (!values.some((key) => normalize(key) === normalize(event.key))) return

            if (options.preventDefault) event.preventDefault()
            handler(event)
        },
    )
}
