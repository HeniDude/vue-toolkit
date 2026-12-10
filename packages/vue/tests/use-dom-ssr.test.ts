import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, shallowRef } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useClickOutside, useKeydown, useResizeObserver, useScrollLock } from '../src'

describe('DOM composables on the server', () => {
    it('renders without browser globals and without running handlers', async () => {
        const handler = vi.fn()
        const app = createSSRApp({
            setup() {
                const target = shallowRef<HTMLElement | null>(null)
                useClickOutside(target, handler)
                useKeydown('Escape', handler)
                const { isLocked } = useScrollLock(undefined, true)
                const { width } = useResizeObserver(target, handler)
                return () => h('span', `${isLocked.value}:${width.value}`)
            },
        })
        expect(await renderToString(app)).toBe('<span>true:undefined</span>')
        expect(handler).not.toHaveBeenCalled()
    })
})
