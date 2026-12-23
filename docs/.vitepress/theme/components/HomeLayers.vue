<!-- 请求像一道波依次经过 Api、Core、Infra 到数据库再返回；曲线的台阶对应四个落点，Domain 是共用的底座 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'
import type { SkyPoint, SkyScene } from '../utils/starfield'
import { bump, smooth } from '../utils/ease'
import HomeSky from './HomeSky.vue'

const props = defineProps<{ content: HomeLocaleContent['layers'] }>()

/** 一轮动画的时间点（秒）：去程、查询停顿、返程、间歇 */
const GO = 2.8
const HOLD = 0.6
const BACK = 1.9
const REST = 1
/** 台阶高度，占画面的比例，与样式中的 --level 一致 */
const LEVELS = [0.2, 0.32, 0.44, 0.56]
const HEATS = [0.12, 0.42, 0.62, 0.95]

const stops = computed(() => [
  ...props.content.items,
  { name: props.content.database, text: '', code: 'SELECT … FROM sys_role' },
])

const rootRef = ref<HTMLElement>()
const skyRef = ref<InstanceType<typeof HomeSky>>()
const current = ref(-1)
let time = 0
/** 请求所在的横坐标，-1 为间歇 */
let position = -1

useFrame(rootRef, (dt) => {
  time = (time + dt) % (GO + HOLD + BACK + REST)
  const from = 0.02
  const to = 0.9
  if (time < GO) position = from + (to - from) * smooth(0, GO, time)
  else if (time < GO + HOLD) position = to
  else if (time < GO + HOLD + BACK)
    position = to - (to - from) * smooth(GO + HOLD, GO + HOLD + BACK, time)
  else position = -1
  const next = position < 0 ? -1 : Math.min(3, Math.floor(position * 4))
  if (next === 3 && current.value === 2) skyRef.value?.pulse({ x: to, power: 1.1 })
  current.value = next
})

/** 台阶之间平滑过渡，取相邻两级的混合 */
const blend = (list: number[], x: number) => {
  let value = list[0]
  for (let i = 1; i < 4; i++) value += (list[i] - list[i - 1]) * smooth(i / 4 - 0.028, i / 4 + 0.028, x)
  return value
}
let lift = [0, 0, 0, 0]

const at = (x: number, t: number): SkyPoint => {
  if (x === 0) lift = lift.map((v, i) => v + ((i === current.value ? 1 : 0) - v) * 0.12)
  const wave = position < 0 ? 0 : bump(x, position, 0.03)
  return {
    level: blend(LEVELS, x) + 0.006 * Math.sin(x * 11 + t * 0.6) + blend(lift, x) * 0.02 + wave * 0.055,
    heat: blend(HEATS, x),
  }
}

const scene: SkyScene = { at, rate: 9, speed: 0.36, nebula: 0.7, origin: [0.6, 0.2], fade: 200, fadeTop: 160 }
</script>

<template>
  <section ref="rootRef" class="layers">
    <header class="lp-section">
      <h2>{{ content.title }}</h2>
      <p class="lp-lead">{{ content.lead }}</p>
    </header>

    <div class="wall">
      <HomeSky ref="skyRef" :scene="scene" :count="1100" />
      <ol>
        <li
          v-for="(item, i) in stops"
          :key="item.name"
          :class="{ 'is-on': i === current }"
          :style="{ '--level': LEVELS[i] }"
        >
          <h3>{{ item.name }}</h3>
          <p v-if="item.text">{{ item.text }}</p>
          <code>{{ item.code }}</code>
        </li>
      </ol>
    </div>
    <div class="domain" :class="{ 'is-on': current >= 0 }">
      <h3>{{ content.domain.name }}</h3>
      <p>{{ content.domain.text }}</p>
      <a class="lp-link" :href="content.link.link">{{ content.link.text }}</a>
    </div>
  </section>
</template>

<style scoped>
.wall {
  position: relative;
  height: clamp(34rem, 74svh, 52rem);
  margin-top: 1rem;
}

ol {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  align-items: end;
}

li {
  padding: 0 1.5rem 0 var(--lp-inset);
  margin-bottom: calc((var(--level) + 0.09) * clamp(34rem, 74svh, 52rem) + 1.25rem);
}

li + li {
  padding-left: 1.5rem;
}

h3 {
  font-size: clamp(1.625rem, 2.5vw, 3rem);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.03em;
  color: var(--lp-text-2);
  transition: color 0.35s ease;
}

li p {
  margin: 0.5rem 0 0.625rem;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--lp-text-2);
}

code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  color: var(--lp-text-3);
  transition: color 0.35s ease;
}

.is-on h3 {
  color: var(--lp-text-1);
}

.is-on code {
  color: var(--lp-accent);
}

/* 三层共用的底座：垫在曲线下面 */
.domain {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr);
  align-items: baseline;
  padding: 2rem 0;
  background: var(--lp-raise);
}

.domain > * {
  padding: 0 1.5rem;
}

.domain h3 {
  padding-left: var(--lp-inset);
}

.domain p {
  font-size: 1.0625rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}

@media (max-width: 860px) {
  .wall {
    height: auto;
    padding-top: 17rem;
  }

  .wall :deep(.sky) {
    height: 17rem;
  }

  ol {
    position: static;
    display: block;
  }

  li,
  li + li {
    padding: 1.25rem var(--lp-gutter);
    margin: 0;
    border-bottom: 1px solid var(--lp-line);
  }

  .domain {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.625rem;
  }

  .domain > *,
  .domain h3 {
    padding: 0 var(--lp-gutter);
  }
}
</style>
