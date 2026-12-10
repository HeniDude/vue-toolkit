/** Accepts ordinary objects (including other realms) and null-prototype dictionaries. */
export function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
    if (value === null || typeof value !== 'object') return false
    const prototype: object | null = Object.getPrototypeOf(value)
    if (prototype === null) return true
    if (Object.getPrototypeOf(prototype) !== null) return false
    const constructor: unknown = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value
    return (
        typeof constructor === 'function' &&
        Function.prototype.toString.call(constructor) === Function.prototype.toString.call(Object)
    )
}
