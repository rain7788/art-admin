import type { SkyPoint, SkyPulse } from '@/utils/ui/starfield'

/** 两次消费提示之间的最短间隔 */
const PULSE_GAP = 260
/** 画面宽度代表的消息数，超出后换下一档 */
const SCALES = [100, 200, 500, 1000, 5000]

/**
 * 消息队列：从右端的消费者向左铺开的一条曲线，长度就是排队的消息数
 *
 * 数量始终向接口返回的 LLEN 看齐，动画只负责补间
 */
export function useQueueStage(queueLength: Ref<number>, pulse: (p: SkyPulse) => void) {
  /** 界面上显示的数量：本页投递后立即增加，不等下一次轮询 */
  const shown = ref(0)
  let length = 0
  let pending = 0
  let last = 0
  let lastPulse = 0

  const scale = computed(() => SCALES.find((s) => shown.value <= s) ?? SCALES[SCALES.length - 1])
  let range = scale.value

  const push = (count: number) => (shown.value += count)

  watch(queueLength, (value) => {
    if (value < shown.value) pending += shown.value - value
    shown.value = value
  })

  const update = (t: number) => {
    const dt = Math.min(0.1, Math.max(0, t - last))
    last = t
    length += (shown.value - length) * (1 - Math.exp(-dt * 4))
    range += (scale.value - range) * (1 - Math.exp(-dt * 4))
    if (pending && Date.now() - lastPulse > PULSE_GAP) {
      pending = Math.max(0, pending - 5)
      lastPulse = Date.now()
      pulse({ x: 0.99, out: true, power: 0.8 })
    }
  }

  const at = (x: number, t: number): SkyPoint => {
    if (x === 0) update(t)
    const width = Math.min(1, length / range)
    // 前沿是一道平缓的坡，队列清空时整片落下
    const inside = 1 / (1 + Math.exp((1 - x - width) * 46))
    const lit = inside * Math.min(1, length / 3)
    return {
      level: 0.04 + lit * (0.44 + 0.03 * Math.sin(x * 9 + t * 0.7) + 0.018 * Math.sin(x * 17 - t)),
      heat: 0.2 + lit * (0.3 * (1 - (1 - x) * 0.6) + 0.5 * Math.exp(-(((1 - x) / 0.1) ** 2)))
    }
  }

  const ticks = computed(() => [
    { x: 0, label: `${scale.value} 条` },
    { x: 0.5, label: `${scale.value / 2} 条` },
    { x: 1, label: '消费 RPOP' }
  ])

  return { at, ticks, shown, push }
}
