/** Keeps the first item for each key, using Set equality and preserving input order. */
export function uniqueBy<T>(
    items: readonly T[],
    key: keyof T | ((item: T, index: number) => unknown),
): T[] {
    const seen = new Set<unknown>()
    const result: T[] = []
    items.forEach((item, index) => {
        const value = typeof key === 'function' ? key(item, index) : item[key]
        if (seen.has(value)) return
        seen.add(value)
        result.push(item)
    })
    return result
}
