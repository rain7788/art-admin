<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'

defineProps<{ content: HomeLocaleContent['infra']['queue'] }>()

const LIMIT = 24
const rootRef = ref<HTMLElement>()
const queue = reactive<number[]>([])
let next = 0
let wait = 0
let idle = 0
const push = (n: number) => {
  for (let i = 0; i < n && queue.length < LIMIT; i++) queue.unshift(next++)
}
push(10)

useFrame(rootRef, (dt) => {
  wait += dt
  if (wait > 0.42) {
    wait = 0
    if (queue.length) queue.pop()
  }
  idle = queue.length ? 0 : idle + dt
  if (idle > 2) push(12)
})
</script>

<template>
  <div ref="rootRef">
    <TransitionGroup tag="div" name="cell" class="cells">
      <i v-for="id in queue" :key="id" />
    </TransitionGroup>
    <footer>
      <button type="button" class="lp-chip" @click="push(8)">{{ content.action }}</button>
      <span
        >{{ content.length }} <strong>{{ queue.length }}</strong></span
      >
    </footer>
  </div>
</template>

<style scoped>
.cells {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 0.25rem;
  height: 4.25rem;
  align-content: start;
}

.cells i {
  height: 2rem;
  background: var(--lp-tint-strong);
}

.cells i:last-child {
  background: var(--lp-accent);
}

.cell-move,
.cell-enter-active {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease;
}

.cell-enter-from {
  opacity: 0;
}

.cell-leave-active {
  display: none;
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
