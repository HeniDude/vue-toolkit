# Nuxt 3 hydration fixture

This fixture consumes the packed Vue package. `app.vue` controls mounting and counts
handled events; `components/HydrationProbe.vue` exercises browser-dependent composables.
It is a test fixture, separate from the playground, and is never published.

## Build and open

Run `pnpm check:nuxt` to install the isolated consumer, build its production client
and server bundles, and verify prerendered SSR defaults. The copied app lives under
`.cache/nuxt-compat/`.

Serve `.cache/nuxt-compat/.output/public` through the application's process runner.
The following command template uses the existing Vite dependency solely as a static
preview server; it does not build or change the playground:

```text
pnpm --dir playground/app exec vite preview --outDir ../../.cache/nuxt-compat/.output/public --host 127.0.0.1 --port {port} --strictPort
```

Open the returned URL in a separate browser tab. Keep the console visible while testing.

## Browser checks

1. Seed `localStorage.compatibility` with `{"theme":"dark"}` on the fixture origin,
   then navigate to the fixture with a viewport at least 800 px wide. The server
   response must contain `true:light:false`. The setup snapshot must remain
   `{"theme":"light","wide":false,"supported":false}`. After mount, the summary
   must become `true:dark:true`, with storage available. No hydration warnings are expected.
2. Click **Change theme**. Confirm localStorage updates, then navigate to the same
   URL again and confirm that the selected theme persists.
3. Resize the viewport to 799 px and 800 px. The last summary value must become
   `false` and `true`, respectively.
4. Confirm the observed width is 200, then click **Resize observed box** and expect 300. The visible flag must become `true` while the box is in the viewport.
5. Dispatch `window.dispatchEvent(new Event('toolkit:hydration-test'))` and confirm
   **Handled events** increments once.
6. Click **Unmount probe**, dispatch the event again, and confirm the count is
   unchanged. The body overflow style must return to its previous value.
7. Repeat mounting and unmounting three times. Each mounted dispatch must increment
   the count once. Unmounted dispatches must have no effect.

For cleanup diagnostics, instrument native listener/observer methods before navigation.
This fixture owns three listeners (custom window event, storage event, media-query change)
and two observers (resize and intersection). Unmount must leave zero active fixture
listeners and observers; remount must restore exactly three and two. Count only fixture
resources when other application code also uses these APIs.

## Verified scope

A manual Chromium run on 2026-12-10 against Nuxt 3.21.11 passed the checks above,
including instrumentation of removal/disconnection and three remount cycles.
The console reported no errors or warnings. The ordinary CI job checks build and
SSR only; browser hydration is not automated in CI. This does not cover every
browser, Nuxt release, denied-storage mode, or cross-tab synchronization.
