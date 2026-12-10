import { ref, type Ref } from 'vue'
import {
    useBreakpoints,
    useClickOutside,
    useClipboard,
    useDebounce,
    useDebounceFn,
    useDocumentVisibility,
    useEventListener,
    useIntersectionObserver,
    useIntervalFn,
    useKeydown,
    useLocalStorage,
    useMediaQuery,
    useResizeObserver,
    useScrollLock,
    useSessionStorage,
    useThrottleFn,
    useTimeoutFn,
    useToggle,
} from '@henicanan/vue-toolkit'

const text = ref('initial')
const delayed: Readonly<Ref<string>> = useDebounce(() => text.value)
const toggle: Readonly<Ref<boolean>> = useToggle().value
const media: Readonly<Ref<boolean>> = useMediaQuery(ref('screen'))
const breakpoint: Readonly<Ref<boolean>> = useBreakpoints({
    sm: 640,
}).greaterOrEqual('sm')
const element = ref<HTMLElement | null>(null)
useEventListener(element, 'click', (event) => {
    const x: number = event.clientX
    void x
})
useClickOutside(element, (event) => {
    const x: number = event.clientX
    void x
})
useKeydown('Escape', (event) => {
    const key: string = event.key
    void key
})
const storage = useLocalStorage('settings', { theme: 'light' })
storage.value.value.theme = 'dark'
const draft: Ref<string> = useSessionStorage('draft', '').value
const copied: Readonly<Ref<boolean>> = useClipboard().copied
const width: Readonly<Ref<number | undefined>> = useResizeObserver(element).width
const intersecting: Readonly<Ref<boolean>> = useIntersectionObserver(element).isIntersecting
const locked: Readonly<Ref<boolean>> = useScrollLock(element).isLocked
const pending: Readonly<Ref<boolean>> = useTimeoutFn(() => {}).isPending
const active: Readonly<Ref<boolean>> = useIntervalFn(() => {}).isActive
const visibility: Readonly<Ref<DocumentVisibilityState>> = useDocumentVisibility()
const debounced = useDebounceFn((value: number) => value * 2)
debounced(2)
const flushed: number | undefined = debounced.flush()
const throttled = useThrottleFn((value: string) => value)
throttled('text')
throttled.cancel()
// @ts-expect-error state is readonly
toggle.value = false
// @ts-expect-error unknown breakpoint names are rejected
useBreakpoints({ sm: 640 }).smaller('missing')
void [
    delayed,
    toggle,
    media,
    breakpoint,
    draft,
    copied,
    width,
    intersecting,
    locked,
    pending,
    active,
    visibility,
    flushed,
]
