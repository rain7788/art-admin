<!-- 贯穿首页的星空：滚动越快星轨越长，只有露出星空的区段可见时才渲染 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Starfield } from '../utils/starfield'

const props = defineProps<{ day: boolean; boost: boolean }>()

const CRUISE = 0.5
const canvasRef = ref<HTMLCanvasElement>()
let field: Starfield | undefined
let observer: IntersectionObserver | undefined
let settle: ReturnType<typeof setTimeout> | undefined
let lastY = 0
let lastTime = 0
const visible = new Set<Element>()
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const cruise = () => field?.setSpeed(props.boost ? 6 : CRUISE)
const sync = () => {
  if (visible.size && !document.hidden && !reduced()) field?.start()
  else field?.stop()
}
const resize = () => field?.resize()
const onPointer = (e: PointerEvent) =>
  field?.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)

const onScroll = () => {
  const now = performance.now()
  const velocity = Math.abs(scrollY - lastY) / Math.max(8, now - lastTime)
  lastY = scrollY
  lastTime = now
  if (!visible.size) return
  field?.setSpeed(CRUISE + Math.min(9, velocity * 2.4))
  clearTimeout(settle)
  settle = setTimeout(cruise, 110)
}

onMounted(() => {
  try {
    field = new Starfield(canvasRef.value!, {
      count: innerWidth < 768 ? 900 : 2200,
      speed: CRUISE,
      nebula: 1,
      origin: [0, 0.02],
      day: props.day,
    })
  } catch (error) {
    console.warn('[HomeSky] 已降级为静态背景', error)
    return
  }
  // 从页面顶部进入时带一段减速入场
  if (scrollY < 80 && !reduced()) field.jump(15)
  lastY = scrollY
  observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries)
      isIntersecting ? visible.add(target) : visible.delete(target)
    sync()
  })
  document.querySelectorAll('[data-sky]').forEach((el) => observer!.observe(el))
  addEventListener('resize', resize)
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', sync)
})
watch(() => props.boost, cruise)
onBeforeUnmount(() => {
  clearTimeout(settle)
  observer?.disconnect()
  removeEventListener('resize', resize)
  removeEventListener('scroll', onScroll)
  removeEventListener('pointermove', onPointer)
  document.removeEventListener('visibilitychange', sync)
  field?.destroy()
})
</script>

<template>
  <canvas ref="canvasRef" class="sky" aria-hidden="true" />
</template>

<style scoped>
.sky {
  position: fixed;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  background: linear-gradient(0deg, #f4fbfa, #dbf4f6);
}

.dark .sky {
  background: radial-gradient(circle at 50% 50%, #0d3a36, #03080a 75%);
}
</style>
