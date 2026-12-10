/** Shallowly copies selected own enumerable properties, including symbol keys. */
export function pick<T extends object, K extends keyof T>(
    source: T,
    keys: readonly K[],
): Pick<T, K> {
    const result = {} as Pick<T, K>
    for (const key of keys) {
        if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue
        Object.defineProperty(result, key, {
            value: source[key],
            enumerable: true,
            writable: true,
            configurable: true,
        })
    }
    return result
}
