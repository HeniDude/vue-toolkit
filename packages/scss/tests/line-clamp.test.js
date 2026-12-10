import { describe, expect, it } from 'vitest'
import { compile } from './helpers/compile.js'

describe('line-clamp', () => {
    it('emits a two-line clamp with prefixed support by default', () => {
        expect(compile('@use "mixins" as mx; .test { @include mx.line-clamp(); }')).toBe(
            '.test{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;line-clamp:2}',
        )
    })

    it.each([1, 3])('supports %s lines', (lines) => {
        const css = compile(`@use 'mixins' as mx; .test { @include mx.line-clamp(${lines}); }`)
        expect(css).toContain(`-webkit-line-clamp:${lines};`)
        expect(css).toContain(`line-clamp:${lines}}`)
    })

    it.each(['0', '-1', '1.5', '2px', '"3"', 'null', 'calc(infinity)', 'calc(NaN)'])(
        'rejects invalid line count %s',
        (lines) => {
            expect(() =>
                compile(`@use 'mixins' as mx; .test { @include mx.line-clamp(${lines}); }`),
            ).toThrow('$lines must be a positive unitless integer')
        },
    )
})
