<!-- 星空画布：不可见时停下，长时间无人操作时慢慢滑停，关闭动效时显示静态画面，WebGL 不可用时保留底色 -->
<template>
  <canvas
    ref="canvasRef"
    class="art-starfield"
    :style="{ height: canvasHeight }"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
  import { useMotion } from '@/hooks/core/useMotion'
  import { useSettingStore } from '@/store/modules/setting'
  import { Starfield, type SkyPulse, type SkyScene } from '@/utils/ui/starfield'

  defineOptions({ name: 'ArtStarfield' })

  const props = withDefaults(
    defineProps<{
      scene: SkyScene
      /** 星星总数，小屏自动减半 */
      count?: number
    }>(),
    { count: 3000 }
  )

  /** 休息时有事件发生，短暂恢复播放的时长 */
  const WAKE_MS = 2400

  const canvasRef = ref<HTMLCanvasElement>()
  const { isDark } = storeToRefs(useSettingStore())
  const { enabled, eco, hidden, resting, reportSlow } = useMotion()
  const inView = useElementVisibility(canvasRef)
  const awake = refAutoReset(false, WAKE_MS)
  let field: Starfield | null = null

  /** 画布只覆盖实际显示的高度；变矮时等画面收拢后再缩小 */
  const SETTLE_MS = 900
  const reserved = ref(props.scene.height)
  const canvasHeight = computed(() => reserved.value && `${reserved.value}px`)
  const { start: shrinkLater, stop: keepHeight } = useTimeoutFn(
    () => (reserved.value = props.scene.height),
    SETTLE_MS,
    { immediate: false }
  )
  watch(
    () => props.scene.height,
    (height) => {
      keepHeight()
      if (!height || !reserved.value || height >= reserved.value) reserved.value = height
      else shrinkLater()
    },
    { flush: 'sync' }
  )

  /** stop 立即停下，rest 慢慢滑停 */
  const mode = computed(() => {
    if (!enabled.value || !inView.value || hidden.value) return 'stop'
    return resting.value && !awake.value ? 'rest' : 'run'
  })

  const drawStill = () => {
    if (!field || enabled.value) return
    field.setScene(props.scene, true)
    field.render(0)
  }

  const applyQuality = () => {
    if (!field) return
    field.stride = eco.value ? 2 : 1
    field.maxDpr = eco.value ? 1 : 1.5
    field.resize()
  }

  onMounted(() => {
    try {
      field = new Starfield(
        canvasRef.value!,
        window.innerWidth < 768 ? Math.round(props.count / 2) : props.count
      )
    } catch (error) {
      console.warn('[ArtStarfield] 已降级为纯色背景', error)
      return
    }
    field.setTheme(!isDark.value)
    field.onSlow = reportSlow
    field.setScene(props.scene)
    applyQuality()
    if (mode.value === 'run') field.start()
  })

  watch(mode, (value) => {
    if (value === 'run') field?.start()
    else if (value === 'rest') field?.rest()
    else field?.stop()
    drawStill()
  })
  watch(
    () => props.scene,
    (scene) => {
      if (enabled.value) {
        field?.setScene(scene)
        // 休息或尚未进入视口时也要过渡到新画面
        awake.value = true
      } else drawStill()
    }
  )
  watch(eco, applyQuality)
  watch(
    isDark,
    (dark) => {
      if (!field) return
      // 明暗切换会截取新画面，需要立即重画
      field.setTheme(!dark)
      field.render(0)
    },
    { flush: 'post' }
  )
  useResizeObserver(canvasRef, () => {
    field?.resize()
    drawStill()
  })
  useEventListener(
    window,
    'pointermove',
    ({ clientX, clientY }: PointerEvent) =>
      field?.point((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2),
    { passive: true }
  )
  onBeforeUnmount(() => {
    field?.destroy()
    field = null
  })

  defineExpose({
    /** 瞬间加速，随后按惯性慢下来 */
    jump: (speed: number) => {
      if (enabled.value) field?.jump(speed)
    },
    pulse: (pulse: SkyPulse) => {
      if (!enabled.value) return
      field?.pulse(pulse)
      awake.value = true
    }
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
    background: var(--default-bg-color);
  }
</style>
