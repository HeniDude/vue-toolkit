function shift(value: number, places: number): number {
    const [coefficient, exponent = '0'] = value.toString().split('e')
    return Number(`${coefficient}e${Number(exponent) + places}`)
}

/** Decimal rounding with Math.round's tie direction. Precision supports -15 through 15. */
export function roundTo(value: number, precision = 0): number {
    if (!Number.isInteger(precision) || precision < -15 || precision > 15) {
        throw new RangeError('Rounding precision must be an integer between -15 and 15')
    }
    if (!Number.isFinite(value) || (precision >= 0 && Number.isInteger(value))) return value

    const shifted = shift(value, precision)
    if (!Number.isFinite(shifted)) return value
    const rounded = Math.round(shifted)
    return Object.is(rounded, -0) ? -0 : shift(rounded, -precision)
}
