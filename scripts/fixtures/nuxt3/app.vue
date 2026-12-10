<script setup lang="ts">
import { shallowRef } from 'vue'
import HydrationProbe from './components/HydrationProbe.vue'

const visible = shallowRef(true)
const events = shallowRef(0)
</script>

<template>
    <main>
        <h1>Nuxt hydration compatibility</h1>
        <button @click="visible = !visible">{{ visible ? 'Unmount probe' : 'Mount probe' }}</button>
        <p>
            Handled events: <output id="event-count">{{ events }}</output>
        </p>
        <HydrationProbe v-if="visible" @event="events++" />
    </main>
</template>
