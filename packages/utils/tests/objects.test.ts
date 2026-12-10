import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { omit, pick } from '../src'

describe('pick and omit', () => {
    it('return shallow copies without mutating frozen input', () => {
        const source = Object.freeze({ id: 1, nested: { active: true }, label: 'one' })
        expect(pick(source, ['id', 'nested'])).toEqual({ id: 1, nested: source.nested })
        expect(omit(source, ['label'])).toEqual({ id: 1, nested: source.nested })
        expect(pick(source, ['nested']).nested).toBe(source.nested)
        expect(omit(source, ['id']).nested).toBe(source.nested)
        expect(source.label).toBe('one')
    })

    it('supports empty selections, repeated keys, and missing optional keys', () => {
        const source: { id: number; label?: string } = { id: 1 }
        expect(pick(source, [])).toEqual({})
        expect(omit(source, [])).toEqual(source)
        expect(omit(source, [])).not.toBe(source)
        expect(pick(source, ['id', 'id', 'label'])).toEqual({ id: 1 })
        expect(omit(source, ['id', 'label'])).toEqual({})
    })

    it('handles symbol and numeric keys', () => {
        const symbol = Symbol('key')
        const source = { 1: 'one', name: 'item', [symbol]: 'symbol' }
        expect(pick(source, [1, symbol])).toEqual({ 1: 'one', [symbol]: 'symbol' })
        expect(omit(source, [1, symbol])).toEqual({ name: 'item' })
        expect(omit(source, ['name'])[symbol]).toBe('symbol')
    })

    it('excludes inherited and non-enumerable fields', () => {
        const prototype = { inherited: 'parent' }
        const source = Object.assign(
            Object.create(prototype) as typeof prototype & { own: string; hidden: string },
            { own: 'child' },
        )
        Object.defineProperty(source, 'hidden', { value: 'secret' })
        expect(pick(source, ['own', 'inherited', 'hidden'])).toEqual({ own: 'child' })
        expect(omit(source, [])).toEqual({ own: 'child' })
    })

    it('copies prototype-like keys as ordinary data properties without changing the prototype', () => {
        const source = JSON.parse(
            '{"__proto__":{"polluted":true},"constructor":"data","id":1}',
        ) as { __proto__: { polluted: boolean }; constructor: string; id: number }
        const picked = pick(source, ['__proto__', 'constructor'])
        const omitted = omit(source, ['id'])
        for (const result of [picked, omitted]) {
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
            expect(Object.hasOwn(result, '__proto__')).toBe(true)
            expect(result.__proto__).toEqual({ polluted: true })
            expect(result.constructor).toBe('data')
            expect('polluted' in result).toBe(false)
        }
    })

    it('reads selected getters but not omitted getters', () => {
        const read = vi.fn(() => 'computed')
        const source = {
            id: 1,
            get label() {
                return read()
            },
        }
        expect(omit(source, ['label'])).toEqual({ id: 1 })
        expect(pick(source, ['id'])).toEqual({ id: 1 })
        expect(read).not.toHaveBeenCalled()
        expect(pick(source, ['label'])).toEqual({ label: 'computed' })
        expect(read).toHaveBeenCalledOnce()
    })

    it('preserves optional fields in result types and rejects invalid keys', () => {
        const source: { id: number; name?: string; enabled: boolean } = { id: 1, enabled: true }
        expectTypeOf(pick(source, ['id', 'name'])).toEqualTypeOf<{ id: number; name?: string }>()
        expectTypeOf(omit(source, ['enabled'])).toEqualTypeOf<{ id: number; name?: string }>()
        // @ts-expect-error unknown keys must be rejected
        pick(source, ['missing'])
        // @ts-expect-error unknown keys must be rejected
        omit(source, ['missing'])
    })
})
