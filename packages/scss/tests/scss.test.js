import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileString, NodePackageImporter } from 'sass'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../', import.meta.url))

function compile(source) {
    const warnings = []
    const result = compileString(source, {
        loadPaths: [root],
        style: 'compressed',
        logger: { warn: (message) => warnings.push(message) },
    })
    expect(warnings).toEqual([])
    return result.css
}

describe('module loading', () => {
    it('does not emit any CSS just from loading modules, including repeated uses', () => {
        expect(
            compile('@use "breakpoints" as bp; @use "breakpoints" as other; @use "mixins";'),
        ).toBe('')
    })

    it('resolves both published entry points through the Sass package importer', () => {
        const consumer = mkdtempSync(join(tmpdir(), 'vue-toolkit-scss-'))
        try {
            const scope = join(consumer, 'node_modules', '@henidude')
            mkdirSync(scope, { recursive: true })
            symlinkSync(root, join(scope, 'vue-toolkit-scss'), 'dir')
            const result = compileString(
                `
                @use 'pkg:@henidude/vue-toolkit-scss/breakpoints' as bp;
                @use 'pkg:@henidude/vue-toolkit-scss/mixins' as mx;
                .test { @include bp.up(md) { @include mx.flex(); } }
            `,
                {
                    importers: [new NodePackageImporter(consumer)],
                    style: 'compressed',
                },
            )
            expect(result.css).toBe('@media(min-width: 768px){.test{display:flex}}')
        } finally {
            rmSync(consumer, { recursive: true, force: true })
        }
    })
})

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
