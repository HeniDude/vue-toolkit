import { unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, isReadonly } from 'vue'
import { useDocumentVisibility } from '../src'

afterEach(() => {
    vi.restoreAllMocks()
})

describe('useDocumentVisibility', () => {
    it('reads and tracks visibility and removes listeners on disposal', () => {
        const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        const owner = effectScope()
        const visibility = owner.run(() => useDocumentVisibility())!
        expect(isReadonly(visibility)).toBe(true)
        expect(visibility.value).toBe('hidden')
        state.mockReturnValue('visible')
        document.dispatchEvent(new Event('visibilitychange'))
        expect(visibility.value).toBe('visible')
        owner.stop()
        state.mockReturnValue('hidden')
        document.dispatchEvent(new Event('visibilitychange'))
        expect(visibility.value).toBe('visible')
    })

    it('defers reading until mount and cleans up on unmount', () => {
        const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        let visibility!: ReturnType<typeof useDocumentVisibility>
        const app = createApp({
            setup() {
                visibility = useDocumentVisibility()
                expect(visibility.value).toBe('visible')
                expect(state).not.toHaveBeenCalled()
                return () => h('div')
            },
        })
        app.mount(document.createElement('div'))
        expect(visibility.value).toBe('hidden')
        unmountApp(app)
        state.mockReturnValue('visible')
        document.dispatchEvent(new Event('visibilitychange'))
        expect(visibility.value).toBe('hidden')
    })
})
