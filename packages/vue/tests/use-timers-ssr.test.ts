import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useDocumentVisibility, useIntervalFn, useTimeoutFn } from '../src'

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

describe('timers and visibility during SSR', () => {
    it('does not schedule browser timers or access document while rendering', async () => {
        vi.useFakeTimers()
        vi.stubGlobal('window', undefined)
        const read = vi.fn(() => {
            throw new Error('document accessed during SSR')
        })
        vi.stubGlobal('document', {
            get visibilityState() {
                return read()
            },
        })
        const app = createSSRApp({
            setup() {
                const timeout = useTimeoutFn(vi.fn())
                const interval = useIntervalFn(vi.fn())
                const visibility = useDocumentVisibility()
                timeout.start()
                interval.resume()
                return () =>
                    h(
                        'span',
                        `${timeout.isPending.value}:${interval.isActive.value}:${visibility.value}`,
                    )
            },
        })
        expect(await renderToString(app)).toBe('<span>false:false:visible</span>')
        expect(read).not.toHaveBeenCalled()
        expect(vi.getTimerCount()).toBe(0)
    })
})
