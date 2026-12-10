import { toValue, type MaybeRefOrGetter } from './vue-compat'

/** Validates the delay before changing any existing timer or pending arguments. */
export function timerDelay(source: MaybeRefOrGetter<number>, positive = false): number {
    const value = toValue(source)
    if (!Number.isFinite(value) || (positive ? value <= 0 : value < 0)) {
        throw new RangeError(
            positive
                ? 'Timer interval must be a positive finite number'
                : 'Timer delay must be a non-negative finite number',
        )
    }
    return value
}
