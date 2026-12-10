import { effectScope } from './helpers/scope'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useDebounce } from '../src/composables/use-debounce/use-debounce'

describe('useDebounce', () => {
    afterEach(() => {
        vi.useRealTimers()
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
})
