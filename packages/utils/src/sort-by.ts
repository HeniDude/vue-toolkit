type SortKey = string | number
type SortProperty<T> = [T] extends [object]
    ? {
          [K in keyof T]-?: T[K] extends SortKey ? K : never
      }[keyof T]
    : never

export function sortBy<T>(
    items: readonly T[],
    key: (item: T, index: number) => SortKey,
    order?: 'asc' | 'desc',
): T[]
export function sortBy<T>(items: readonly T[], key: SortProperty<T>, order?: 'asc' | 'desc'): T[]

/** Stable copy sorted by a property or a callback evaluated once per item. NaN sorts last. */
export function sortBy<T>(
    items: readonly T[],
    key: SortProperty<T> | ((item: T, index: number) => SortKey),
    order: 'asc' | 'desc' = 'asc',
): T[] {
    if (order !== 'asc' && order !== 'desc') {
        throw new RangeError('Sort order must be asc or desc')
    }
    const decorated: Array<{ item: T; key: SortKey; index: number }> = []
    items.forEach((item, index) => {
        const value = typeof key === 'function' ? key(item, index) : item[key as keyof T]
        if (typeof value !== 'string' && typeof value !== 'number') {
            throw new TypeError('Sort keys must be strings or numbers')
        }
        decorated.push({ item, key: value, index })
    })
    decorated.sort((a, b) => {
        if (Number.isNaN(a.key)) return Number.isNaN(b.key) ? a.index - b.index : 1
        if (Number.isNaN(b.key)) return -1
        const compared =
            typeof a.key === typeof b.key
                ? a.key < b.key
                    ? -1
                    : a.key > b.key
                      ? 1
                      : 0
                : typeof a.key === 'number'
                  ? -1
                  : 1
        return (order === 'asc' ? compared : -compared) || a.index - b.index
    })
    return decorated.map(({ item }) => item)
}
