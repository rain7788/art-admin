<!-- 近 12 小时请求量曲线：最后一段为当前小时，数据仍在累积，以虚线表示 -->
<template>
  <div ref="chartRef" class="request-trend" @pointermove="handleMove" @pointerleave="hover = -1">
    <template v-if="ready && chart">
      <svg :width="width" :height="height" role="img" aria-label="近 12 小时请求量">
        <defs>
          <linearGradient id="request-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" class="fill-from" />
            <stop offset="1" class="fill-to" />
          </linearGradient>
        </defs>
        <line
          v-for="tick in chart.ticks"
          :key="`grid-${tick.value}`"
          class="grid-line"
          x1="0"
          :x2="width"
          :y1="tick.y"
          :y2="tick.y"
        />
        <g :class="{ 'is-revealing': !revealed }" @animationend="revealed = true">
          <path :d="chart.area" fill="url(#request-trend-fill)" />
          <path :d="chart.line" class="curve" />
          <path :d="chart.tail" class="curve is-tail" />
        </g>
        <template v-if="active">
          <line
            class="cross-line"
            :x1="active.x"
            :x2="active.x"
            y1="0"
            :y2="height - 30 * uiScale"
          />
          <circle class="dot" :cx="active.x" :cy="active.y" :r="5 * uiScale" />
        </template>
        <circle class="dot is-now" :cx="chart.now.x" :cy="chart.now.y" :r="5 * uiScale" />
        <text
          v-for="tick in chart.ticks"
          :key="`tick-${tick.value}`"
          class="tick"
          :x="32 * uiScale"
          :y="tick.y - 7 * uiScale"
        >
          {{ tick.value }}
        </text>
        <text
          v-for="(point, i) in chart.points"
          v-show="i > 0 && (width > 760 * uiScale || i % 3 === 2)"
          :key="point.hour"
          class="tick"
          text-anchor="middle"
          :x="point.x"
          :y="height - 9 * uiScale"
        >
          {{ i === chart.points.length - 1 ? '现在' : `${point.hour}:00` }}
        </text>
      </svg>
      <div v-if="active" class="tip" :style="tipStyle">
        <b>{{ active.count }}</b> 次请求
        <span>{{ active.hour }}:00{{ active === chart.now ? '（进行中）' : '' }}</span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { useUiScale } from '@/hooks/core/useUiScale'

  defineOptions({ name: 'RequestTrend' })

  export interface HourlyCount {
    hour: string
    count: number
  }

  interface Point extends HourlyCount {
    x: number
    y: number
  }

  const props = defineProps<{
    /** 按时间升序排列的每小时请求量 */
    data: HourlyCount[]
    /** 数据是否就绪，就绪前只保留高度 */
    ready: boolean
  }>()

  const uiScale = useUiScale()
  const chartRef = ref<HTMLElement>()
  const { width: measuredWidth } = useElementSize(chartRef)
  // 页面被缓存时元素宽度为 0，保留上次宽度，返回时曲线无需重算
  const width = ref(0)
  watch(measuredWidth, (value) => value && (width.value = value), { flush: 'sync' })

  const height = computed(() => Math.round(232 * uiScale.value))
  /** 右侧为"现在"标签预留的宽度 */
  const tailPadding = computed(() => 56 * uiScale.value)
  const hover = ref(-1)
  /** 入场动画是否已播放，缓存页返回时不重播 */
  const revealed = ref(false)

  // 单调三次插值，保证曲线不越过真实数据点
  const curveBetween = (points: Point[], from: number, to: number): string => {
    const slopes = points.slice(1).map((p, i) => (p.y - points[i].y) / (p.x - points[i].x))
    const tangents = points.map((_, i) => {
      if (i === 0) return slopes[0]
      if (i === points.length - 1) return slopes[i - 1]
      const [prev, next] = [slopes[i - 1], slopes[i]]
      return prev * next <= 0 ? 0 : (2 * prev * next) / (prev + next)
    })
    let path = ''
    for (let i = from; i < to; i++) {
      const [a, b] = [points[i], points[i + 1]]
      const third = (b.x - a.x) / 3
      path += `C${a.x + third},${a.y + tangents[i] * third} ${b.x - third},${b.y - tangents[i + 1] * third} ${b.x},${b.y}`
    }
    return path
  }

  const chart = computed(() => {
    const { data } = props
    if (!width.value || data.length < 3) return null

    const baseline = height.value - 32 * uiScale.value
    const step = Math.max(5, Math.ceil(Math.max(...data.map((d) => d.count)) / 10) * 5)
    const toY = (count: number) => baseline - (count / (step * 2)) * (baseline - 30 * uiScale.value)
    const points: Point[] = data.map((item, i) => ({
      ...item,
      x: (i / (data.length - 1)) * (width.value - tailPadding.value),
      y: toY(item.count)
    }))
    const last = points.length - 1
    const start = `M${points[0].x},${points[0].y}`

    return {
      points,
      now: points[last],
      ticks: [step, step * 2].map((value) => ({ value, y: toY(value) })),
      line: start + curveBetween(points, 0, last - 1),
      tail: `M${points[last - 1].x},${points[last - 1].y}` + curveBetween(points, last - 1, last),
      area: `${start}${curveBetween(points, 0, last)}L${points[last].x},${baseline}L0,${baseline}Z`
    }
  })

  const active = computed(() => chart.value?.points[hover.value])

  // 提示框按横向位置比例偏移，靠近左右边缘时不会被裁切
  const tipStyle = computed(() => {
    if (!active.value) return undefined
    const { x, y } = active.value
    return {
      left: `${x}px`,
      top: `${y}px`,
      transform: `translate(${(-x / width.value) * 100}%, calc(-100% - ${14 * uiScale.value}px))`
    }
  })

  const handleMove = (event: PointerEvent) => {
    if (!chartRef.value) return
    const last = props.data.length - 1
    const x = event.clientX - chartRef.value.getBoundingClientRect().left
    const index = Math.round((x / (width.value - tailPadding.value)) * last)
    hover.value = Math.min(last, Math.max(0, index))
  }
