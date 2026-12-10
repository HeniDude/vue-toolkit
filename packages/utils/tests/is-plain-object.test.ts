import { runInNewContext } from 'node:vm'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { isPlainObject } from '../src'

describe('isPlainObject', () => {
    it('accepts object literals and null-prototype dictionaries', () => {
        expect(isPlainObject({})).toBe(true)
        expect(isPlainObject(Object.create(null))).toBe(true)
        expect(isPlainObject({ constructor: 'data', [Symbol.toStringTag]: 'Custom' })).toBe(true)
    })

    it('accepts ordinary objects created in a different realm', () => {
        const object: unknown = runInNewContext('({ id: 1 })')
        expect(isPlainObject(object)).toBe(true)
    })

    it.each([
        null,
        undefined,
        0,
        'text',
        false,
        1n,
        Symbol('key'),
        [],
        new Date(),
        new Map(),
        new Set(),
        /test/,
        () => 1,
    ])('rejects non-plain value %s', (value) => {
        expect(isPlainObject(value)).toBe(false)
    })

    it('rejects class instances and objects with custom prototypes', () => {
        class Example {
            id = 1
        }
        expect(isPlainObject(new Example())).toBe(false)
        expect(isPlainObject(Object.create({ id: 1 }))).toBe(false)
        expect(isPlainObject(Object.create(Object.create(null)))).toBe(false)
        expect(isPlainObject(Object.create({ constructor: Object }))).toBe(false)
    })

    it('narrows unknown values to a property dictionary', () => {
        const value: unknown = { id: 1 }
        if (isPlainObject(value)) {
            expectTypeOf(value).toEqualTypeOf<Record<PropertyKey, unknown>>()
            expect(value.id).toBe(1)
        } else {
            throw new Error('Expected a plain object')
        }
    })
})
