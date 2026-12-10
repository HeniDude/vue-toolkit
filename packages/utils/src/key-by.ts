export function keyBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T>
export function keyBy<T, K>(items: readonly T[], key: (item: T, index: number) => K): Map<K, T>
/** The last item for a key wins; keys retain their first insertion order. */
export function keyBy<T>(
    items: readonly T[],
    key: keyof T | ((item: T, index: number) => unknown),
): Map<unknown, T> {
    const result = new Map<unknown, T>()
    items.forEach((item, index) => {
        result.set(typeof key === 'function' ? key(item, index) : item[key], item)
    })
    return result
}
