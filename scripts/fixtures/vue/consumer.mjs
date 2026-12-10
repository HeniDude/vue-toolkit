import assert from 'node:assert/strict'
import { createSSRApp, h, version } from 'vue'
import { renderToString } from '@vue/server-renderer'
import * as toolkit from '@henicanan/vue-toolkit'

let state
const app = createSSRApp({
    setup() {
        const toggle = toolkit.useToggle()
        toggle.toggle()
        state = toolkit.useLocalStorage('compatibility', { count: 1 })
        const media = toolkit.useMediaQuery('(min-width: 1px)')
        toolkit.useEventListener(
            () => undefined,
            'change',
            () => {},
        )
        toolkit.useResizeObserver(null)
        toolkit.useIntersectionObserver(null)
        toolkit.useClipboard()
        return () => h('p', `${toggle.value.value}:${state.value.value.count}:${media.value}`)
    },
})
assert.equal(await renderToString(app), '<p>true:1:false</p>')
assert.equal(state.isSupported.value, false)
assert.equal(Object.keys(toolkit).filter((key) => key.startsWith('use')).length, 18)
console.log(`Packed ESM consumer and SSR passed on Vue ${version}`)
