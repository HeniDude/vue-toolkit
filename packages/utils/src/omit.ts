/** Shallowly copies own enumerable properties except the specified keys. */
export function omit<T extends object, K extends keyof T>(
    source: T,
    keys: readonly K[],
): Omit<T, K> {
    const excluded = new Set<PropertyKey>(
        keys.map((key) => (typeof key === 'symbol' ? key : String(key))),
    )
    const result = {} as Omit<T, K>
    for (const key of Reflect.ownKeys(source)) {
        if (excluded.has(key) || !Object.prototype.propertyIsEnumerable.call(source, key)) continue
        Object.defineProperty(result, key, {
            value: source[key as keyof T],
            enumerable: true,
            writable: true,
            configurable: true,
        })
    }
    return result
}
