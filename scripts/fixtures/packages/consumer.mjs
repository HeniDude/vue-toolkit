import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useToggle } from '@henicanan/vue-toolkit'
import { clamp, deepClone, chunk } from '@henicanan/vue-toolkit-utils'
import { compileString, NodePackageImporter } from 'sass'

assert.equal(clamp(20, 0, 10), 10)
assert.deepEqual(chunk([1, 2, 3], 2), [[1, 2], [3]])
const original = { nested: { value: 1 } }
const clone = deepClone(original)
assert.deepEqual(clone, original)
assert.notEqual(clone.nested, original.nested)
assert.equal(
    await renderToString(
        createSSRApp({
            setup() {
                const { value } = useToggle(true)
                return () => h('p', String(value.value))
            },
        }),
    ),
    '<p>true</p>',
)

const options = {
    importers: [new NodePackageImporter(import.meta.dirname)],
    style: 'compressed',
}
const modules = `@use 'pkg:@henicanan/vue-toolkit-scss/mixins' as mx;
@use 'pkg:@henicanan/vue-toolkit-scss/breakpoints' as bp with ($breakpoints: (sm: 600px, lg: 1000px));`
assert.equal(compileString(modules, options).css, '')
const { css } = compileString(
    `${modules}
.box { @include mx.flex(row, 8px, center, center, wrap, true); }
.text { @include mx.line-clamp(3); }
@include bp.between(sm, lg) { .responsive { display: block; } }`,
    options,
)
assert.match(css, /display:inline-flex/)
assert.match(css, /gap:8px/)
assert.match(css, /line-clamp:3/)
assert.match(css, /600px <= width < 1000px/)
console.log('Installed Vue, utils, and Sass package consumers passed')
