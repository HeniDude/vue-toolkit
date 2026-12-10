import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compileString, NodePackageImporter } from 'sass'
import { describe, expect, it } from 'vitest'
import { compile, scssRoot } from './helpers/compile.js'

describe('module loading', () => {
    it('does not emit any CSS just from loading modules, including repeated uses', () => {
        expect(
            compile('@use "breakpoints" as bp; @use "breakpoints" as other; @use "mixins";'),
        ).toBe('')
    })

    it('resolves both published entry points through the Sass package importer', () => {
        const consumer = mkdtempSync(join(tmpdir(), 'vue-toolkit-scss-'))
        try {
            const scope = join(consumer, 'node_modules', '@henicanan')
            mkdirSync(scope, { recursive: true })
            symlinkSync(scssRoot, join(scope, 'vue-toolkit-scss'), 'dir')
            const result = compileString(
                `
                @use 'pkg:@henicanan/vue-toolkit-scss/breakpoints' as bp;
                @use 'pkg:@henicanan/vue-toolkit-scss/mixins' as mx;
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
