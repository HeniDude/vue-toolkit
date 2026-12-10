import { type MaybeRefOrGetter } from '../../internal/vue-compat'
import {
    useStorage,
    type UseStorageOptions,
    type UseStorageReturn,
} from '../../internal/use-storage'

export function useLocalStorage<T>(
    key: MaybeRefOrGetter<string>,
    initialValue: T,
    options: UseStorageOptions<T> = {},
): UseStorageReturn<T> {
    return useStorage('localStorage', key, initialValue, options)
}
