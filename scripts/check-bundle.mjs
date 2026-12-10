import assert from 'node:assert/strict'
import { bundleSize } from './helpers/bundle.mjs'

const [toggle, toggleDirect, clamp, clampDirect] = await Promise.all([
    bundleSize('./packages/vue/dist/index.js', 'useToggle', true),
    bundleSize('./packages/vue/src/composables/use-toggle/use-toggle.ts', 'useToggle', true),
    bundleSize('./packages/utils/dist/index.js', 'clamp'),
    bundleSize('./packages/utils/src/clamp.ts', 'clamp'),
])

// Relative budgets exclude the Vue runtime's size and tolerate identifier renaming.
assert.ok(
    toggle.bytes <= toggleDirect.bytes + 256,
    'useToggle import retains unrelated library code',
)
assert.ok(clamp.bytes <= clampDirect.bytes + 32, 'clamp import retains unrelated utility code')
console.log(
    `Bundle checks passed: useToggle overhead ${toggle.bytes - toggleDirect.bytes} B; clamp overhead ${clamp.bytes - clampDirect.bytes} B`,
)
