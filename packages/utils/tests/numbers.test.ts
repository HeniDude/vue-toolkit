import { describe, expect, it } from 'vitest'
import { clamp, roundTo } from '../src'

describe('clamp', () => {
    it.each([
        [5, 0, 10, 5],
        [-5, 0, 10, 0],
        [15, 0, 10, 10],
        [0, 0, 10, 0],
        [10, 0, 10, 10],
        [4, 2, 2, 2],
        [Infinity, 0, 10, 10],
        [-Infinity, 0, 10, 0],
        [5, -Infinity, Infinity, 5],
    ])('clamp(%s, %s, %s) returns %s', (value, min, max, expected) => {
        expect(clamp(value, min, max)).toBe(expected)
    })

    it('propagates NaN input', () => {
        expect(clamp(NaN, 0, 10)).toBeNaN()
    })

    it.each([
        [10, 0],
        [NaN, 10],
        [0, NaN],
    ])('rejects invalid bounds %s, %s', (min, max) => {
        expect(() => clamp(5, min, max)).toThrow(RangeError)
    })
})

describe('roundTo', () => {
    it.each([
        [1.2345, 2, 1.23],
        [1.235, 2, 1.24],
        [1.005, 2, 1.01],
        [2.675, 2, 2.68],
        [-1.005, 2, -1],
        [-1.235, 2, -1.23],
        [-1.236, 2, -1.24],
        [1234.56, -2, 1200],
        [1250, -2, 1300],
        [-1250, -2, -1200],
        [1.234e-7, 9, 1.23e-7],
        [5e-8, 7, 1e-7],
        [1e-100, 15, 0],
        [1.0000000000000002, 15, 1],
        [1e308, 15, 1e308],
    ])('roundTo(%s, %s) returns %s', (value, precision, expected) => {
        expect(roundTo(value, precision)).toBe(expected)
    })

    it('defaults to whole-number rounding with ties toward positive infinity', () => {
        expect(roundTo(1.5)).toBe(2)
        expect(roundTo(-1.5)).toBe(-1)
    })

    it('preserves negative zero', () => {
        expect(roundTo(-0)).toBe(-0)
        expect(roundTo(-0.1)).toBe(-0)
    })

    it.each([NaN, Infinity, -Infinity])('preserves non-finite value %s', (value) => {
        expect(roundTo(value, 2)).toBe(value)
    })

    it.each([-16, 16, 1.5, NaN, Infinity])('rejects invalid precision %s', (precision) => {
        expect(() => roundTo(1.25, precision)).toThrow(RangeError)
    })
})
