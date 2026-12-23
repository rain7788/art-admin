<!-- 内容区顶部的星空：整个管理端共用一块画布，切换页面时轻轻加速，飞向新的方位 -->
<template>
  <div class="page-light" aria-hidden="true" :style="fallbackStyle">
    <ArtStarfield ref="skyRef" :scene="scene" :count="COUNT" />
  </div>
</template>

<script setup lang="ts">
  import ArtStarfield from '@/components/core/effects/art-starfield/index.vue'
  import { useSkyStage } from '@/hooks/core/useSky'
  import { useUiScale } from '@/hooks/core/useUiScale'
  import type { SkyScene } from '@/utils/ui/starfield'

  defineOptions({ name: 'ArtPageLight' })

  /** 列表页标题区的总高度，与样式 .obs-list-head 对应（设计稿像素） */
  const LIST_HEIGHT = 176
  const LIST_HEIGHT_NARROW = 104
  const COUNT = 1500
  /** 进入系统时承接登录页的加速，切换页面时只轻轻推一下 */
  const ENTER_SPEED = 8
  const TURN_SPEED = 2.4

  const route = useRoute()
  const uiScale = useUiScale()
  const { width } = useWindowSize()
  const skyRef = ref<InstanceType<typeof ArtStarfield>>()
  const { scene: declared, onPulse } = useSkyStage()

  /** 由路径得到稳定的 0 ~ 1，每个页面朝向不同的方位 */
  const seed = computed(() => {
    let hash = 7
    for (const char of route.path) hash = (hash * 31 + char.charCodeAt(0)) % 9973
    return hash / 9973
  })

  const listScene = computed<SkyScene>(() => {
    // 小屏上标题和按钮占满整行，整条都安静下来
    const narrow = width.value <= 800
    return {
      height: (narrow ? LIST_HEIGHT_NARROW : LIST_HEIGHT) * uiScale.value,
      speed: 0.3,
      density: 1,
      nebula: 1,
      origin: [0.5 + seed.value * 0.4, 0.42 + seed.value * 0.16],
      quiet: narrow ? [1.6, 0.4] : [0.34, 0.16],
      fade: 84 * uiScale.value
    }
  })

  // 不支持滚动时间线的浏览器由脚本跟随滚动
  const fallbackStyle = ref<{ transform: string }>()
  if (!CSS.supports('scroll-timeline: --a block'))
    useEventListener(
      document,
      'scroll',
      ({ target }) => {
        if (target instanceof HTMLElement && target.id === 'app-content')
          fallbackStyle.value = { transform: `translateY(${-target.scrollTop}px)` }
      },
      { capture: true, passive: true }
    )

  const scene = computed(() => declared.value ?? listScene.value)
  onPulse((pulse) => skyRef.value?.pulse(pulse))
  onMounted(() => skyRef.value?.jump(ENTER_SPEED))
  watch(
    () => route.path,
    () => skyRef.value?.jump(TURN_SPEED)
  )
</script>

<style lang="scss" scoped>
  .page-light {
    position: absolute;
    inset: 0 0 auto;
    z-index: 0;
    height: 560px;
    pointer-events: none;
    animation: page-light-scroll linear both;
    animation-timeline: --app-scroll;
    animation-range: 0 560px;
  }

  @keyframes page-light-scroll {
    to {
      transform: translateY(-560px);
    }
  }

  // 小屏由整页滚动，顶栏占据独立空间
  @media (width <= 800px) {
    .page-light {
      top: var(--art-header-height);
      animation: none;
    }
  }

  @supports not (scroll-timeline: --a block) {
    .page-light {
      animation: none;
    }
  }
</style>
