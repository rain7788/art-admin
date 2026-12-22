<!-- 分布式锁演示：SETNX 抢锁、每 timeout/3 续期、宕机后等待到期，规则与 RedisLocker 一致 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'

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
  renewed: 0,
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

useFrame(rootRef, (real) => {
  const dt = real * SPEED
  state.ttl -= dt
  state.renewed = Math.max(0, state.renewed - real)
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
    state.renewed = 0.5
    log('renew', state.holder)
  }
})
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
    <div class="ttl" :class="{ 'is-down': crashed, 'is-renewed': state.renewed > 0 }">
      <code>lock:order:1001</code>
      <output>{{ Math.max(0, state.ttl).toFixed(1) }} s</output>
      <div class="bar"><i :style="{ transform: `scaleX(${Math.max(0, state.ttl / TIMEOUT)})` }" /></div>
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
  border-top: 2px solid var(--lp-line);
  transition:
    color 0.3s ease,
    border-color 0.3s ease;
}

.pods em {
  display: block;
  font-size: 0.875rem;
  font-style: normal;
}

.pods .is-on {
  color: var(--lp-text-1);
  border-color: var(--lp-accent);
}

.pods .is-on em {
  color: var(--lp-accent);
}

.pods .is-down {
  border-color: var(--lp-danger);
}

.pods .is-down em {
  color: var(--lp-danger);
}

.ttl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.75rem;
  align-items: baseline;
  margin-top: 1rem;
}

.ttl code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  color: var(--lp-text-3);
}

.ttl output {
  font-size: 1.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  color: var(--lp-text-1);
}

.bar {
  grid-column: 1 / -1;
  height: 0.5rem;
  background: var(--lp-tint);
}

.bar i {
  display: block;
  height: 100%;
  background: var(--lp-accent);
  transform-origin: 0 50%;
}

.is-renewed .bar i {
  background: var(--lp-spark);
  box-shadow: 0 0 1.5rem var(--lp-accent);
}

.is-down .bar i {
  background: var(--lp-danger);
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
