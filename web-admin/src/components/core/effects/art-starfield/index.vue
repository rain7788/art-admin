<!-- 动态星空背景：不可见时自动暂停，减弱动态效果时渲染静态画面，WebGL 不可用时保留渐变底色 -->
<template>
  <canvas ref="canvasRef" class="art-starfield" :class="{ 'is-day': day }" aria-hidden="true" />
</template>

<script setup lang="ts">
  import { Starfield } from '@/utils/ui/starfield'

  defineOptions({ name: 'ArtStarfield' })

  const props = withDefaults(
    defineProps<{
      /** 星体数量（小屏自动减半） */
      count?: number
      /** 当前目标速度，变化时平滑加减速 */
      speed?: number
      /** 入场时的初始速度，用于承接上一页的跃迁 */
      enterSpeed?: number
      /** 星云强度 0-1 */
      nebula?: number
      /** 消失点偏移（以画布高度为单位） */
      origin?: [number, number]
      /** 日间场景，用于浅色主题；切换时需通过 key 重建 */
      day?: boolean
    }>(),
    { count: 2600, speed: 0.55, nebula: 1, origin: () => [0, 0] }
  )

  const canvasRef = ref<HTMLCanvasElement>()
  const reduced = usePreferredReducedMotion()
  const visibility = useDocumentVisibility()
  const inView = useElementVisibility(canvasRef)
  const active = ref(true)
  let field: Starfield | null = null

  const sync = () => {
    if (!field) return
    const running =
      active.value && inView.value && visibility.value === 'visible' && reduced.value !== 'reduce'
    if (running) field.start()
    else {
      field.stop()
      if (reduced.value === 'reduce') field.render(0)
    }
  }

  onMounted(() => {
    try {
      field = new Starfield(canvasRef.value!, {
        count: window.innerWidth < 768 ? Math.round(props.count / 2) : props.count,
        speed: props.speed,
        nebula: props.nebula,
        origin: props.origin,
        day: props.day
      })
      if (props.enterSpeed && reduced.value !== 'reduce') field.jump(props.enterSpeed)
      sync()
    } catch (error) {
      console.warn('[ArtStarfield] 已降级为静态背景', error)
    }
  })

  watch([inView, visibility, reduced, active], sync)
  watch(
    () => props.speed,
    (speed) => field?.setSpeed(speed)
  )
  useResizeObserver(canvasRef, () => field?.resize())
  useEventListener(window, 'pointermove', (e: PointerEvent) => {
    field?.setPointer(
      (e.clientX / window.innerWidth) * 2 - 1,
      1 - (e.clientY / window.innerHeight) * 2
    )
  })
  onActivated(() => {
    active.value = true
    // 缓存页返回时立即补画一帧，避免露出底色
    field?.render(0)
  })
  onDeactivated(() => (active.value = false))
  onBeforeUnmount(() => {
    field?.destroy()
    field = null
  })
</script>

<style scoped>
  .art-starfield {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
    background: radial-gradient(circle at 50% 50%, #0d3a36, #03080a 75%);
  }

  .art-starfield.is-day {
    background: linear-gradient(0deg, #f4fbfa, #dbf4f6);
  }
</style>
