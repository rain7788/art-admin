<!-- 分布式锁演示：SETNX 抢锁、每 timeout/3 续期、宕机后等待到期，规则与 RedisLocker 一致 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'
import type { SkyPoint, SkyScene } from '../utils/starfield'
import HomeSky from './HomeSky.vue'

const props = defineProps<{ content: HomeLocaleContent['infra']['lock'] }>()

const TIMEOUT = 30
const SPEED = 6
const PODS = ['Pod A', 'Pod B', 'Pod C']

const rootRef = ref<HTMLElement>()
const state = reactive({
  holder: 0,
  ttl: TIMEOUT,
  /** 距下次续期 */
  renew: TIMEOUT / 3,
  /** 持有者剩余工作时间 */
  work: 44,
  /** 宕机实例，-1 为没有 */
  down: -1,
  recover: 0,
})
const lines = ref<Array<{ id: number; text: string }>>([])
let seq = 0
const log = (key: keyof typeof props.content.log, pod = 0) => {
  lines.value = [
    { id: ++seq, text: props.content.log[key].replace('{pod}', PODS[pod]) },
    ...lines.value,
  ].slice(0, 3)
}
log('acquire', 0)

const crashed = computed(() => state.down === state.holder)

const acquire = () => {
  const from = state.holder
  do state.holder = (state.holder + 1) % PODS.length
  while (state.holder === state.down && state.holder !== from)
  state.ttl = TIMEOUT
  state.renew = TIMEOUT / 3
  state.work = 34 + Math.random() * 26
  log('acquire', state.holder)
}

const crash = () => {
  if (crashed.value) return
  state.down = state.holder
  state.recover = 0
  log('crash', state.down)
}

/** 画面展示最近几秒 */
const SPAN = 9
const STEP = 0.05
let samples: Array<{ level: number; heat: number }> = []
let elapsed = 0
const record = (real: number) => {
  elapsed += real
  while (elapsed >= STEP) {
    elapsed -= STEP
    samples.push({
      level: 0.05 + (Math.max(0, state.ttl) / TIMEOUT) * 0.72,
      heat: crashed.value ? 1 : 0.2 + (state.holder / 2) * 0.32,
    })
  }
  if (samples.length > SPAN / STEP + 2) samples = samples.slice(-SPAN / STEP - 2)
}
// 横轴是时间，最右侧为现在；颜色区分实例，宕机后转为暖色
const at = (x: number): SkyPoint => {
  const sample = samples[samples.length - 1 - Math.round(((1 - x) * SPAN) / STEP)]
  return sample ? sample : { level: 0.05, heat: 0.2 }
}

useFrame(rootRef, (real) => {
  record(real)
  const dt = real * SPEED
  state.ttl -= dt
  if (crashed.value) {
    if (state.ttl > 0) return
    log('expire')
    state.recover = 40
    acquire()
    return
  }
  if (state.down >= 0 && (state.recover -= dt) <= 0) state.down = -1
  state.work -= dt
  if (state.work <= 0) {
    log('release', state.holder)
    acquire()
    return
  }
  state.renew -= dt
  if (state.renew <= 0) {
    state.renew += TIMEOUT / 3
    state.ttl = TIMEOUT
    log('renew', state.holder)
  }
})

const scene: SkyScene = { at, rate: 24, speed: 0.3, nebula: 0, origin: [0.6, 0.1], fade: 24 }
</script>

<template>
  <div ref="rootRef" class="demo">
    <ul class="pods">
      <li
        v-for="(pod, i) in PODS"
        :key="pod"
        :class="{ 'is-on': i === state.holder, 'is-down': i === state.down }"
      >
        <span>{{ pod }}</span>
        <em>{{
          i === state.down ? content.down : i === state.holder ? content.holding : content.waiting
        }}</em>
      </li>
    </ul>
    <div class="scope"><HomeSky :scene="scene" :count="300" /></div>
    <div class="ttl">
      <code>lock:order:1001</code>
      <output>{{ Math.max(0, state.ttl).toFixed(1) }} s</output>
    </div>
    <ul class="lines">
      <li v-for="line in lines" :key="line.id">{{ line.text }}</li>
    </ul>
    <footer>
      <button type="button" class="lp-chip" :disabled="crashed" @click="crash">
        {{ crashed ? content.crashed : content.crash }}
      </button>
      <small>{{ content.speed }}</small>
    </footer>
  </div>
</template>

<style scoped>
.pods {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}

.pods li {
  padding: 0.75rem 0;
  font-size: 1rem;
  line-height: 1.6;
  color: var(--lp-text-3);
  transition: color 0.3s ease;
}

.pods em {
  display: block;
  font-size: 0.875rem;
  font-style: normal;
}

.pods .is-on {
  color: var(--lp-text-1);
}

.pods .is-on em {
  color: var(--lp-accent);
}

.pods .is-down em {
  color: var(--lp-danger);
}

.ttl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.75rem;
  align-items: baseline;
  padding: 0.875rem 0 0;
}

.ttl code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  color: var(--lp-text-3);
}

.ttl output {
  font-size: 2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  color: var(--lp-text-1);
}

.scope {
  position: relative;
  height: 12rem;
  margin-top: 0.5rem;
}

.lines {
  height: 5.25rem;
  margin-top: 1.25rem;
  overflow: hidden;
  font-size: 0.9375rem;
  line-height: 1.75rem;
  color: var(--lp-text-3);
}

.lines li:first-child {
  color: var(--lp-text-2);
}

footer {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-top: 1.25rem;
}

small {
  font-size: 0.875rem;
  color: var(--lp-text-3);
}
</style>
