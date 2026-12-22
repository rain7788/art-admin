<script setup lang="ts">
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['hero'] }>()
const emit = defineEmits<{ boost: [active: boolean] }>()
</script>

<template>
  <div class="actions">
    <a
      class="lp-btn lp-btn-main"
      :href="content.demo.link"
      target="_blank"
      rel="noopener noreferrer"
      @pointerenter="emit('boost', true)"
      @pointerleave="emit('boost', false)"
    >
      {{ content.demo.text }}
    </a>
    <a class="lp-btn" :href="content.start.link">{{ content.start.text }}</a>
  </div>
  <p class="actions-note">{{ content.note }}</p>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: center;
}

.actions-note {
  margin: 1.125rem 0 0;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--lp-text-3);
  text-wrap: balance;
}
</style>
