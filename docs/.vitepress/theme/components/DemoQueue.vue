<script setup lang="ts">
import { ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'

defineProps<{ content: HomeLocaleContent['infra']['queue'] }>()

const LIMIT = 24
const rootRef = ref<HTMLElement>()
const count = ref(10)
let wait = 0
let idle = 0
const push = (n: number) => (count.value = Math.min(LIMIT, count.value + n))

useFrame(rootRef, (dt) => {
  wait += dt
  if (wait > 0.42) {
    wait = 0
    if (count.value) count.value--
  }
  idle = count.value ? 0 : idle + dt
  if (idle > 2) push(12)
})
</script>

<template>
  <div ref="rootRef">
    <div class="track"><i :style="{ transform: `scaleX(${count / LIMIT})` }" /></div>
    <footer>
      <button type="button" class="lp-chip" @click="push(8)">{{ content.action }}</button>
      <span
        >{{ content.length }} <strong>{{ count }}</strong></span
      >
    </footer>
  </div>
</template>

<style scoped>
/* 一整条，长度就是队列长度；右端是消费者 */
.track {
  height: 2.75rem;
  overflow: hidden;
  background: var(--lp-tint);
}

.track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--lp-bar-from), var(--lp-bar-to));
  transform-origin: 100% 50%;
  transition: transform 0.42s linear;
}

footer {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-top: 1rem;
  font-size: 0.9375rem;
  color: var(--lp-text-3);
}

strong {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--lp-text-1);
}
</style>