</script>

<style lang="scss" scoped>
  .request-trend {
    position: relative;
    height: 232px;

    svg {
      display: block;
    }
  }

  .fill-from {
    stop-color: var(--trend-fill, #2dd4bf);
    stop-opacity: 0.42;
  }

  .fill-to {
    stop-color: var(--trend-fill, #2dd4bf);
    stop-opacity: 0.03;
  }

  .grid-line {
    stroke: var(--trend-grid, rgb(220 245 238 / 9%));
  }

  .cross-line {
    stroke: var(--trend-cross, rgb(220 245 238 / 34%));
  }

  .tick {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    fill: var(--trend-tick, #9fc1ba);
  }

  .curve {
    filter: drop-shadow(0 0 7px var(--trend-glow, rgb(45 212 191 / 75%)));
    fill: none;
    stroke: var(--trend-line, #5eead4);
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 2.5;

    &.is-tail {
      stroke-dasharray: 2 6;
    }
  }

  .dot {
    fill: var(--trend-dot, #8ff3e2);
    stroke: var(--trend-dot-ring, #06191a);
    stroke-width: 2;

    &.is-now {
      animation: trend-now 2.4s ease-in-out infinite;
    }
  }

  .is-revealing {
    animation: trend-reveal 1s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .tip {
    position: absolute;
    z-index: 2;
    padding: 9px 14px;
    font-size: 14px;
    color: #26403b;
    white-space: nowrap;
    pointer-events: none;
    background: #fff;
    border-radius: 9px;

    b {
      font-size: 18px;
      color: #101718;
    }

    span {
      margin-left: 6px;
      color: #64756f;
    }
  }

  @keyframes trend-reveal {
    from {
      clip-path: inset(0 100% 0 0);
    }

    to {
      clip-path: inset(0 0 0 0);
    }
  }

  @keyframes trend-now {
    50% {
      opacity: 0.55;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .is-revealing,
    .dot.is-now {
      animation: none;
    }
  }
</style>
