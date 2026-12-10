---
'@henidude/vue-toolkit': minor
---

Make debounce and throttle execution browser-only: server calls do not invoke
callbacks, schedule timers, or queue work for mount. Debounced values retain their
initial value without creating a server watcher.

Reject negative and non-finite timer delays with RangeError before changing pending
work. Zero remains valid except for repeating intervals. This replaces the previous
implicit clamping/platform coercion of invalid debounce and throttle delays.

Reject equal or reversed breakpoint intervals during creation (including SSR) and
reactive updates. Document scope ownership for composables without stop controls.
