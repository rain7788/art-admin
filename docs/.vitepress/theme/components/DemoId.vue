<!-- 雪花 ID 演示：位数与 SnowflakeIdGenerator 一致（WorkerId 6 位、序号 10 位） -->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { HomeLocaleContent } from '../data/homeContent'

defineProps<{ content: HomeLocaleContent['infra']['id'] }>()

const WORKER_BITS = 6
const SEQ_BITS = 10
/** Yitter.IdGenerator 默认基准时间与序号起点 */
const BASE_TIME = Date.UTC(2020, 1, 20, 2, 2, 20, 20)
const MIN_SEQ = 5

const time = ref(0)
const worker = ref(17)
const seq = ref(MIN_SEQ)

const generate = () => {
  const now = Date.now()
  seq.value = now === time.value ? seq.value + 1 : MIN_SEQ
  time.value = now
  worker.value = (worker.value + 1) % (1 << WORKER_BITS)
}
onMounted(generate)

const id = computed(() =>
  time.value
    ? (BigInt(time.value - BASE_TIME) << BigInt(WORKER_BITS + SEQ_BITS)) +
      BigInt(worker.value << SEQ_BITS) +
      BigInt(seq.value)
    : 0n,
)
const clock = computed(() => {
  if (!time.value) return ''
  const d = new Date(time.value)
  const pad = (n: number, l = 2) => String(n).padStart(l, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
})
</script>

<template>
  <div>
    <output>{{ time ? id.toString() : '\u00a0' }}</output>
    <div class="parts" aria-hidden="true"><i class="time" /><i class="worker" /><i class="seq" /></div>
    <dl>
      <div class="time">
        <dt>{{ content.time }}</dt>
        <dd>{{ clock }}</dd>
      </div>
      <div class="worker">
        <dt>WorkerId</dt>
        <dd>{{ worker }}</dd>
      </div>
      <div class="seq">
        <dt>{{ content.seq }}</dt>
        <dd>{{ seq }}</dd>
      </div>
    </dl>
    <button type="button" class="lp-chip" @click="generate">{{ content.action }}</button>
  </div>
</template>

<style scoped>
output {
  display: block;
  font-size: 1.5rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--lp-text-1);
}

/* 三段的宽度按实际位数，时间段占绝大部分 */
.parts {
  display: grid;
  grid-template-columns: 48fr 6fr 10fr;
  gap: 3px;
  margin: 1rem 0;
}

.parts i {
  height: 0.5rem;
  background: currentcolor;
}

.time {
  color: var(--lp-accent);
}

.worker {
  color: var(--lp-sky);
}

.seq {
  color: var(--lp-violet);
}

dl {
  display: flex;
  gap: 1.25rem;
  margin: 0 0 1rem;
  font-size: 0.875rem;
  line-height: 1.5;
}

dt {
  white-space: nowrap;
}

dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
  color: var(--lp-text-2);
}
</style>
