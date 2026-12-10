import { unmountApp } from './app'
import * as Vue from 'vue'
import { createRenderer, h } from 'vue'

interface TestScope {
    run<T>(callback: () => T): T | undefined
    stop(): void
}

/** Vue 3.0/3.1 tests use mounted components because native effect scopes do not exist. */
export function effectScope(): TestScope {
    const api = Vue as typeof Vue & { effectScope?: () => TestScope }
    if (api.effectScope) return api.effectScope()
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
    const cleanups: Array<() => void> = []
    let stopped = false
    return {
        run<T>(callback: () => T): T | undefined {
            if (stopped) return undefined
            let result: T | undefined
            const app = renderer.createApp({
                setup() {
                    result = callback()
                    return () => h('span')
                },
            })
            app.mount({})
            cleanups.push(() => unmountApp(app))
            return result
        },
        stop() {
            if (stopped) return
            stopped = true
            cleanups
                .splice(0)
                .reverse()
                .forEach((cleanup) => cleanup())
        },
    }
}
