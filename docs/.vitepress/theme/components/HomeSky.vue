<!-- 星空画布：首屏以外的等浏览器空闲时逐个创建；只在视口内播放，页面隐藏时停下；减弱动态效果或没有图形加速时只画一帧 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { useInView } from '../composables/useInView'
import { whenIdle } from '../utils/idle'
import { isSoftwareRendering, Starfield, type SkyPulse, type SkyScene } from '../utils/starfield'

const props = withDefaults(defineProps<{ scene: SkyScene; count?: number }>(), { count: 2600 })

const canvasRef = ref<HTMLCanvasElement>()
const inView = useInView(canvasRef)
const { isDark } = useData()
let field: Starfield | undefined
let observer: ResizeObserver | undefined
let still = false
let disposed = false

const draw = () => {
  if (!field || field.running) return
  field.setScene(props.scene, still)
  field.render(0)
}

const onPointer = ({ clientX, clientY }: PointerEvent) =>
  field?.point((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2)

const create = () => {
  if (field || disposed) return
  try {
    field = new Starfield(canvasRef.value!, innerWidth < 768 ? Math.round(props.count / 2) : props.count)
  } catch (error) {
    console.warn('[HomeSky] 已降级为纯色背景', error)
    disposed = true
    return
  }
  field.setTheme(!isDark.value)
  // 负担过重时隔一次刷新画一帧，并降低像素密度
  field.onSlow = () => {
    field!.stride = 2
    field!.maxDpr = 1
    field!.resize()
  }
  field.setScene(props.scene)
  observer = new ResizeObserver(() => {
    field?.resize()
    if (still) draw()
  })
  observer.observe(canvasRef.value!)
  addEventListener('pointermove', onPointer, { passive: true })
}

onMounted(() => {
  still = matchMedia('(prefers-reduced-motion: reduce)').matches || isSoftwareRendering()
  if (canvasRef.value!.getBoundingClientRect().top < innerHeight) create()
  else whenIdle(create)
})
watch(inView, (visible) => {
  if (visible) create()
  if (visible && !still) field?.start()
  else field?.stop()
})
watch(
  isDark,
  (dark) => {
    field?.setTheme(!dark)
    field?.render(0)
  },
  { flush: 'post' },
)
watch(
  () => props.scene,
  (scene) => (still ? draw() : field?.setScene(scene)),
)
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  removeEventListener('pointermove', onPointer)
  field?.destroy()
})

defineExpose({ pulse: (pulse: SkyPulse) => field?.running && field.pulse(pulse) })
</script>

<template>
  <canvas ref="canvasRef" class="sky" aria-hidden="true" />
</template>

<style scoped>
.sky {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  background: var(--lp-ground);
}
</style>
