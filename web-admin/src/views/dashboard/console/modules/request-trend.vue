<!-- 近 12 小时请求量：曲线本身画在星空画布上，这里负责取样、标注、时间轴和悬停读数 -->
<template>
  <div ref="chartRef" class="request-trend">
    <div class="plot" @pointermove="handleMove" @pointerleave="hover = -1">
      <template v-if="ready && points">
        <i v-if="active" class="cursor" :style="{ left: percent(active.x) }" />
        <div v-if="!active && peak && width > 640" class="mark" :style="markStyle(peak)">
          <b>{{ peak.count.toLocaleString() }}</b> {{ peak.hour }}:00 最高
        </div>
        <Transition name="landed">
          <span
            v-if="landed && !active"
            :key="landed.id"
            class="landed"
            :class="{ 'is-bad': landed.bad, 'is-lifted': peak && peak.x > 0.66 }"
          >
            {{ landed.label }}
          </span>
        </Transition>
        <div v-if="active" class="mark is-active" :style="markStyle(active)">
          <b>{{ active.count.toLocaleString() }}</b>
          {{ active === points[points.length - 1] ? '本小时至今' : `${active.hour}:00` }}
        </div>
      </template>
    </div>
    <div class="axis">
      <template v-if="ready && points">
        <span
          v-for="(point, i) in points"
          v-show="
            i > 0 && i < points.length - (width > 1100 ? 1 : 2) && (width > 760 || i % 3 === 2)
          "
          :key="point.hour"
          :style="{ left: percent(point.x) }"
          >{{ point.hour }}:00</span
        >
        <span class="is-now">现在</span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'RequestTrend' })

  export interface HourlyCount {
    hour: string
    count: number
  }

  interface Point extends HourlyCount {
    /** 0 ~ 1 */
    x: number
    /** 曲线高度占首屏的比例 */
    level: number
  }

  const props = defineProps<{
    /** 按时间升序排列的每小时请求量 */
    data: HourlyCount[]
    /** 数据是否就绪，就绪前只保留高度 */
    ready: boolean
    /** 刚刚到达的请求 */
    landed?: { id: number; label: string; bad: boolean } | null
  }>()

  /** 从左到右等距的曲线高度 */
  const emit = defineEmits<{ shape: [levels: number[]] }>()

  const SAMPLE_COUNT = 256
  /** 峰值的高度；上方留给标题 */
  const PEAK_LEVEL = 0.6
  const BASE_LEVEL = 0.05

  const chartRef = ref<HTMLElement>()
  const { width } = useElementSize(chartRef)
  const hover = ref(-1)

  const points = computed<Point[] | null>(() => {
    const { data } = props
    if (data.length < 3) return null
    const max = Math.max(1, ...data.map((item) => item.count))
    return data.map((item, i) => ({
      ...item,
      x: i / (data.length - 1),
      level: BASE_LEVEL + (item.count / max) * (PEAK_LEVEL - BASE_LEVEL)
    }))
  })

  /** 单调三次插值，保证曲线不越过真实数据点 */
  const sampleCurve = (list: Point[]): number[] => {
    const step = list[1].x - list[0].x
    const slopes = list.slice(1).map((p, i) => (p.level - list[i].level) / step)
    const tangents = list.map((_, i) => {
      if (i === 0) return slopes[0]
      if (i === list.length - 1) return slopes[i - 1]
      const [prev, next] = [slopes[i - 1], slopes[i]]
      return prev * next <= 0 ? 0 : (2 * prev * next) / (prev + next)
    })
    return Array.from({ length: SAMPLE_COUNT }, (_, n) => {
      const position = (n / (SAMPLE_COUNT - 1)) * (list.length - 1)
      const i = Math.min(list.length - 2, Math.floor(position))
      const t = position - i
      return (
        (2 * t ** 3 - 3 * t ** 2 + 1) * list[i].level +
        (t ** 3 - 2 * t ** 2 + t) * step * tangents[i] +
        (3 * t ** 2 - 2 * t ** 3) * list[i + 1].level +
        (t ** 3 - t ** 2) * step * tangents[i + 1]
      )
    })
  }

  watch(points, (list) => list && emit('shape', sampleCurve(list)), { immediate: true })

  const active = computed(() => points.value?.[hover.value])
  const peak = computed(() => {
    const list = points.value?.slice(0, -1)
    if (!list) return null
    const top = list.reduce((a, b) => (b.count > a.count ? b : a))
    return top.count ? top : null
  })

  const percent = (value: number) => `${value * 100}%`
  // 按横向位置比例偏移，靠近左右边缘时不会被裁切
  const markStyle = ({ x, level }: Point) => ({
    left: percent(x),
    bottom: percent(level),
    transform: `translateX(${-x * 100}%)`
  })

  const handleMove = (event: PointerEvent) => {
    const list = points.value
    if (!list) return
    const { left, width: full } = (event.currentTarget as HTMLElement).getBoundingClientRect()
    hover.value = Math.round(((event.clientX - left) / full) * (list.length - 1))
  }
</script>

<style lang="scss" scoped>
  .request-trend {
    position: relative;
    height: 100%;
  }

  .plot {
    position: absolute;
    inset: 0;
  }

  .cursor {
    position: absolute;
    top: 36%;
    bottom: 0;
    width: 1px;
    background: linear-gradient(transparent, currentcolor 40%);
    opacity: 0.55;
  }

  .mark {
    position: absolute;
    padding: 0 14px 12px;
    font-size: 13px;
    line-height: 1.3;
    color: var(--light-dim);
    white-space: nowrap;
    pointer-events: none;

    b {
      margin-right: 6px;
      font-size: 18px;
      font-weight: 620;
      font-variant-numeric: tabular-nums;
      color: var(--light-ink);
      letter-spacing: -0.02em;
    }

    &.is-active b {
      font-size: 22px;
    }
  }

  // 刚到达的请求：停在右上方，一条接一条
  .landed {
    position: absolute;
    right: 32px;
    bottom: 64%;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--light-dim);
    white-space: nowrap;
    pointer-events: none;

    &.is-bad {
      color: var(--art-danger);
    }

    // 峰值就在右侧时让到它的标注上方
    &.is-lifted {
      bottom: calc(60% + 32px);
    }
  }

  .landed-enter-active,
  .landed-leave-active {
    transition:
      opacity 0.28s ease,
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .landed-enter-from {
    opacity: 0;
    transform: translateY(8px);
  }

  .landed-leave-to {
    opacity: 0;
    transform: translateY(-8px);
  }

  .axis {
    position: absolute;
    top: 100%;
    right: 0;
    left: 0;
    height: 38px;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    line-height: 38px;
    color: var(--art-gray-500);

    span {
      position: absolute;
      transform: translateX(-50%);
    }

    .is-now {
      right: 32px;
      color: var(--art-gray-800);
      transform: none;
    }
  }

  @media (width <= 640px) {
    .axis .is-now,
    .landed {
      right: 18px;
    }
  }
</style>
