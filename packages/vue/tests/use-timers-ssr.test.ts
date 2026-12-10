import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import {
    useDebounce,
    useDebounceFn,
    useThrottleFn,
    useDocumentVisibility,
    useIntervalFn,
    useTimeoutFn,
} from '../src'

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
    it('ignores debounce/throttle calls and flushes during SSR without reading delays', async () => {
        vi.useFakeTimers()
        vi.stubGlobal('window', undefined)
        const callback = vi.fn()
        const delay = vi.fn(() => {
            throw new Error('delay read during SSR')
        })
        const app = createSSRApp({
            setup() {
                const debounced = useDebounceFn(callback, delay)
                const throttled = useThrottleFn(callback, delay)
                debounced('ignored')
                throttled('ignored')
                throttled('ignored again')
                expect(debounced.flush()).toBeUndefined()
                debounced.cancel()
                throttled.cancel()
                const value = useDebounce('initial', delay)
                return () => h('p', value.value)
            },
        })
        expect(await renderToString(app)).toBe('<p>initial</p>')
        expect(callback).not.toHaveBeenCalled()
        expect(delay).not.toHaveBeenCalled()
        expect(vi.getTimerCount()).toBe(0)
    })
    it('keeps the initial debounced value without creating a server-side watcher', async () => {
        vi.useFakeTimers()
        vi.stubGlobal('window', undefined)
        const source = ref('initial')
        const delay = vi.fn(() => 100)
        const value = useDebounce(source, delay)
        source.value = 'ignored'
        await nextTick()
        expect(value.value).toBe('initial')
        expect(delay).not.toHaveBeenCalled()
        expect(vi.getTimerCount()).toBe(0)
    })
})
