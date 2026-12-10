<script setup lang="ts">
import {
    useToggle,
    useLocalStorage,
    useMediaQuery,
    useResizeObserver,
    useIntersectionObserver,
    useScrollLock,
    useClipboard,
} from '@henidude/vue-toolkit'

const { value: enabled } = useToggle(true)
const { value: settings } = useLocalStorage('compatibility', {
    theme: 'light',
})
const wide = useMediaQuery('(min-width: 800px)')
useResizeObserver(null)
useIntersectionObserver(null)
useScrollLock(null)
useClipboard()
</script>

<template>
    <main id="compatibility">{{ enabled }}:{{ settings.theme }}:{{ wide }}</main>
</template>
