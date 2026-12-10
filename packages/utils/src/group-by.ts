export function groupBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T[]>
export function groupBy<T, K>(items: readonly T[], key: (item: T, index: number) => K): Map<K, T[]>
/** Groups by a property or callback; supports keys of any type without object-key collisions. */
export function groupBy<T>(
    items: readonly T[],
    key: keyof T | ((item: T, index: number) => unknown),
): Map<unknown, T[]> {
    const result = new Map<unknown, T[]>()
    items.forEach((item, index) => {
        const value = typeof key === 'function' ? key(item, index) : item[key]
        const group = result.get(value)
        if (group) group.push(item)
        else result.set(value, [item])
    })
    return result
}
