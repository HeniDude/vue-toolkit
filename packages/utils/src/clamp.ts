/** Restricts a value to inclusive bounds. NaN values propagate; invalid bounds throw. */
export function clamp(value: number, min: number, max: number): number {
    if (Number.isNaN(min) || Number.isNaN(max) || min > max) {
        throw new RangeError('Clamp bounds must be ordered numbers')
    }
    return Math.min(max, Math.max(min, value))
}
