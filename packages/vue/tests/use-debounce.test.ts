import { mountWithErrors } from './helpers/app'
import { effectScope } from './helpers/scope'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useDebounce } from '../src/composables/use-debounce/use-debounce'

describe('useDebounce', () => {
    beforeEach(() => {
        vi.stubGlobal('window', {})
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('updates value after the specified delay', async () => {
        vi.useFakeTimers()

        const scope = effectScope()

        const { source, debouncedValue } = scope.run(() => {
            const source = ref('')

            return {
                source,
                debouncedValue: useDebounce(source, 500),
            }
        })!

        source.value = 'vue'
        await nextTick()

        expect(debouncedValue.value).toBe('')

        vi.advanceTimersByTime(499)

        expect(debouncedValue.value).toBe('')

        vi.advanceTimersByTime(1)

        expect(debouncedValue.value).toBe('vue')

        scope.stop()
    })

    it('resets timer when source changes', async () => {
        vi.useFakeTimers()

        const scope = effectScope()

        const { source, debouncedValue } = scope.run(() => {
            const source = ref('')

            return {
                source,
                debouncedValue: useDebounce(source, 500),
            }
        })!

        source.value = 'v'
        await nextTick()

        vi.advanceTimersByTime(300)

        source.value = 'vue'
        await nextTick()

        vi.advanceTimersByTime(300)

        expect(debouncedValue.value).toBe('')

        vi.advanceTimersByTime(200)

        expect(debouncedValue.value).toBe('vue')

        scope.stop()
    })

    it('clears timer when scope is disposed', async () => {
        vi.useFakeTimers()

        const scope = effectScope()

        const { source, debouncedValue } = scope.run(() => {
            const source = ref('')

            return {
                source,
                debouncedValue: useDebounce(source, 500),
            }
        })!

        source.value = 'vue'
        await nextTick()

        scope.stop()

        vi.advanceTimersByTime(500)

        expect(debouncedValue.value).toBe('')
    })
    it.each([-1, NaN, Infinity, -Infinity])(
        'preserves a pending value when a later delay is invalid: %s',
        async (invalidDelay) => {
            vi.useFakeTimers()

            const source = ref('initial')
            const delay = ref(100)
            const app = mountWithErrors(() => useDebounce(source, delay))
            const result = app.value
            source.value = 'kept'
            await nextTick()
            delay.value = invalidDelay
            source.value = 'invalid'
            await nextTick()
            expect(app.errors).toHaveLength(1)
            expect(app.errors[0]).toBeInstanceOf(RangeError)
            vi.advanceTimersByTime(100)
            expect(result.value).toBe('kept')
            app.unmount()
        },
    )

    it('supports zero delay without updating synchronously', async () => {
        vi.useFakeTimers()
        const scope = effectScope()
        const source = ref('initial')
        const result = scope.run(() => useDebounce(source, 0))!
        source.value = 'next'
        await nextTick()
        expect(result.value).toBe('initial')
        vi.advanceTimersByTime(0)
        expect(result.value).toBe('next')
        scope.stop()
    })
})
