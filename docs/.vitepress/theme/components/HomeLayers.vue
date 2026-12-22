<!-- 请求依次经过 Api、Core、Infra 到数据库再返回，Domain 作为三层共用的底座 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'
import { useFrame } from '../composables/useInView'

defineProps<{ content: HomeLocaleContent['layers'] }>()

/** 一轮动画的时间点（秒）：去程、查询停顿、返程、间歇 */
const GO = 2.6
const HOLD = 0.5
const BACK = 1.7
const REST = 1

const rootRef = ref<HTMLElement>()
const time = ref(0)
useFrame(rootRef, (dt) => (time.value = (time.value + dt) % (GO + HOLD + BACK + REST)))

const ease = (t: number) => t * t * (3 - 2 * t)
const returning = computed(() => time.value > GO + HOLD)
const at = computed(() => {
  const t = time.value
  if (t < GO) return ease(t / GO)
  if (t < GO + HOLD) return 1
  if (t < GO + HOLD + BACK) return 1 - ease((t - GO - HOLD) / BACK)
  return 0
})
const resting = computed(() => time.value > GO + HOLD + BACK)
const current = computed(() =>
  resting.value ? -1 : at.value > 0.985 ? 3 : Math.min(2, Math.floor(at.value * 3)),
)
</script>

<template>
  <section ref="rootRef" class="lp-section layers">
    <header>
      <h2>{{ content.title }}</h2>
      <p class="lp-lead">{{ content.lead }}</p>
    </header>

    <div class="flow">
      <div class="ends" aria-hidden="true">
        <code>POST /admin/system/role/list</code>
        <code :class="{ 'is-on': current === 3 }">{{ content.database }}</code>
      </div>
      <div class="track" aria-hidden="true">
        <i :class="{ 'is-back': returning, 'is-rest': resting }" :style="{ '--at': at }" />
      </div>
      <ol>
        <li v-for="(item, i) in content.items" :key="item.name" :class="{ 'is-on': i === current }">
          <h3>{{ item.name }}</h3>
          <p>{{ item.text }}</p>
          <code>{{ item.code }}</code>
        </li>
      </ol>
      <div class="domain" :class="{ 'is-on': current >= 0 }">
        <h3>{{ content.domain.name }}</h3>
        <p>{{ content.domain.text }}</p>
        <code>{{ content.domain.code }}</code>
      </div>
    </div>
    <a class="lp-link" :href="content.link.link">{{ content.link.text }}</a>
  </section>
</template>

<style scoped>
.flow {
  margin: 4rem 0 2rem;
}

.ends {
  display: flex;
  justify-content: space-between;
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  color: var(--lp-text-3);
}

.ends code {
  transition: color 0.3s ease;
}

.ends .is-on {
  color: var(--lp-accent);
}

.track {
  position: relative;
  height: 1px;
  margin-top: 1rem;
  background: var(--lp-line-strong);
}

/* 光点与拖尾 */
.track i {
  position: absolute;
  top: -1px;
  left: calc(var(--at) * 100%);
  width: 0;
  height: 3px;
  transition: opacity 0.4s ease;
}

.track i::before {
  position: absolute;
  top: 0;
  right: 0;
  width: min(16rem, calc(var(--at) * 90vw));
  height: 3px;
  content: '';
  background: linear-gradient(90deg, transparent, var(--lp-accent));
}

.track i.is-back::before {
  right: auto;
  left: 0;
  width: min(16rem, calc((1 - var(--at)) * 90vw));
  background: linear-gradient(270deg, transparent, var(--lp-accent));
}

.track i::after {
  position: absolute;
  top: -4px;
  left: -5px;
  width: 11px;
  height: 11px;
  content: '';
  background: var(--lp-spark);
  border-radius: 50%;
  box-shadow:
    0 0 0.75rem var(--lp-accent),
    0 0 2.5rem var(--lp-accent);
}

.track i.is-rest {
  opacity: 0;
}

.flow ol {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}

.flow li {
  padding: 2.25rem 2rem 2.75rem;
  border-left: 1px solid var(--lp-line);
}

.flow li:first-child {
  padding-left: 0;
  border-left: 0;
}

.flow h3 {
  font-size: clamp(1.5rem, 2.1vw, 2.375rem);
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--lp-text-2);
  transition: color 0.35s ease;
}

.flow .is-on h3 {
  color: var(--lp-text-1);
}

.flow p {
  margin: 0.625rem 0 1rem;
  font-size: 1rem;
  line-height: 1.7;
  color: var(--lp-text-2);
}

.flow li code,
.domain code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.875rem;
  color: var(--lp-text-3);
  transition: color 0.35s ease;
}

.flow .is-on code {
  color: var(--lp-accent);
}

.domain {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  align-items: baseline;
  padding: 1.75rem 0;
  border-top: 1px solid var(--lp-line-strong);
  border-bottom: 1px solid var(--lp-line-strong);
}

.domain p {
  padding: 0 2rem;
  margin: 0;
}

.domain code {
  padding-left: 2rem;
}

@media (max-width: 860px) {
  .flow {
    margin-top: 2.5rem;
  }

  .flow ol,
  .domain {
    grid-template-columns: minmax(0, 1fr);
  }

  .flow li,
  .flow li:first-child {
    padding: 1.5rem 0;
    border-left: 0;
  }

  .flow li + li {
    border-top: 1px solid var(--lp-line);
  }

  .domain p,
  .domain code {
    padding: 0;
  }

  .domain p {
    margin: 0.625rem 0 1rem;
  }
}
</style>
