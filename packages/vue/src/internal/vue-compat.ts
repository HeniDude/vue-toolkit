import * as Vue from 'vue'
import { getCurrentInstance, isRef, onUnmounted, type Ref } from 'vue'

export type MaybeRefOrGetter<T> = T | Ref<T> | (() => T)

/** Resolves getters and refs using APIs available throughout Vue 3. */
export function toValue<T>(source: MaybeRefOrGetter<T>): T {
    if (typeof source === 'function') return (source as () => T)()
    return isRef(source) ? source.value : source
}

const scopeApi = Vue as typeof Vue & {
    getCurrentScope?: () => unknown
    onScopeDispose?: (cleanup: () => void) => void
}

/** Uses native effect scopes when available, otherwise the component lifecycle. */
export function onDispose(cleanup: () => void): void {
    if (scopeApi.getCurrentScope?.() && scopeApi.onScopeDispose) {
        scopeApi.onScopeDispose(cleanup)
    } else if (getCurrentInstance()) {
        onUnmounted(cleanup)
    }
}
