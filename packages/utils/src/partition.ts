export function partition<T, S extends T>(
    items: readonly T[],
    predicate: (item: T, index: number) => item is S,
): [S[], Exclude<T, S>[]]
export function partition<T>(
    items: readonly T[],
    predicate: (item: T, index: number) => boolean,
): [T[], T[]]
/** Returns matching and non-matching items, preserving order in each array. */
export function partition<T>(
    items: readonly T[],
    predicate: (item: T, index: number) => boolean,
): [T[], T[]] {
    const matched: T[] = []
    const unmatched: T[] = []
    items.forEach((item, index) => {
        if (predicate(item, index)) matched.push(item)
        else unmatched.push(item)
    })
    return [matched, unmatched]
}
