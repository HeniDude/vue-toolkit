/** Vue 3.0 types require an obsolete container argument; runtime unmount takes none. */
export function unmountApp(app: { unmount: unknown }): void {
    ;(app.unmount as () => void).call(app)
}
