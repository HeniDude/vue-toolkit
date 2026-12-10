import { type MaybeRefOrGetter } from '../../internal/vue-compat'
import {
    useStorage,
    type UseStorageOptions,
    type UseStorageReturn,
} from '../../internal/use-storage'

export function useSessionStorage<T>(
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T> = {},
): UseStorageReturn<T> {
    return useStorage('sessionStorage', key, initialValue, options)
}
