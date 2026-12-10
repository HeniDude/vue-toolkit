import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { chunk, keyBy, partition, sortBy } from '../src'

describe('chunk', () => {
    it('splits readonly input into independent chunks and retains item references', () => {
        const first = { id: 1 }
        const items = Object.freeze([first, { id: 2 }, { id: 3 }])
        const result = chunk(items, 2)
        expect(result).toEqual([[items[0], items[1]], [items[2]]])
        expect(result[0]![0]).toBe(first)
        result[0]!.pop()
        expect(items).toHaveLength(3)
        expect(chunk(items, 10)).not.toBe(items)
    })

    it('handles empty arrays, single-item chunks and larger-than-input sizes', () => {
        expect(chunk([], 1)).toEqual([])
        expect(chunk([1, 2], 1)).toEqual([[1], [2]])
        expect(chunk([1, 2], 10)).toEqual([[1, 2]])
    })

    it('preserves sparse positions', () => {
        const input = new Array<string>(3)
        input[2] = 'last'
        const result = chunk(input, 2)
        expect(result[0]).toHaveLength(2)
        expect(0 in result[0]!).toBe(false)
        expect(result[1]).toEqual(['last'])
    })

    it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
        'rejects invalid size %s even on empty input',
        (size) => {
            expect(() => chunk([], size)).toThrow(RangeError)
        },
    )
})

describe('partition', () => {
    it('preserves order in both groups without changing frozen input', () => {
        const items = Object.freeze([3, 2, 1, 4])
        expect(partition(items, (value) => value % 2 === 0)).toEqual([
            [2, 4],
            [3, 1],
        ])
        expect(items).toEqual([3, 2, 1, 4])
    })

    it('supports original indexes and skips holes', () => {
        const items = new Array<string>(4)
        items[1] = 'odd'
        items[2] = 'even'
        expect(partition(items, (_, index) => index % 2 === 0)).toEqual([['even'], ['odd']])
    })

    it('handles empty, all-matching and non-matching input', () => {
        expect(partition([], () => true)).toEqual([[], []])
        expect(partition([1], () => true)).toEqual([[1], []])
        expect(partition([1], () => false)).toEqual([[], [1]])
    })

    it('narrows type-guard results and preserves item references', () => {
        const first = { kind: 'first' as const, id: 1 }
        const second = { kind: 'second' as const, label: 'two' }
        const items: readonly (typeof first | typeof second)[] = [first, second]
        const result = partition(items, (item): item is typeof first => item.kind === 'first')
        expectTypeOf(result).toEqualTypeOf<[(typeof first)[], (typeof second)[]]>()
        expect(result[0][0]).toBe(first)
        expect(result[1][0]).toBe(second)
    })
})

describe('keyBy', () => {
    it('keeps the last value but the first insertion order of each key', () => {
        const items = Object.freeze([
            { id: 2, value: 'old' },
            { id: 1, value: 'one' },
            { id: 2, value: 'new' },
        ])
        const result = keyBy(items, 'id')
        expect([...result.keys()]).toEqual([2, 1])
        expect(result.get(2)).toBe(items[2])
        expect(items[0]!.value).toBe('old')
        expectTypeOf(result).toEqualTypeOf<Map<number, { id: number; value: string }>>()
    })

    it('supports callback keys, original indexes, and symbol properties', () => {
        const key = Symbol('id')
        const items = [{ [key]: 'a' }, { [key]: 'b' }]
        expect(keyBy(items, key).get('a')).toBe(items[0])
        expect(keyBy(items, (_, index) => index).get(1)).toBe(items[1])
    })

    it('supports arbitrary keys and Map equality without string conversion', () => {
        const object = {}
        const values = [1, '1', '__proto__', object, NaN, NaN]
        const result = keyBy(values, (value) => value)
        expect(result.size).toBe(5)
        expect(result.get(1)).toBe(1)
        expect(result.get('1')).toBe('1')
        expect(result.get('__proto__')).toBe('__proto__')
        expect(result.get(object)).toBe(object)
        expect(result.get(NaN)).toBeNaN()
    })

    it('handles empty and sparse arrays', () => {
        expect(keyBy([], (value) => value).size).toBe(0)
        const items = new Array<string>(2)
        items[1] = 'present'
        expect([...keyBy(items, (_, index) => index)]).toEqual([[1, 'present']])
    })
})

describe('sortBy', () => {
    it('sorts numerically in both directions without mutating input', () => {
        const items = Object.freeze([{ n: 10 }, { n: 2 }, { n: -1 }])
        expect(sortBy(items, 'n')).toEqual([items[2], items[1], items[0]])
        expect(sortBy(items, 'n', 'desc')).toEqual([items[0], items[1], items[2]])
        expect(items[0]!.n).toBe(10)
        expect(sortBy(items, 'n')[0]).toBe(items[2])
    })

    it('is stable for equal keys in either direction', () => {
        const items = [
            { n: 2, id: 'a' },
            { n: 1, id: 'b' },
            { n: 2, id: 'c' },
        ]
        expect(sortBy(items, 'n').map((item) => item.id)).toEqual(['b', 'a', 'c'])
        expect(sortBy(items, 'n', 'desc').map((item) => item.id)).toEqual(['a', 'c', 'b'])
    })

    it('evaluates the selector once per item with original indexes', () => {
        const selector = vi.fn((_: string, index: number) => -index)
        expect(sortBy(['a', 'b', 'c'], selector)).toEqual(['c', 'b', 'a'])
        expect(selector.mock.calls).toEqual([
            ['a', 0],
            ['b', 1],
            ['c', 2],
        ])
    })

    it('uses deterministic string ordering, supports mixed keys and puts NaN last', () => {
        expect(sortBy(['b', 'A', 'a'], (value) => value)).toEqual(['A', 'a', 'b'])
        const values = [NaN, '2', 10, '1', -Infinity, Infinity, 2]
        expect(sortBy(values, (value) => value)).toEqual([
            -Infinity,
            2,
            10,
            Infinity,
            '1',
            '2',
            NaN,
        ])
        expect(sortBy(values, (value) => value, 'desc')).toEqual([
            '2',
            '1',
            Infinity,
            10,
            2,
            -Infinity,
            NaN,
        ])
    })

    it('supports symbol properties and skips sparse holes', () => {
        const key = Symbol('sort')
        const items = [{ [key]: 2 }, { [key]: 1 }]
        expect(sortBy(items, key)).toEqual([items[1], items[0]])
        const sparse = new Array<number>(3)
        sparse[1] = 2
        sparse[2] = 1
        expect(sortBy(sparse, (value) => value)).toEqual([1, 2])
        expect(sortBy([], () => 0)).toEqual([])
    })

    it('rejects invalid keys and orders both statically and at runtime', () => {
        const items = [{ name: 'one', active: true }]
        // @ts-expect-error boolean properties cannot be used for sorting
        expect(() => sortBy(items, 'active')).toThrow(TypeError)
        // @ts-expect-error sort callbacks must return a string or number
        expect(() => sortBy(items, () => undefined)).toThrow(TypeError)
        // @ts-expect-error only asc and desc orders are accepted
        expect(() => sortBy(items, 'name', 'invalid')).toThrow(RangeError)
        expectTypeOf(sortBy(items, 'name')).toEqualTypeOf<typeof items>()
    })
})
