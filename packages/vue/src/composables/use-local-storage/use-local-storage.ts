import type { MaybeRefOrGetter } from 'vue'
import { useStorage, type UseStorageOptions } from '../../internal/use-storage'

export function useLocalStorage<T>(
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T> = {},
) {
    return useStorage('localStorage', key, initialValue, options)
}
