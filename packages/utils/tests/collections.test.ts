import { describe, expect, expectTypeOf, it } from 'vitest'
import { groupBy, uniqueBy } from '../src'

describe('uniqueBy', () => {
    it('keeps the first item per property and preserves order without modifying frozen input', () => {
        const first = { id: 2, label: 'first' }
        const second = { id: 1, label: 'second' }
        const items = Object.freeze([first, second, { id: 2, label: 'duplicate' }])
        const result = uniqueBy(items, 'id')
        expect(result).toEqual([first, second])
        expect(result[0]).toBe(first)
        expect(result).not.toBe(items)
        expect(items).toHaveLength(3)
    })

    it('supports selectors with the original index', () => {
        expect(uniqueBy(['a', 'b', 'c', 'd'], (_, index) => index % 2)).toEqual(['a', 'b'])
        expect(uniqueBy(['A', 'a', 'B'], (value) => value.toLowerCase())).toEqual(['A', 'B'])
    })

    it('uses SameValueZero equality and object identity', () => {
        expect(uniqueBy([NaN, NaN, 0, -0], (value) => value)).toEqual([NaN, 0])
        const first = {}
        const second = {}
        expect(uniqueBy([first, second, first], (value) => value)).toEqual([first, second])
    })

    it('supports symbol property keys', () => {
        const id = Symbol('id')
        const items = [{ [id]: 1 }, { [id]: 1 }, { [id]: 2 }]
        expect(uniqueBy(items, id)).toEqual([items[0], items[2]])
    })

    it('handles empty arrays and skips sparse holes', () => {
        expect(uniqueBy([], (value) => value)).toEqual([])
        const sparse = new Array<string>(3)
        sparse[2] = 'present'
        expect(uniqueBy(sparse, (value) => value)).toEqual(['present'])
    })
})

describe('groupBy', () => {
    it('groups by property with stable group and item order', () => {
        const items = Object.freeze([
            { kind: 'b', id: 1 },
            { kind: 'a', id: 2 },
            { kind: 'b', id: 3 },
        ])
        const groups = groupBy(items, 'kind')
        expect([...groups.keys()]).toEqual(['b', 'a'])
        expect(groups.get('b')).toEqual([items[0], items[2]])
        expect(groups.get('a')).toEqual([items[1]])
        expect(groups.get('b')![0]).toBe(items[0])
        expect(items).toHaveLength(3)
    })

    it('supports callback keys including symbols, objects and original indexes', () => {
        const even = Symbol('even')
        const odd = {}
        const groups = groupBy(['a', 'b', 'c'], (_, index) => (index % 2 ? odd : even))
        expect(groups.get(even)).toEqual(['a', 'c'])
        expect(groups.get(odd)).toEqual(['b'])
    })

    it('keeps number and string keys separate, and safely groups prototype-like names', () => {
        const values = [1, '1', '__proto__', 'constructor', '__proto__']
        const groups = groupBy(values, (value) => value)
        expect(groups.size).toBe(4)
        expect(groups.get(1)).toEqual([1])
        expect(groups.get('1')).toEqual(['1'])
        expect(groups.get('__proto__')).toEqual(['__proto__', '__proto__'])
    })

    it('groups NaN keys and skips sparse holes', () => {
        expect(groupBy([NaN, NaN], (value) => value).get(NaN)).toHaveLength(2)
        const sparse = new Array<string>(2)
        sparse[1] = 'present'
        expect([...groupBy(sparse, (value) => value)]).toEqual([['present', ['present']]])
        expect(groupBy([], (value) => value).size).toBe(0)
    })

    it('infers both property and callback key types', () => {
        const items: readonly { id: number; name: string }[] = [{ id: 1, name: 'one' }]
        expectTypeOf(groupBy(items, 'id')).toEqualTypeOf<
            Map<number, { id: number; name: string }[]>
        >()
        expectTypeOf(groupBy(items, (item) => item.name)).toEqualTypeOf<
            Map<string, { id: number; name: string }[]>
        >()
        expectTypeOf(uniqueBy(items, 'id')).toEqualTypeOf<{ id: number; name: string }[]>()
        // @ts-expect-error unknown property names must be rejected
        groupBy(items, 'missing')
        // @ts-expect-error unknown property names must be rejected
        uniqueBy(items, 'missing')
    })
})
