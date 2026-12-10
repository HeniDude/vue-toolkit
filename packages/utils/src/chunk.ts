/** Splits into new arrays, preserving input order and sparse positions. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
    if (!Number.isSafeInteger(size) || size <= 0) {
        throw new RangeError('Chunk size must be a positive safe integer')
    }
    const result: T[][] = []
    for (let index = 0; index < items.length; index += size) {
        result.push(items.slice(index, index + size))
    }
    return result
}
