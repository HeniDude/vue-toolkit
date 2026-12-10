import { toValue, type MaybeRefOrGetter } from '../../internal/vue-compat'
import type { Ref } from 'vue'
import { useMediaQuery } from '../use-media-query'

/** Named pixel thresholds. greaterOrEqual is inclusive; smaller and between's upper bound are exclusive. */
export function useBreakpoints<K extends string>(
    breakpoints: MaybeRefOrGetter<Record<K, number>>,
): {
    greaterOrEqual: (key: K) => Readonly<Ref<boolean>>
    smaller: (key: K) => Readonly<Ref<boolean>>
    between: (min: K, max: K) => Readonly<Ref<boolean>>
} {
    function threshold(key: K) {
        const value = toValue(breakpoints)[key]
        if (!Number.isFinite(value) || value < 0) {
            throw new RangeError(`Breakpoint "${key}" must be a non-negative finite number`)
        }
        return value
    }

    function greaterOrEqual(key: K) {
        return useMediaQuery(() => `(min-width: ${threshold(key)}px)`)
    }

    function smaller(key: K) {
        return useMediaQuery(() => `(width < ${threshold(key)}px)`)
    }

    function between(min: K, max: K) {
        function query() {
            const lower = threshold(min)
            const upper = threshold(max)
            if (lower >= upper) {
                throw new RangeError(
                    'The lower breakpoint must be smaller than the upper breakpoint',
                )
            }
            return `(${lower}px <= width < ${upper}px)`
        }
        // Validate at subscription creation, including SSR, and again on reactive updates.
        query()
        return useMediaQuery(query)
    }

    return { greaterOrEqual, smaller, between }
}
