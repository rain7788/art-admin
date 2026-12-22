<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['infra']['log'] }>()
const tables = ref<string[]>([])
onMounted(() => {
  tables.value = Array.from({ length: 5 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    return `logs_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  })
})
</script>

<template>
  <ul>
    <li v-for="(table, i) in tables" :key="table">
      <code>{{ table }}</code>
      <span v-if="!i">{{ content.today }}</span>
    </li>
  </ul>
</template>

<style scoped>
ul {
  height: 11.25rem;
}

li {
  display: flex;
  justify-content: space-between;
  font-size: 0.9375rem;
  line-height: 2.25rem;
  color: var(--lp-text-3);
  border-bottom: 1px solid var(--lp-line);
}

li:first-child {
  color: var(--lp-accent);
}

li:nth-child(4) {
  opacity: 0.6;
}

li:nth-child(5) {
  opacity: 0.35;
}

code {
  font-family: var(--vp-font-family-mono);
}
</style>
