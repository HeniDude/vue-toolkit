import { describe, expect, it } from 'vitest'
import { compile } from './helpers/compile.js'

describe('flex', () => {
    it('emits only display flex by default', () => {
        expect(compile('@use "mixins" as mx; .test { @include mx.flex(); }')).toBe(
            '.test{display:flex}',
        )
    })

    it('supports named arguments for layout properties and inline display', () => {
        expect(
            compile(`
            @use 'mixins' as mx;
            .test { @include mx.flex($direction: column, $gap: 4px 8px, $justify: space-between, $align: center, $wrap: wrap, $inline: true); }
        `),
        ).toBe(
            '.test{display:inline-flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px 8px;flex-wrap:wrap}',
        )
    })

    it('supports positional arguments and leaves null properties unset', () => {
        expect(
            compile(
                '@use "mixins" as mx; .test { @include mx.flex(row, 0, null, center, wrap, true); }',
            ),
        ).toBe(
            '.test{display:inline-flex;flex-direction:row;align-items:center;gap:0;flex-wrap:wrap}',
        )
    })

    it('passes CSS variables and gap calculations through', () => {
        expect(
            compile(
                '@use "mixins" as mx; .test { @include mx.flex($gap: var(--gap), $align: var(--align)); }',
            ),
        ).toBe('.test{display:flex;align-items:var(--align);gap:var(--gap)}')
    })

    it('rejects non-boolean inline flags', () => {
        expect(() =>
            compile('@use "mixins" as mx; .test { @include mx.flex($inline: "false"); }'),
        ).toThrow('$inline must be true or false')
    })
})
