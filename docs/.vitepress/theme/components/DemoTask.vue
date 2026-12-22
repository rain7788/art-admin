<!-- 时段取自 TaskConfiguration：日志清理 allowedHours [2, 3]，令牌清理 [3, 4] -->
<script setup lang="ts">
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['infra']['task'] }>()
const HOURS = [
  [2, 3],
  [3, 4],
]
</script>

<template>
  <div class="task">
    <div v-for="(hours, i) in HOURS" :key="i">
      <p>{{ content.items[i] }}</p>
      <div class="day" aria-hidden="true">
        <i v-for="h in 24" :key="h" :class="{ 'is-on': hours.includes(h - 1) }" />
      </div>
    </div>
    <div class="scale">
      <span v-for="h in [0, 6, 12, 18]" :key="h">{{ h }}:00</span>
    </div>
  </div>
</template>

<style scoped>
.task p {
  margin: 0 0 0.375rem;
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--lp-text-2);
}

.day {
  display: grid;
  grid-template-columns: repeat(24, 1fr);
  gap: 2px;
  margin-bottom: 1rem;
}

.day i {
  height: 1.5rem;
  background: var(--lp-tint);
}

.day .is-on {
  background: var(--lp-accent);
}

.scale {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--lp-text-3);
}
</style>
