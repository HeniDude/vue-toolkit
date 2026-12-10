import type { MaybeRefOrGetter } from 'vue'
import { useStorage, type UseStorageOptions } from '../../internal/use-storage'

export function useSessionStorage<T>(
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T> = {},
) {
    return useStorage('sessionStorage', key, initialValue, options)
}
