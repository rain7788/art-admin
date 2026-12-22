import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** 元素是否在视口内且页面可见，用于暂停离屏动画 */
export function useInView(target: Ref<HTMLElement | undefined>) {
  const inView = ref(false)
  let intersecting = false
  let observer: IntersectionObserver | undefined
  const sync = () => (inView.value = intersecting && !document.hidden)

  onMounted(() => {
    observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting
      sync()
    })
    if (target.value) observer.observe(target.value)
    document.addEventListener('visibilitychange', sync)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    document.removeEventListener('visibilitychange', sync)
  })
  return inView
}

/** 元素可见时逐帧回调，dt 为距上一帧的秒数；减弱动态效果时不运行 */
export function useFrame(target: Ref<HTMLElement | undefined>, tick: (dt: number) => void) {
  const inView = useInView(target)
  let raf = 0
  let last = 0
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    tick(Math.min(0.1, (now - last) / 1000))
    last = now
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }
  watch(inView, (visible) => {
    stop()
    if (!visible || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    last = performance.now()
    raf = requestAnimationFrame(loop)
  })
  onBeforeUnmount(stop)
  return inView
}
