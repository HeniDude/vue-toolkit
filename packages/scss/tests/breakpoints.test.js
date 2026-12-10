import { describe, expect, it } from 'vitest'
import { compile } from './helpers/compile.js'

describe('breakpoints', () => {
    it('includes the lower bound and excludes the upper bound without pixel offsets', () => {
        expect(
            compile(`
            @use 'breakpoints' as bp;
            .up { @include bp.up(md) { color: red; } }
            .down { @include bp.down(md) { color: blue; } }
            .between { @include bp.between(sm, lg) { color: green; } }
        `),
        ).toBe(
            '@media(min-width: 768px){.up{color:red}}@media(width < 768px){.down{color:blue}}@media(640px <= width < 1024px){.between{color:green}}',
        )
    })

    it('allows replacing the map with unitless pixel numbers and fractional px values', () => {
        expect(
            compile(`
            @use 'breakpoints' as bp with ($breakpoints: (phone: 0, desktop: 900.5px));
            .test { @include bp.between(phone, desktop) { display: block; } }
            .value { width: bp.get(desktop); }
        `),
        ).toBe('@media(0px <= width < 900.5px){.test{display:block}}.value{width:900.5px}')
    })

    it('has explicit default thresholds, including zero and the widest breakpoint', () => {
        expect(
            compile(`
            @use 'breakpoints' as bp;
            .test { width: bp.get(xs); min-width: bp.get(xxl); }
        `),
        ).toBe('.test{width:0px;min-width:1536px}')
    })

    it('supports composing mixins with responsive rules', () => {
        expect(
            compile(`
            @use 'breakpoints' as bp;
            @use 'mixins' as mx;
            .test {
                @include mx.flex($gap: 8px);
                @include bp.up(lg) { @include mx.flex($direction: column); }
            }
        `),
        ).toBe(
            '.test{display:flex;gap:8px}@media(min-width: 1024px){.test{display:flex;flex-direction:column}}',
        )
    })

    it('rejects unknown breakpoint names', () => {
        expect(() =>
            compile('@use "breakpoints" as bp; .test { @include bp.up(missing) { color: red; } }'),
        ).toThrow('Unknown breakpoint "missing"')
    })

    it.each(['md, md', 'lg, sm'])('rejects an empty or reversed interval: %s', (bounds) => {
        expect(() =>
            compile(
                `@use 'breakpoints' as bp; .test { @include bp.between(${bounds}) { color: red; } }`,
            ),
        ).toThrow('lower breakpoint must be smaller')
    })

    it.each([
        '()',
        '(sm: -1px)',
        '(sm: 40rem)',
        '(sm: 10%)',
        '(sm: "768px")',
        '(sm: null)',
        '(sm: calc(infinity))',
        '(sm: calc(NaN))',
        '(1: 640px)',
    ])('rejects invalid configuration even without a mixin call: %s', (map) => {
        expect(() => compile(`@use 'breakpoints' with ($breakpoints: ${map});`)).toThrow()
    })
})
