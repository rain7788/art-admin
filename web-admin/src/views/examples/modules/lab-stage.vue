<!-- 实验台首屏：标题、关键读数和坐标轴；背后的星空和曲线由常驻画布绘制，曲线就是后端的真实状态 -->
<template>
  <section ref="stageRef" class="lab-stage">
    <header>
      <h1>{{ title }}</h1>
      <p>{{ desc }}</p>
    </header>
    <div class="lab-figure"><slot name="figure" /></div>
    <div class="lab-axis">
      <span v-for="tick in ticks" :key="tick.label" :style="tickStyle(tick.x)">{{
        tick.label
      }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { useSky } from '@/hooks/core/useSky'
  import type { SkyScene } from '@/utils/ui/starfield'

  defineOptions({ name: 'LabStage' })

  const props = defineProps<{
    title: string
    desc: string
    /** 曲线的形状 */
    at: NonNullable<SkyScene['at']>
    /** 坐标轴刻度，x 为 0 ~ 1 */
    ticks: { x: number; label: string }[]
  }>()

  const stageRef = ref<HTMLElement>()
  const { height: measured } = useElementSize(stageRef, undefined, { box: 'border-box' })
  // 页面被缓存时高度为 0，保留上次的值
  const height = ref(400)
  watch(measured, (value) => value && (height.value = value))

  const { pulse } = useSky(() => ({
    height: height.value,
    speed: 0.36,
    origin: [0.62, 0.34],
    quiet: [0.4, 0.06],
    fade: height.value * 0.34,
    rate: 14,
    at: props.at
  }))

  // 首尾刻度贴边对齐，不被裁切
  const tickStyle = (x: number) => ({ left: `${x * 100}%`, transform: `translateX(${-x * 100}%)` })

  defineExpose({ pulse })
</script>

<style lang="scss" scoped>
  .lab-stage {
    position: relative;
    height: 420px;
    padding: calc(var(--art-header-height) + 26px) 32px 0;
    margin-top: calc(var(--art-header-height) * -1);
    margin-bottom: 38px;

    header {
      max-width: 560px;
    }

    h1 {
      margin: 0;
      font-size: 44px;
      font-weight: 620;
      line-height: 1.18;
      color: var(--art-gray-900);
      letter-spacing: -0.035em;
    }

    p {
      margin: 12px 0 0;
      font-size: 16px;
      line-height: 1.65;
      color: var(--art-gray-600);
      text-wrap: pretty;
    }
  }

  .lab-figure {
    position: absolute;
    top: calc(var(--art-header-height) + 20px);
    right: 32px;
    text-align: right;

    :slotted(b) {
      display: block;
      font-size: 60px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
      color: var(--art-gray-900);
      letter-spacing: -0.035em;
    }

    :slotted(span) {
      font-size: 15px;
      color: var(--art-gray-600);
    }
  }

  .lab-axis {
    position: absolute;
    top: 100%;
    right: 32px;
    left: 32px;
    height: 38px;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    line-height: 38px;
    color: var(--art-gray-500);

    span {
      position: absolute;
      white-space: nowrap;
    }
  }

  @media (width <= 800px) {
    .lab-stage {
      height: 440px;
      padding: 24px 18px 0;
      margin-top: 0;

      h1 {
        font-size: 30px;
      }
    }

    .lab-figure {
      top: 158px;
      right: auto;
      left: 18px;
      text-align: left;

      :slotted(b) {
        font-size: 44px;
      }
    }

    .lab-axis {
      right: 18px;
      left: 18px;
    }
  }
</style>
