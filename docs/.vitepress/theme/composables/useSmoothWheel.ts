import { onBeforeUnmount, onMounted } from 'vue'

/** 两级缓动各自的时间常数（毫秒）：两级叠加后速度连续，不会一格一顿 */
const EASE = 55
/** 超过该间隔的滚轮事件视为新的一次操作（毫秒） */
const GESTURE_GAP = 180
/** 单次事件达到该距离时一定来自带刻度的滚轮（像素） */
const NOTCH = 40

/** 触控板从很小的整数开始；macOS 的滚轮经系统加速后带有小数，其他情况一格至少几十像素 */
const isNotched = ({ deltaY, deltaMode }: WheelEvent) =>
  deltaMode === 0 && (Math.abs(deltaY) >= NOTCH || !Number.isInteger(deltaY))

/** 指针下方是否有自己能继续滚动的区域，或页面已被弹层锁定 */
const isHandledElsewhere = (target: EventTarget | null, deltaY: number) => {
  const root = document.documentElement
  if ([root, document.body].some((el) => getComputedStyle(el).overflowY === 'hidden')) return true
  for (let el = target as Element | null; el && el !== root && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue
    if (deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true
  }
  return false
}

/**
 * 让带刻度的鼠标滚轮连续滚动
 *
 * macOS 上的浏览器对普通滚轮不做过渡，每一格直接跳几十到上百像素。滚动总距离与系统一致，只补上中间的过程；
 * 触控板、键盘和滚动条保持原生行为，其他系统的浏览器自带平滑滚动，不介入。
 */
export function useSmoothWheel() {
  let raf = 0
  let last = 0
  let lastWheel = -Infinity
  let smooth = false
  let target = 0
  let middle = 0
  let position = 0

  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }

  const step = (now: number) => {
    // 键盘、滚动条或锚点跳转改变了位置，立即让出
    if (Math.abs(scrollY - position) > 2) return stop()
    const k = 1 - Math.exp(-Math.min(50, Math.max(0, now - last)) / EASE)
    last = now
    middle += (target - middle) * k
    position += (middle - position) * k
    const settled = Math.abs(target - position) < 0.5
    if (settled) position = target
    scrollTo({ top: position, behavior: 'instant' })
    raf = settled ? 0 : requestAnimationFrame(step)
  }

  const onWheel = (event: WheelEvent) => {
    const { deltaX, deltaY, timeStamp } = event
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (!deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return
    if (timeStamp - lastWheel > GESTURE_GAP)
      smooth = isNotched(event) && !isHandledElsewhere(event.target, deltaY)
    lastWheel = timeStamp
    if (!smooth) return stop()
    event.preventDefault()
    if (!raf) {
      target = middle = position = scrollY
      last = performance.now()
      raf = requestAnimationFrame(step)
    }
    const end = document.documentElement.scrollHeight - innerHeight
    target = Math.min(end, Math.max(0, target + deltaY))
  }

  onMounted(() => {
    if (!/Mac/.test(navigator.platform) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    addEventListener('wheel', onWheel, { passive: false })
  })
  onBeforeUnmount(() => {
    stop()
    removeEventListener('wheel', onWheel)
  })
}
