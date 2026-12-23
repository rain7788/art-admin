import { fetchLogList, type SysLogItem } from '@/api/system-log'
import { useMotion } from '@/hooks/core/useMotion'

/** 查询新请求的间隔；无人操作时放慢 */
const POLL_MS = 5000
const POLL_RESTING_MS = 30_000
/** 应用自身的日志没有路径和状态码，不是请求 */
export const isRequestLog = (log: SysLogItem): boolean => Boolean(log.requestPath && log.statusCode)

/** 一次最多逐条呈现多少条请求，超出的直接计入 */
const MAX_SHOWN = 12

const toLocalDate = (date = new Date()): string =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')

/**
 * 实时请求流：定时取回新请求，按到达节奏逐条计入
 */
export function useRequestStream(options: {
  /** 首次加载完成后才开始 */
  ready: Ref<boolean>
  onLand: (log: SysLogItem) => void
}) {
  const { enabled, resting } = useMotion()
  const visibility = useDocumentVisibility()
  const active = ref(true)

  const seen = new Set<number>()
  let since = ''
  const queue: SysLogItem[] = []
  let gap = 600
  let lastPoll = 0

  /** 记录已展示过的日志，之后只取更新的 */
  const markSeen = (logs: SysLogItem[]) => {
    for (const { id, timestamp } of logs) {
      seen.add(id)
      if (timestamp > since) since = timestamp
    }
  }

  const { start: landNext, isPending: landing } = useTimeoutFn(
    () => {
      const log = queue.shift()
      if (log) options.onLand(log)
      if (queue.length) landNext()
    },
    () => gap,
    { immediate: false }
  )

  const landAll = () => queue.splice(0).forEach(options.onLand)

  const poll = async () => {
    lastPoll = Date.now()
    try {
      const { data } = await fetchLogList(
        { queryDate: toLocalDate(), startTime: since || undefined, pageIndex: 1, pageSize: 50 },
        { silent: true }
      )
      const fresh = (data ?? []).filter((log) => !seen.has(log.id)).reverse()
      if (!fresh.length) return
      markSeen(fresh)
      queue.push(...fresh.filter(isRequestLog))
      if (!queue.length) return
      if (!enabled.value) return landAll()
      queue.splice(0, Math.max(0, queue.length - MAX_SHOWN)).forEach(options.onLand)
      gap = Math.min(900, (POLL_MS * 0.9) / queue.length)
      if (!landing.value) landNext()
    } catch {
      // 静默更新失败时保留现有内容，下一轮再试
    }
  }

  useIntervalFn(() => {
    if (!options.ready.value || !active.value || visibility.value !== 'visible') return
    if (resting.value && Date.now() - lastPoll < POLL_RESTING_MS) return
    void poll()
  }, POLL_MS)

  onActivated(() => (active.value = true))
  onDeactivated(() => {
    active.value = false
    landAll()
  })

  return { markSeen }
}
