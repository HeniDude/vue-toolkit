<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import {
    useToggle,
    useLocalStorage,
    useMediaQuery,
    useEventListener,
    useResizeObserver,
    useIntersectionObserver,
    useScrollLock,
    useClipboard,
} from '@henicanan/vue-toolkit'

const emit = defineEmits<{ event: [] }>()
const { value: enabled } = useToggle(true)
const { value: settings, isSupported } = useLocalStorage('compatibility', { theme: 'light' })
const wide = useMediaQuery('(min-width: 800px)')
const target = shallowRef<HTMLElement | null>(null)
const boxWidth = shallowRef(200)
const { width } = useResizeObserver(target)
const { isIntersecting } = useIntersectionObserver(target)
useScrollLock(undefined, true)
useClipboard()
useEventListener(
    () => (typeof window === 'undefined' ? undefined : window),
    'toolkit:hydration-test',
    () => emit('event'),
)
const initial = JSON.stringify({
    theme: settings.value.theme,
    wide: wide.value,
    supported: isSupported.value,
})
const mounted = shallowRef(false)
onMounted(() => {
    mounted.value = true
})
</script>

<template>
    <section aria-label="Hydration probe">
        <p id="compatibility">{{ enabled }}:{{ settings.theme }}:{{ wide }}</p>
        <p>
            Mounted: <output id="mounted">{{ mounted }}</output>
        </p>
        <p>
            Setup snapshot: <output id="initial">{{ initial }}</output>
        </p>
        <p>
            Storage available: <output id="storage-supported">{{ isSupported }}</output>
        </p>
        <p>
            Observed width: <output id="observed-width">{{ width ?? 'pending' }}</output>
        </p>
        <p>
            Visible: <output id="intersecting">{{ isIntersecting }}</output>
        </p>
        <button @click="settings.theme = settings.theme === 'light' ? 'dark' : 'light'">
            Change theme
        </button>
        <button @click="boxWidth = boxWidth === 200 ? 300 : 200">Resize observed box</button>
        <div ref="target" :style="{ width: `${boxWidth}px`, height: '40px', background: '#ddd' }">
            Observed element
        </div>
    </section>
</template>
