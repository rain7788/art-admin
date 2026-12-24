import type { SkyPoint, SkyPulse } from '@/utils/ui/starfield'

/** TryLock 抢不到会立刻返回；超过这个时间仍未返回，说明已经拿到锁 */
const TRY_GRACE_MS = 260
/** 锁换人时的重查间隔；后端每 200 毫秒重试一次加锁，不必等到下一次轮询 */
const HANDOFF_MS = 250
/** 画面展示最近多少毫秒 */
const WINDOW = 45_000
const STEP = 200

interface Sample {
  /** 剩余 TTL 占比，未持有时为 0 */
  hold: number
  waiting: number
}

/**
 * 锁的示波器：横轴是最近 45 秒，光高是剩余 TTL，排队的请求越多光越暖
 */
export function useLockStage(
  status: Ref<{ isLocked: boolean; remainingTtlSeconds: number }>,
  options: { refresh: () => void; pulse: (pulse: SkyPulse) => void }
) {
  const remaining = ref(0)
  const inFlight = ref(0)
  const tally = reactive({ acquired: 0, rejected: 0 })
  /** 本页发出的请求正持有锁，先于状态轮询得知 */
  const localHold = ref(false)
  let expiresAt = 0
  let total = 1
  let handoff: ReturnType<typeof setTimeout> | undefined

  const held = computed(() => status.value.isLocked || localHold.value)
  const waiting = computed(() => Math.max(0, inFlight.value - (localHold.value ? 1 : 0)))

  watch(status, ({ isLocked, remainingTtlSeconds: ttl }) => {
    clearTimeout(handoff)
    if (!isLocked) {
      expiresAt = 0
      remaining.value = 0
      if (localHold.value) handoff = setTimeout(options.refresh, HANDOFF_MS)
      return
    }
    // 新一轮持有，或看门狗续期后变长，都以当前 TTL 为满格
    if (!remaining.value || ttl > total) total = Math.max(1, ttl)
    expiresAt = Date.now() + ttl * 1000
    remaining.value = ttl
  })

  /** 跟踪一次加锁请求 */
  const track = async <T extends { acquired: boolean }>(
    kind: 'try' | 'wait',
    task: Promise<T>
  ): Promise<T> => {
    inFlight.value++
    // 即时返回的方式还没有结果，说明锁已到手；排队的方式以状态轮询为准
    const grace = setTimeout(() => {
      if (kind === 'wait' && status.value.isLocked) return
      localHold.value = true
      options.refresh()
    }, TRY_GRACE_MS)
    let acquired = false
    try {
      const result = await task
      acquired = result.acquired
      return result
    } finally {
      clearTimeout(grace)
      inFlight.value--
      if (acquired) tally.acquired++
      else tally.rejected++
      if (!inFlight.value) localHold.value = false
      else if (acquired) localHold.value = kind === 'wait'
      options.pulse({ x: 0.985, bad: !acquired })
      options.refresh()
    }
  }

  let samples: Sample[] = []
  let head = Date.now()

  const record = () => {
    const now = Date.now()
    if (expiresAt) remaining.value = Math.max(0, (expiresAt - now) / 1000)
    const size = WINDOW / STEP + 2
    const current = {
      hold: held.value ? Math.max(0.12, expiresAt ? remaining.value / total : 1) : 0,
      waiting: waiting.value
    }
    // 离开页面期间没有记录，按空闲处理
    if (now - head > WINDOW) {
      samples = []
      head = now
    }
    while (head + STEP <= now) {
      head += STEP
      samples.push(current)
    }
    if (samples.length > size) samples = samples.slice(-size)
    return current
  }

  let latest: Sample = { hold: 0, waiting: 0 }
  const at = (x: number): SkyPoint => {
    if (x === 0) latest = record()
    // 距现在多少格；最右侧始终是当前值
    const back = ((1 - x) * WINDOW - (Date.now() - head)) / STEP
    const pick = (i: number): Sample =>
      i < 0 ? latest : (samples[samples.length - 1 - i] ?? { hold: 0, waiting: 0 })
    const i = Math.floor(back)
    const [a, b, k] = [pick(i), pick(i + 1), back - i]
    const hold = a.hold + (b.hold - a.hold) * k
    const queue = a.waiting + (b.waiting - a.waiting) * k
    return {
      level: 0.035 + (hold ? 0.1 + hold * 0.38 : 0),
      heat: Math.min(1, 0.5 + queue * 0.17) * Math.min(1, 0.3 + hold * 2)
    }
  }

  const ticks = [
    { x: 0, label: '45 秒前' },
    { x: 1 / 3, label: '30 秒前' },
    { x: 2 / 3, label: '15 秒前' },
    { x: 1, label: '现在' }
  ]

  return { at, ticks, held, waiting, remaining, inFlight, tally, track }
}
