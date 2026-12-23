import type { SkyPoint, SkyPulse } from '@/utils/ui/starfield'

export interface DelayMessage {
  message: string
  fireAtUtc: string
  isReady: boolean
  remainingSeconds: number
}

interface Column {
  message: string
  /** 到期时刻（本机时钟，毫秒） */
  dueAt: number
  /** 出现的时刻，用于升起 */
  bornAt: number
}

/** 时间轴量程与刻度（秒） */
const SCALES = [
  { range: 60, ticks: [15, 30, 45, 60] },
  { range: 120, ticks: [30, 60, 90, 120] },
  { range: 300, ticks: [60, 120, 180, 240, 300] }
]
const SAMPLES = 256
/** 波峰半宽，占画面的比例 */
const WIDTH = 0.016

/**
 * 延迟队列：横轴是距离到期的时间，每条消息是一个波峰，向左靠近到期时刻
 *
 * 位置由接口返回的剩余秒数换算；抵达左端后由后台 Worker 取走
 */
export function useDelayStage(messages: Ref<DelayMessage[]>, pulse: (p: SkyPulse) => void) {
  const columns = new Map<string, Column>()
  const next = shallowRef<{ message: string; seconds: number } | null>(null)
  const level = new Float32Array(SAMPLES)
  const heat = new Float32Array(SAMPLES)

  const scale = computed(() => {
    const longest = Math.max(0, ...messages.value.map((m) => m.remainingSeconds))
    return SCALES.find((s) => longest <= s.range) ?? SCALES[SCALES.length - 1]
  })
  // 量程变化时刻度直接切换，波峰平滑移动
  let range = scale.value.range

  watch(messages, (list) => {
    const now = Date.now()
    const alive = new Set<string>()
    for (const item of list) {
      const key = `${item.message}@${item.fireAtUtc}`
      alive.add(key)
      const dueAt = now + item.remainingSeconds * 1000
      const known = columns.get(key)
      if (known) known.dueAt = dueAt
      else columns.set(key, { message: item.message, dueAt, bornAt: now })
    }
    let consumed = false
    for (const [key, column] of columns) {
      if (alive.has(key)) continue
      columns.delete(key)
      // 提前清空的消息只是消失，到期的才算被取走
      consumed ||= column.dueAt - now < 1500
    }
    if (consumed) pulse({ x: 0.01, out: true })
  })

  const update = () => {
    const now = Date.now()
    range += (scale.value.range - range) * 0.08
    level.fill(0)
    heat.fill(0)
    let nearest: Column | null = null
    for (const column of columns.values()) {
      const seconds = Math.max(0, (column.dueAt - now) / 1000)
      if (seconds > 0 && (!nearest || column.dueAt < nearest.dueAt)) nearest = column
      const x = Math.min(0.995, Math.max(0.006, seconds / range))
      const rise = 1 - Math.exp(-(now - column.bornAt) / 260)
      // 临近到期逐渐转暖
      const warm = seconds < 5 ? 1 : seconds < 12 ? 0.5 + (12 - seconds) * 0.05 : 0.5 - x * 0.3
      const from = Math.max(0, Math.floor((x - WIDTH * 3) * (SAMPLES - 1)))
      const to = Math.min(SAMPLES - 1, Math.ceil((x + WIDTH * 3) * (SAMPLES - 1)))
      for (let i = from; i <= to; i++) {
        const weight = rise * Math.exp(-(((i / (SAMPLES - 1) - x) / WIDTH) ** 2))
        level[i] += weight
        heat[i] += weight * warm
      }
    }
    const seconds = nearest ? Math.ceil((nearest.dueAt - now) / 1000) : 0
    if (nearest?.message !== next.value?.message || seconds !== next.value?.seconds)
      next.value = nearest ? { message: nearest.message, seconds } : null
  }

  const at = (x: number): SkyPoint => {
    if (x === 0) update()
    const i = Math.round(x * (SAMPLES - 1))
    const sum = level[i]
    return {
      // 同一时刻的消息越多越高
      level: 0.035 + 0.52 * (1 - Math.exp(-sum * 0.9)),
      heat: sum > 0.02 ? heat[i] / sum : 0.35
    }
  }

  const ticks = computed(() => [
    { x: 0, label: '到期' },
    ...scale.value.ticks.map((s) => ({ x: s / scale.value.range, label: `${s} 秒后` }))
  ])

  return { at, ticks, next }
}
