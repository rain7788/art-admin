<!-- 延迟队列演示：消息按到期时间向“现在”移动，到点即被取走 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'
import type { SkyPoint, SkyScene } from '../utils/starfield'
import HomeSky from './HomeSky.vue'

defineProps<{ content: HomeLocaleContent['infra']['delay'] }>()

const RANGE = 30
const LANES = 3

interface Message {
  id: number
  lane: number
  left: number
  /** 投递后的秒数，用于升起 */
  age: number
  /** 到点后的淡出进度 */
  done: number
}

const rootRef = ref<HTMLElement>()
const skyRef = ref<InstanceType<typeof HomeSky>>()
const messages = reactive<Message[]>([])
const consumed = ref(0)
let next = 1041

const publish = (seconds: number) => {
  const busy = new Set(messages.filter((m) => Math.abs(m.left - seconds) < 7).map((m) => m.lane))
  const lane = Array.from({ length: LANES }, (_, i) => (i + next) % LANES).find((i) => !busy.has(i))
  if (lane === undefined) return
  messages.push({ id: next++, lane, left: seconds, age: 0, done: 0 })
}
;[4, 11, 19, 26].forEach(publish)

/** 每条消息一个波峰，越接近到期越暖 */
const at = (x: number): SkyPoint => {
  let level = 0
  let warm = 0
  for (const { left, age, done } of messages) {
    const weight = Math.exp(-(((x - left / RANGE - 0.012) / 0.022) ** 2)) * (1 - Math.exp(-age * 5)) * (1 - done)
    level += weight
    warm += weight * (left < 4 ? 1 : left < 9 ? 0.5 + (9 - left) * 0.08 : 0.5 - (left / RANGE) * 0.35)
  }
  return {
    level: 0.05 + 0.6 * (1 - Math.exp(-level)),
    heat: level > 0.02 ? warm / level : 0.3,
  }
}

const waiting = computed(() => messages.filter((m) => !m.done).length)

useFrame(rootRef, (dt) => {
  for (const message of messages) {
    message.age += dt
    if (message.left > 0) message.left = Math.max(0, message.left - dt)
    else {
      if (!message.done) {
        consumed.value++
        skyRef.value?.pulse({ x: 0.01, out: true })
      }
      message.done += dt * 1.6
    }
  }
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].done >= 1) messages.splice(i, 1)
  if (!waiting.value) [8, 16, 25].forEach(publish)
})

const scene: SkyScene = { at, rate: 16, speed: 0.3, nebula: 0, origin: [0.6, 0.1], fade: 24 }
</script>

<template>
  <div ref="rootRef" class="demo">
    <div class="line">
      <HomeSky ref="skyRef" :scene="scene" :count="300" />
      <span
        v-for="m in messages"
        v-show="!m.done"
        :key="m.id"
        class="tag"
        :style="{ left: `${(m.left / RANGE) * 100}%`, top: `${5.5 + m.lane * 1.25}rem` }"
        >{{ Math.ceil(m.left) }} s</span
      >
    </div>
    <div class="axis">
      <span>{{ content.now }}</span>
      <span v-for="s in [10, 20]" :key="s" :style="{ left: `${(s / RANGE) * 100}%` }">{{ s }} s</span>
      <span class="is-end">30 s</span>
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
  height: 16.5rem;
}

.tag {
  position: absolute;
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.375rem;
  color: var(--lp-text-2);
}

.axis {
  position: relative;
  height: 2.25rem;
  font-size: 0.875rem;
  line-height: 2.25rem;
  color: var(--lp-text-3);
}

.axis span {
  position: absolute;
}

.axis .is-end {
  right: 0;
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
