import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { deepClone } from '../src'

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('deepClone', () => {
    it('clones nested data independently while preserving undefined and non-JSON primitives', () => {
        const source = {
            nested: [{ count: 1 }],
            missing: undefined,
            bigint: 5n,
            nan: NaN,
            infinity: Infinity,
        }
        const result = deepClone(source)
        expect(result).toEqual(source)
        expect(result).not.toBe(source)
        expect(result.nested).not.toBe(source.nested)
        result.nested[0]!.count = 9
        expect(source.nested[0]!.count).toBe(1)
        expect(Object.hasOwn(result, 'missing')).toBe(true)
        expectTypeOf(result).toEqualTypeOf<typeof source>()
    })

    it('preserves cycles and repeated references inside the clone', () => {
        const shared = { count: 1 }
        const source: { first: typeof shared; second: typeof shared; self?: unknown } = {
            first: shared,
            second: shared,
        }
        source.self = source
        const result = deepClone(source)
        expect(result.self).toBe(result)
        expect(result.first).toBe(result.second)
        expect(result.first).not.toBe(shared)
    })

    it('clones Date, RegExp, Map and Set, including object keys', () => {
        const key = { id: 1 }
        const source = {
            date: new Date('2026-01-01'),
            regexp: /example/gi,
            map: new Map([[key, { count: 1 }]]),
            set: new Set([key]),
        }
        source.regexp.lastIndex = 3
        const result = deepClone(source)
        expect(result.date.getTime()).toBe(source.date.getTime())
        expect(result.date).not.toBe(source.date)
        expect(result.regexp.source).toBe('example')
        expect(result.regexp.flags).toBe('gi')
        expect(result.regexp.lastIndex).toBe(0)
        const clonedKey = [...result.map.keys()][0]!
        expect(clonedKey).not.toBe(key)
        expect(result.set.has(clonedKey)).toBe(true)
        result.map.get(clonedKey)!.count = 9
        expect(source.map.get(key)!.count).toBe(1)
    })

    it('copies typed arrays without detaching the original buffer', () => {
        const source = new Uint8Array([1, 2, 3])
        const result = deepClone(source)
        expect([...result]).toEqual([1, 2, 3])
        expect(result.buffer).not.toBe(source.buffer)
        result[0] = 9
        expect(source[0]).toBe(1)
        expect(source.byteLength).toBe(3)
    })

    it.each([null, undefined, 'text', 1, true, 1n, NaN, -0])('preserves primitive %s', (value) => {
        expect(deepClone(value)).toBe(value)
    })

    it('does not preserve user-defined class prototypes or non-enumerable and symbol properties', () => {
        class Example {
            count = 1
            method() {
                return this.count
            }
        }
        const source = new Example()
        Object.defineProperty(source, 'hidden', { value: 'secret' })
        const symbol = Symbol('key')
        Object.assign(source, { [symbol]: 'symbol' })
        const result = deepClone(source)
        expect(result).toEqual({ count: 1 })
        expect(result).not.toBeInstanceOf(Example)
        expect(Object.hasOwn(result, 'method')).toBe(false)
        expect(Object.hasOwn(result, 'hidden')).toBe(false)
        expect(Object.hasOwn(result, symbol)).toBe(false)
    })

    it.each([
        () => ({ callback: () => 1 }),
        () => Symbol('value'),
        () => new WeakMap(),
        () => new Proxy({ id: 1 }, {}),
    ])('throws DataCloneError for unsupported data', (factory) => {
        expect(() => deepClone(factory())).toThrow(
            expect.objectContaining({ name: 'DataCloneError' }),
        )
    })

    it('reports absent platform support without a lossy fallback', () => {
        vi.stubGlobal('structuredClone', undefined)
        expect(() => deepClone({ id: 1 })).toThrow(
            'deepClone requires native structuredClone support',
        )
    })
})
