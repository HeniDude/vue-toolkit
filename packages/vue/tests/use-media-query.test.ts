import { mountWithErrors, unmountApp } from './helpers/app'
import { effectScope } from './helpers/scope'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, createSSRApp, h, isReadonly, nextTick, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useBreakpoints, useMediaQuery } from '../src'

function mockMedia() {
    const lists: Array<EventTarget & { matches: boolean; media: string }> = []
    const matchMedia = vi.fn((media: string) => {
        const list = Object.assign(new EventTarget(), { matches: false, media })
        lists.push(list)
        return list
    })
    vi.stubGlobal('window', { matchMedia })
    return { lists, matchMedia }
}

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe('useMediaQuery', () => {
    it('does not access matchMedia during server rendering', async () => {
        const { matchMedia } = mockMedia()
        const app = createSSRApp({
            setup() {
                const matches = useMediaQuery('screen')
                return () => h('span', String(matches.value))
            },
        })
        expect(await renderToString(app)).toBe('<span>false</span>')
        expect(matchMedia).not.toHaveBeenCalled()
    })

    it('defers browser observation until mount and cleans up on unmount', () => {
        const { lists, matchMedia } = mockMedia()
        // A minimal host renderer exercises Vue lifecycle hooks without a DOM dependency.
        const renderer = createRenderer<object, object>({
            patchProp() {},
            insert() {},
            remove() {},
            setText() {},
            setElementText() {},
            createElement: () => ({}),
            createText: () => ({}),
            createComment: () => ({}),
            parentNode: () => null,
            nextSibling: () => null,
        })
        const app = renderer.createApp({
            setup() {
                useMediaQuery('screen')
                expect(matchMedia).not.toHaveBeenCalled()
                return () => h('span')
            },
        })
        app.mount({})
        expect(matchMedia).toHaveBeenCalledExactlyOnceWith('screen')
        const remove = vi.spyOn(lists[0]!, 'removeEventListener')
        unmountApp(app)
        expect(remove).toHaveBeenCalledOnce()
    })

    it('is safe without window or matchMedia', () => {
        const scope = effectScope()
        vi.stubGlobal('window', undefined)
        expect(scope.run(() => useMediaQuery('(min-width: 768px)'))!.value).toBe(false)
        vi.stubGlobal('window', {})
        expect(scope.run(() => useMediaQuery('(min-width: 768px)'))!.value).toBe(false)
        scope.stop()
    })

    it('reads the initial match and updates on change', () => {
        const { matchMedia } = mockMedia()
        const list = Object.assign(new EventTarget(), { matches: true })
        matchMedia.mockReturnValueOnce(Object.assign(list, { media: 'screen' }))
        const scope = effectScope()
        const matches = scope.run(() => useMediaQuery('screen'))!
        expect(isReadonly(matches)).toBe(true)
        expect(matches.value).toBe(true)
        list.matches = false
        list.dispatchEvent(new Event('change'))
        expect(matches.value).toBe(false)
        scope.stop()
        list.matches = true
        list.dispatchEvent(new Event('change'))
        expect(matches.value).toBe(false)
    })

    it('replaces query subscriptions and removes them on disposal', async () => {
        const { lists, matchMedia } = mockMedia()
        const scope = effectScope()
        const query = ref('screen')
        const matches = scope.run(() => useMediaQuery(query))!
        const removeFirst = vi.spyOn(lists[0]!, 'removeEventListener')
        query.value = 'print'
        await nextTick()
        expect(matchMedia).toHaveBeenLastCalledWith('print')
        expect(removeFirst).toHaveBeenCalledOnce()
        lists[0]!.matches = true
        lists[0]!.dispatchEvent(new Event('change'))
        expect(matches.value).toBe(false)
        lists[1]!.matches = true
        lists[1]!.dispatchEvent(new Event('change'))
        expect(matches.value).toBe(true)
        const removeSecond = vi.spyOn(lists[1]!, 'removeEventListener')
        scope.stop()
        expect(removeSecond).toHaveBeenCalledOnce()
    })
})

describe('useBreakpoints', () => {
    it('creates inclusive lower and exclusive upper bounds with reactive thresholds', async () => {
        const { matchMedia } = mockMedia()
        const scope = effectScope()
        const thresholds = ref({ sm: 640, lg: 1024 })
        scope.run(() => {
            const breakpoints = useBreakpoints(thresholds)
            breakpoints.greaterOrEqual('sm')
            breakpoints.smaller('lg')
            breakpoints.between('sm', 'lg')
        })
        expect(matchMedia.mock.calls).toEqual([
            ['(min-width: 640px)'],
            ['(width < 1024px)'],
            ['(640px <= width < 1024px)'],
        ])
        thresholds.value.sm = 768
        await nextTick()
        expect(matchMedia.mock.calls.slice(3)).toEqual([
            ['(min-width: 768px)'],
            ['(768px <= width < 1024px)'],
        ])
        scope.stop()
    })
    it.each([
        ['sm', 'sm'],
        ['lg', 'sm'],
    ] as const)('rejects an empty or reversed interval: %s to %s', (min, max) => {
        const { matchMedia } = mockMedia()
        expect(() => useBreakpoints({ sm: 640, lg: 1024 }).between(min, max)).toThrow(RangeError)
        expect(matchMedia).not.toHaveBeenCalled()
    })

    it('validates interval bounds during SSR before registering browser observation', async () => {
        const { matchMedia } = mockMedia()
        const app = createSSRApp({
            setup() {
                expect(() => useBreakpoints({ sm: 640, lg: 1024 }).between('lg', 'sm')).toThrow(
                    RangeError,
                )
                const valid = useBreakpoints({ sm: 640, lg: 1024 }).between('sm', 'lg')
                return () => h('p', String(valid.value))
            },
        })
        expect(await renderToString(app)).toBe('<p>false</p>')
        expect(matchMedia).not.toHaveBeenCalled()
    })

    it('revalidates reactive intervals before sending an invalid query to the browser', async () => {
        const { matchMedia } = mockMedia()
        const thresholds = ref({ sm: 640, lg: 1024 })
        const app = mountWithErrors(() => useBreakpoints(thresholds).between('sm', 'lg'))
        thresholds.value.sm = 1200
        await nextTick()
        expect(app.errors).toHaveLength(1)
        expect(app.errors[0]).toBeInstanceOf(RangeError)
        expect(matchMedia).toHaveBeenCalledExactlyOnceWith('(640px <= width < 1024px)')
        thresholds.value.sm = 768
        await nextTick()
        expect(matchMedia).toHaveBeenLastCalledWith('(768px <= width < 1024px)')
        app.unmount()
    })
})
