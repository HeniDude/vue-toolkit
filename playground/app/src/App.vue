<script setup lang="ts">
import { ref, watch } from 'vue'
import { useDebounce } from '@henicanan/vue-toolkit'

const search = ref('')

const debouncedSearch = useDebounce(search, 500)

watch(debouncedSearch, (value) => {
  console.log('Debounced:', value)
})
</script>

<template>
  <main>
    <h1>Vue Toolkit Playground</h1>

    <input v-model="search" placeholder="Введите текст..."/>

    <p>Оригинальное значение: {{ search }}</p>
    <p>Значение с задержкой: {{ debouncedSearch }}</p>
  </main>
</template>
