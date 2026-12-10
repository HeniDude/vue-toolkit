import { createRenderer, h } from 'vue'

/** Vue 3.0 types require an obsolete container argument; runtime unmount takes none. */
export function unmountApp(app: { unmount: unknown }): void {
    ;(app.unmount as () => void).call(app)
}

/** Exercises watcher failures through Vue's app error handler on every supported version. */
export function mountWithErrors<T>(setup: () => T) {
    const errors: unknown[] = []
    let value!: T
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
            value = setup()
            return () => h('span')
        },
    })
    app.config.errorHandler = (error) => {
        errors.push(error)
    }
    app.mount({})
    return { value, errors, unmount: () => unmountApp(app) }
}
