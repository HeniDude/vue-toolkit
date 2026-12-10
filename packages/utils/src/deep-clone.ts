/** Native structured cloning; unsupported values throw the platform's DataCloneError. */
export function deepClone<T>(value: T): T {
    const runtime = globalThis as typeof globalThis & {
        structuredClone?: <Value>(value: Value) => Value
    }
    if (typeof runtime.structuredClone !== 'function') {
        throw new Error('deepClone requires native structuredClone support')
    }
    return runtime.structuredClone(value)
}
