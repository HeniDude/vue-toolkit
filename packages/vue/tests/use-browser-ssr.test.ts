import { effectScope } from './helpers/scope'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useClipboard, useIntersectionObserver, useLocalStorage, useSessionStorage } from '../src'

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('storage, clipboard and intersection on the server', () => {
    it('keeps defaults and has no browser effects, even with browser API stubs present', async () => {
        const access = vi.fn(() => {
            throw new Error('browser API accessed during SSR')
        })
        vi.stubGlobal('window', {
            get localStorage() {
                return access()
            },
            get sessionStorage() {
                return access()
            },
        })
        vi.stubGlobal('navigator', {
            get clipboard() {
                return access()
            },
        })
        vi.stubGlobal('IntersectionObserver', access)
        const app = createSSRApp({
            setup() {
                const local = useLocalStorage('local', 1)
                const session = useSessionStorage('session', 2)
                const clipboard = useClipboard()
                const intersection = useIntersectionObserver(null)
                return () =>
                    h(
                        'span',
                        `${local.value.value}:${session.value.value}:${clipboard.isSupported.value}:${intersection.isIntersecting.value}`,
                    )
            },
        })
        expect(await renderToString(app)).toBe('<span>1:2:false:false</span>')
        expect(access).not.toHaveBeenCalled()
    })

    it('is usable in standalone scopes without browser globals', async () => {
        vi.stubGlobal('window', undefined)
        vi.stubGlobal('navigator', undefined)
        vi.stubGlobal('IntersectionObserver', undefined)
        const owner = effectScope()
        const state = owner.run(() => ({
            local: useLocalStorage('local', 1),
            session: useSessionStorage('session', 2),
            clipboard: useClipboard(),
            intersection: useIntersectionObserver(null),
        }))!
        expect(state.local.value.value).toBe(1)
        state.local.value.value = 3
        expect(state.local.isSupported.value).toBe(false)
        expect(state.session.isSupported.value).toBe(false)
        expect(await state.clipboard.copy('text')).toBe(false)
        expect(state.intersection.isSupported.value).toBe(false)
        owner.stop()
    })
})
