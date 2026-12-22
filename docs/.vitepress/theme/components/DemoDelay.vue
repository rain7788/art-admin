<!-- 延迟队列演示：消息按到期时间向“现在”移动，到点即被取走 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'

defineProps<{ content: HomeLocaleContent['infra']['delay'] }>()

const RANGE = 30
const LANES = 5

interface Message {
  id: number
  lane: number
  left: number
  /** 到点后的淡出进度 */
  done: number
}

const rootRef = ref<HTMLElement>()
const messages = reactive<Message[]>([])
const consumed = ref(0)
let next = 1041

const publish = (seconds: number) => {
  const busy = new Set(messages.filter((m) => Math.abs(m.left - seconds) < 7).map((m) => m.lane))
  const lane = Array.from({ length: LANES }, (_, i) => (i + next) % LANES).find((i) => !busy.has(i))
  if (lane === undefined) return
  messages.push({ id: next++, lane, left: seconds, done: 0 })
}
;[4, 11, 19, 26].forEach(publish)

const waiting = computed(() => messages.filter((m) => !m.done).length)

useFrame(rootRef, (dt) => {
  for (const message of messages) {
    if (message.left > 0) message.left = Math.max(0, message.left - dt)
    else {
      if (!message.done) consumed.value++
      message.done += dt * 1.6
    }
  }
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].done >= 1) messages.splice(i, 1)
  if (!waiting.value) [8, 16, 25].forEach(publish)
})
</script>

<template>
  <div ref="rootRef" class="demo">
    <div class="line" :style="{ '--lanes': LANES }">
      <span class="now">{{ content.now }}</span>
      <span v-for="s in [10, 20, 30]" :key="s" class="tick" :style="{ left: `${(s / RANGE) * 100}%` }"
        >{{ s }} s</span
      >
      <i
        v-for="m in messages"
        :key="m.id"
        :class="{ 'is-done': m.done }"
        :style="{ left: `${(m.left / RANGE) * 100}%`, top: `calc(${m.lane} * 2.25rem + 0.5rem)` }"
      >
        <b>order-{{ m.id }}</b>
        <small v-if="!m.done">{{ Math.ceil(m.left) }} s</small>
      </i>
    </div>
    <footer>
      <button v-for="s in [5, 15, 25]" :key="s" type="button" class="lp-chip" @click="publish(s)">
        {{ content.add.replace('{n}', String(s)) }}
      </button>
      <p>
        {{ content.waitingCount }} <strong>{{ waiting }}</strong> {{ content.consumed }}
        <strong>{{ consumed }}</strong>
      </p>
    </footer>
  </div>
</template>

<style scoped>
.line {
  position: relative;
  height: calc(var(--lanes) * 2.25rem + 3rem);
  margin-right: 7.5rem;
}

.line::before,
.tick::before {
  position: absolute;
  top: 0;
  bottom: 1.75rem;
  left: 0;
  width: 1px;
  content: '';
  background: var(--lp-line);
}

.line::before {
  width: 2px;
  background: var(--lp-accent);
  box-shadow: 0 0 1.25rem var(--lp-accent);
}

.now,
.tick {
  position: absolute;
  bottom: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--lp-text-3);
  white-space: nowrap;
}

.tick {
  top: 0;
  display: flex;
  align-items: flex-end;
}

.now {
  color: var(--lp-accent);
}

i {
  position: absolute;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  height: 1.75rem;
  padding: 0 0.625rem;
  font-style: normal;
  white-space: nowrap;
  background: var(--lp-chip);
  border-left: 2px solid var(--lp-text-3);
}

i b {
  font-family: var(--vp-font-family-mono);
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--lp-text-1);
}

i small {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--lp-text-3);
}

i.is-done {
  color: var(--lp-accent);
  background: var(--lp-tint);
  border-color: var(--lp-accent);
  opacity: 0;
  transform: translateX(-2.5rem);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}

footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-top: 1.25rem;
}

footer p {
  margin-left: auto;
  font-size: 0.9375rem;
  color: var(--lp-text-3);
}

footer strong {
  margin-right: 0.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--lp-text-1);
}

footer strong:last-child {
  margin-right: 0;
}
</style>
