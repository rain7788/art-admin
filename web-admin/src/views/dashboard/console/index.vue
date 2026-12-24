<!-- 总览指挥舱：星空前的一条曲线是近 12 小时的请求量，每条新请求是一颗落在当前时刻的流星 -->
<template>
  <div class="obs-console">
    <section ref="heroRef" class="obs-hero" :class="{ 'is-pending': !loaded }">
      <RequestTrend
        class="obs-hero-chart"
        :data="hourlyCounts"
        :ready="loaded"
        :landed="landed"
        @shape="levels = $event"
      />
      <div class="obs-hero-head">
        <div>
          <h1 class="obs-hero-title">{{ heroTitle }}</h1>
          <p class="obs-hero-sub">{{ heroSubtitle }}</p>
        </div>
        <div class="obs-hero-actions">
          <button
            type="button"
            class="obs-hero-btn"
            :disabled="refreshing"
            @click="loadCockpitData()"
          >
            <ArtSvgIcon icon="ri:refresh-line" :class="refreshing ? 'animate-spin' : ''" />刷新
          </button>
          <button
            v-if="canViewLogs"
            type="button"
            class="obs-hero-btn is-solid"
            @click="goPath('/system/log')"
          >
            查看日志
          </button>
        </div>
      </div>
    </section>

    <section class="obs-kpis" :class="{ 'is-pending': !loaded }">
      <button
        v-for="kpi in kpis"
        :key="kpi.label"
        type="button"
        class="obs-kpi"
        :class="{ 'is-disabled': !kpi.clickable }"
        :disabled="!kpi.clickable"
        @click="kpi.clickable && goPath(kpi.to)"
      >
        <span class="obs-kpi-label">{{ kpi.label }}</span>
        <span class="obs-kpi-value">
          <RollingNumber v-if="kpi.valueAuthorized" :value="kpi.value" />
          <template v-else>—</template>
        </span>
        <span class="obs-kpi-foot">{{ kpi.foot }}</span>
      </button>
    </section>

    <section class="obs-panels">
      <div class="obs-panel is-main">
        <div class="obs-panel-head">
          <h2>最近请求</h2>
          <button
            v-if="canViewLogs"
            type="button"
            class="obs-link-btn"
            @click="goPath('/system/log')"
          >
            全部日志
          </button>
        </div>
        <!-- 首次加载占位：行高与真实数据一致，数据返回后页面高度不变 -->
        <template v-if="!loaded && canViewLogs">
          <div v-for="n in rowCount" :key="n" class="obs-request is-skeleton"><i /><i /></div>
        </template>
        <div v-else-if="!canViewLogs" class="obs-panel-empty">
          当前账号未分配系统日志权限，仅展示已授权的运行概览。
        </div>
        <div v-else class="obs-requests">
          <div ref="rowsRef">
            <div
              v-for="item in logs.slice(0, rowCount)"
              :key="item.id"
              role="button"
              tabindex="0"
              class="obs-request"
              :class="{ 'is-bad': (item.statusCode || 0) >= 500, 'is-new': liveIds.has(item.id) }"
              @click="handleRequestRowClick"
              @keydown.enter.prevent="goPath('/system/log')"
              @keydown.space.prevent="goPath('/system/log')"
            >
              <span class="obs-request-method art-mono">{{ item.requestMethod }}</span>
              <span class="obs-request-path art-mono">{{ item.requestPath }}</span>
              <span class="obs-request-user">{{ item.userName }}</span>
              <span class="obs-request-bar"
                ><i :style="{ width: elapsedWidth(item.elapsed) }"
              /></span>
              <span class="obs-request-num art-mono">{{ Math.round(item.elapsed || 0) }} ms</span>
              <span class="obs-request-num is-time art-mono">{{
                formatShortTime(item.timestamp)
              }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="obs-panel">
        <div class="obs-panel-head">
          <h2>基础设施</h2>
          <span class="obs-muted art-mono">{{ metrics.healthLatency }} ms</span>
        </div>
        <div v-for="node in infraNodes" :key="node.name" class="obs-node">
          <span class="obs-node-dot" :class="`is-${node.state}`" />
          <span class="obs-node-name">{{ node.name }}</span>
          <span class="obs-muted">{{ NODE_STATE_LABEL[node.state] }}</span>
        </div>

        <template v-if="canViewLock || canViewDelay || canViewQueue">
          <div class="obs-panel-head mt-8"><h2>实验室</h2></div>
          <div class="obs-labs">
            <button v-if="canViewLock" type="button" @click="goPath('/demo/distributed-lock')">
              <ArtSvgIcon icon="ri:lock-line" />分布式锁
            </button>
            <button v-if="canViewDelay" type="button" @click="goPath('/demo/delay-queue')">
              <ArtSvgIcon icon="ri:timer-line" />延迟队列
            </button>
            <button v-if="canViewQueue" type="button" @click="goPath('/demo/message-queue')">
              <ArtSvgIcon icon="ri:mail-send-line" />消息队列
            </button>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { fetchGetUserList, fetchGetRoleList, fetchGetMenuTree } from '@/api/system-manage'
  import { fetchLogList, fetchLogTrend, type SysLogItem } from '@/api/system-log'
  import { fetchLockStatus, fetchQueueStatus, fetchDelayQueueStatus } from '@/api/demo'
  import { fetchHealthReady } from '@/api/common'
  import { useUiScale } from '@/hooks/core/useUiScale'
  import { useMenuStore } from '@/store/modules/menu'
  import type { AppRouteRecord } from '@/types/router'
  import { useMotion } from '@/hooks/core/useMotion'
  import { useSky } from '@/hooks/core/useSky'
  import RequestTrend, { type HourlyCount } from './modules/request-trend.vue'
  import RollingNumber from './modules/rolling-number.vue'
  import { useRequestStream } from './modules/useRequestStream'

  defineOptions({ name: 'Console' })

  const smooth = (from: number, to: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - from) / (to - from)))
    return k * k * (3 - 2 * k)
  }

  /** 最近请求展示条数范围 */
  const MIN_ROWS = 6
  const MAX_ROWS = 14
  /** 参与统计的最近请求条数 */
  const SAMPLE_SIZE = 100

  const router = useRouter()
  const menuStore = useMenuStore()
  const { menuList } = storeToRefs(menuStore)
  const refreshing = ref(false)
  /** 首次数据是否已返回，返回前只占位不显示默认值 */
  const loaded = ref(false)

  const normalizeRoutePath = (path: string): string => {
    const trimmed = path.trim().replace(/\/+$/, '')
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  }

  /** 当前登录角色已授权的页面路径集合，避免总览页向无权限接口发请求触发 403 */
  const authorizedPaths = computed(() => {
    const paths = new Set<string>()
    const collect = (items: AppRouteRecord[]) => {
      for (const item of items) {
        if (item.path) paths.add(normalizeRoutePath(item.path))
        if (item.children?.length) collect(item.children)
      }
    }
    collect(menuList.value)
    return paths
  })

  const hasMenuAccess = (path: string) => authorizedPaths.value.has(normalizeRoutePath(path))
  const canViewUsers = computed(() => hasMenuAccess('/system/user'))
  const canViewRoles = computed(() => hasMenuAccess('/system/role'))
  const canViewMenus = computed(() => hasMenuAccess('/system/menu'))
  const canViewMenuTree = computed(() => canViewMenus.value || canViewRoles.value)
  const canViewLogs = computed(() => hasMenuAccess('/system/log'))
  const canViewLock = computed(() => hasMenuAccess('/demo/distributed-lock'))
  const canViewQueue = computed(() => hasMenuAccess('/demo/message-queue'))
  const canViewDelay = computed(() => hasMenuAccess('/demo/delay-queue'))
  const canViewAnyDemo = computed(
    () => canViewLock.value || canViewQueue.value || canViewDelay.value
  )

  const heroRef = ref<HTMLElement>()
  const { enabled: motionOn } = useMotion()

  const metrics = reactive({
    userTotal: 0,
    roleTotal: 0,
    menuCount: 0,
    permissionCount: 0,
    todayLogTotal: 0,
    isLocked: false,
    queuePending: 0,
    delayTotal: 0,
    healthLatency: 0
  })

  type NodeState = 'healthy' | 'unhealthy' | 'unknown'

  const NODE_STATE_LABEL: Record<NodeState, string> = {
    healthy: '正常',
    unhealthy: '异常',
    unknown: '未知'
  }

  const buildInfraNodes = (api: NodeState, mysql: NodeState, redis: NodeState) => [
    { name: '.NET 10 Minimal API', state: api },
    { name: 'MySQL 8.0 · EF Core 9', state: mysql },
    { name: 'Redis · FreeRedis', state: redis }
  ]

  const infraNodes = ref(buildInfraNodes('unknown', 'unknown', 'unknown'))
  /** 最近的请求，新的在前 */
  const logs = shallowRef<SysLogItem[]>([])
  const hourlyCounts = ref<HourlyCount[]>([])
  /** 日志接口是否请求失败，失败时不展示"运行平稳"一类结论 */
  const logsFailed = ref(false)

  const countMenusAndPerms = (
    nodes: Api.SystemManage.MenuTreeItem[]
  ): { menus: number; perms: number } => {
    let menus = 0
    let perms = 0
    const walk = (list: Api.SystemManage.MenuTreeItem[]) => {
      for (const item of list) {
        menus += 1
        if (Array.isArray(item.permissions)) {
          perms += item.permissions.length
        }
        if (Array.isArray(item.children) && item.children.length > 0) {
          walk(item.children)
        }
      }
    }
    walk(nodes)
    return { menus, perms }
  }

  const getLocalToday = (): string => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const sample = computed(() => {
    const elapsed = logs.value.flatMap((x) => (typeof x.elapsed === 'number' ? [x.elapsed] : []))
    return {
      size: logs.value.length,
      failed: logs.value.filter(isErrorLog).length,
      avgElapsed: elapsed.length
        ? Math.round(elapsed.reduce((sum, x) => sum + x, 0) / elapsed.length)
        : 0
    }
  })

  // —— 实时请求 ——
  const { height: measuredHeight } = useElementSize(heroRef, undefined, { box: 'border-box' })
  // 页面被缓存时元素高度为 0，保留上次的值
  const heroHeight = ref(440)
  watch(measuredHeight, (value) => value && (heroHeight.value = value))
  /** 由请求量换算的曲线高度，数据返回前贴着底部 */
  const levels = shallowRef<number[]>([])
  const levelAt = (x: number) => {
    const list = levels.value
    return list.length ? list[Math.round(Math.min(1, Math.max(0, x)) * (list.length - 1))] : 0.04
  }
  const { pulse } = useSky(() => {
    const height = heroHeight.value
    const shown = levels.value.length > 0
    return {
      height,
      speed: refreshing.value ? 3.2 : 0.42,
      origin: [0.64, 0.34],
      quiet: [0.38, 0.06],
      fade: height * 0.34,
      rate: shown ? 3.4 : 5,
      at: (x) => ({
        level: levelAt(x),
        // 靠近现在逐渐变暖
        heat: 0.5 * smooth(0, 0.42, x) + 0.5 * smooth(0.8, 1, x)
      })
    }
  })

  const landed = shallowRef<{ id: number; label: string; bad: boolean } | null>(null)

  /** 打开页面后实时到达的请求，用于入场时点亮 */
  const liveIds = new Set<number>()

  const rowsRef = ref<HTMLElement>()

  /** 列表整体下移一行；连续到达时从当前位置接着移动 */
  const pushRows = () => {
    const rows = rowsRef.value
    if (!rows || !motionOn.value) return
    const rowHeight = rows.firstElementChild?.clientHeight ?? 0
    const offset = new DOMMatrixReadOnly(getComputedStyle(rows).transform).m42 - rowHeight
    void nextTick(() =>
      rows.animate([{ transform: `translateY(${offset}px)` }, { transform: 'none' }], {
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      })
    )
  }

  /** 新请求落地：计入总数、曲线的当前小时和请求列表 */
  const landRequest = (log: SysLogItem) => {
    liveIds.add(log.id)
    logs.value = [log, ...logs.value].slice(0, SAMPLE_SIZE)
    metrics.todayLogTotal += 1
    const hour = String(new Date(log.timestamp).getHours()).padStart(2, '0')
    if (hourlyCounts.value.length && !hourlyCounts.value.some((item) => item.hour === hour)) {
      // 进入新的一小时，时间轴整体后移
      void loadTrend()
    } else {
      hourlyCounts.value = hourlyCounts.value.map((item) =>
        item.hour === hour ? { ...item, count: item.count + 1 } : item
      )
    }
    pushRows()
    pulse({ x: 0.985, bad: isErrorLog(log) })
    landed.value = {
      id: log.id,
      label: `${log.requestMethod} ${log.requestPath?.replace(/^\/admin/, '')} · ${Math.round(log.elapsed || 0)} ms`,
      bad: isErrorLog(log)
    }
  }

  const streamReady = computed(() => loaded.value && canViewLogs.value)
  const { markSeen } = useRequestStream({ ready: streamReady, onLand: landRequest })

  const isErrorLog = (log: SysLogItem): boolean =>
    (log.statusCode ?? 0) >= 500 || log.level === 'Error' || log.level === 'Fatal'

  /** 失败时保留现有曲线 */
  const loadTrend = async () => {
    if (!canViewLogs.value) return
    try {
      hourlyCounts.value = (await fetchLogTrend()).map(({ hour, count }) => ({
        hour: String(hour).padStart(2, '0'),
        count
      }))
    } catch {
      // 曲线是辅助信息，不影响其他内容
    }
  }

  /** silent：后台静默更新，不显示刷新状态 */
  const loadCockpitData = async (silent = false) => {
    refreshing.value = !silent
    const healthStart = performance.now()

    const [userRes, roleRes, menuRes, logRes, healthRes, lockRes, queueRes, delayRes] =
      await Promise.allSettled([
        canViewUsers.value
          ? fetchGetUserList({ pageIndex: 1, pageSize: 1 }, { silent: true })
          : Promise.resolve(null),
        canViewRoles.value
          ? fetchGetRoleList({ pageIndex: 1, pageSize: 1 }, { silent: true })
          : Promise.resolve(null),
        canViewMenuTree.value ? fetchGetMenuTree({ silent: true }) : Promise.resolve(null),
        canViewLogs.value
          ? fetchLogList(
              {
                queryDate: getLocalToday(),
                requestsOnly: true,
                pageIndex: 1,
                pageSize: SAMPLE_SIZE
              },
              { silent: true }
            )
          : Promise.resolve(null),
        // 只计探针自身的耗时，不受其他统计接口影响
        fetchHealthReady().finally(() => {
          metrics.healthLatency = Math.max(1, Math.round(performance.now() - healthStart))
        }),
        canViewLock.value ? fetchLockStatus({ silent: true }) : Promise.resolve(null),
        canViewQueue.value ? fetchQueueStatus({ silent: true }) : Promise.resolve(null),
        canViewDelay.value ? fetchDelayQueueStatus({ silent: true }) : Promise.resolve(null),
        loadTrend()
      ])

    if (userRes.status === 'fulfilled' && userRes.value) {
      metrics.userTotal = userRes.value.total ?? 0
    }
    if (roleRes.status === 'fulfilled' && roleRes.value) {
      metrics.roleTotal = roleRes.value.total ?? 0
    }
    if (menuRes.status === 'fulfilled' && Array.isArray(menuRes.value)) {
      const counts = countMenusAndPerms(menuRes.value)
      metrics.menuCount = counts.menus
      metrics.permissionCount = counts.perms
    }

    logsFailed.value = canViewLogs.value && logRes.status === 'rejected'
    if (canViewLogs.value && logRes.status === 'fulfilled' && logRes.value) {
      const list = Array.isArray(logRes.value.data) ? logRes.value.data : []
      metrics.todayLogTotal = logRes.value.total ?? list.length
      logs.value = list
      markSeen(list)
    }

    if (healthRes.status === 'fulfilled' && healthRes.value) {
      const toState = (status?: string): NodeState =>
        String(status || '').toLowerCase() === 'healthy' ? 'healthy' : 'unhealthy'
      const { status, checks = {} } = healthRes.value
      const apiState = toState(status)
      const findState = (keyword: string): NodeState => {
        const entry = Object.entries(checks).find(([key]) => key.toLowerCase().includes(keyword))
        return entry ? toState(entry[1]?.status) : apiState
      }
      infraNodes.value = buildInfraNodes(apiState, findState('mysql'), findState('redis'))
    } else {
      // 探针不可用时无法判断具体节点，不沿用上一次的正常状态
      infraNodes.value = buildInfraNodes('unknown', 'unknown', 'unknown')
    }

    if (lockRes.status === 'fulfilled' && lockRes.value) {
      metrics.isLocked = Boolean(lockRes.value.isLocked)
    }
    if (queueRes.status === 'fulfilled' && queueRes.value) {
      metrics.queuePending = queueRes.value.queueLength ?? 0
    }
    if (delayRes.status === 'fulfilled' && delayRes.value) {
      metrics.delayTotal = delayRes.value.totalCount ?? 0
    }

    refreshing.value = false
    loaded.value = true
  }

  const heroTitle = computed(() => {
    // API 总状态由各依赖汇总而来，优先指出具体依赖
    const [api, ...dependencies] = infraNodes.value
    const down = [...dependencies, api].find((node) => node.state === 'unhealthy')
    if (down) return `${down.name} 需要处理`
    if (api.state === 'unknown') return '服务探测异常'
    if (logsFailed.value) return '请求日志获取失败'
    return sample.value.failed ? `${sample.value.failed} 个请求失败，建议查看` : '一切运行平稳'
  })

  const heroSubtitle = computed(() => {
    if (!canViewLogs.value) {
      const states = infraNodes.value.map((node) => node.state)
      const probe = states.includes('unhealthy')
        ? '基础设施探针异常'
        : states.includes('unknown')
          ? '无法获取基础设施状态'
          : '基础设施探针正常'
      return `${probe}，当前账号未分配日志查看权限`
    }
    const { size, failed, avgElapsed } = sample.value
    if (logsFailed.value) return '请稍后刷新重试'
    if (!size) return '今天还没有请求记录'
    const rate = failed ? (((size - failed) / size) * 100).toFixed(1) : '100'
    return `最近 ${size} 条请求中 ${rate}% 正常，平均响应 ${avgElapsed} ms`
  })

  const kpis = computed(() => {
    const demoFootParts: string[] = []
    if (canViewDelay.value) demoFootParts.push(`延迟队列 ${metrics.delayTotal}`)
    if (canViewLock.value) demoFootParts.push(`锁${metrics.isLocked ? '占用中' : '空闲'}`)
    return [
      {
        label: '今日请求',
        value: metrics.todayLogTotal,
        foot: canViewLogs.value ? `平均 ${sample.value.avgElapsed} ms` : '未授权访问',
        to: '/system/log',
        valueAuthorized: canViewLogs.value,
        clickable: canViewLogs.value
      },
      {
        label: '用户',
        value: metrics.userTotal,
        foot: !canViewUsers.value
          ? '未授权访问'
          : canViewRoles.value
            ? `${metrics.roleTotal} 个角色`
            : '点击进入管理',
        to: '/system/user',
        valueAuthorized: canViewUsers.value,
        clickable: canViewUsers.value
      },
      {
        label: '菜单',
        value: metrics.menuCount,
        foot: canViewMenuTree.value ? `${metrics.permissionCount} 项按钮权限` : '未授权访问',
        to: canViewMenus.value ? '/system/menu' : '/system/role',
        valueAuthorized: canViewMenuTree.value,
        clickable: canViewMenuTree.value
      },
      {
        label: '待消费消息',
        value: metrics.queuePending,
        foot: !canViewAnyDemo.value
          ? '未授权访问'
          : demoFootParts.length > 0
            ? demoFootParts.join(' · ')
            : '点击进入实验室',
        to: canViewQueue.value
          ? '/demo/message-queue'
          : canViewDelay.value
            ? '/demo/delay-queue'
            : '/demo/distributed-lock',
        valueAuthorized: canViewQueue.value,
        clickable: canViewAnyDemo.value
      }
    ]
  })

  // 高屏多展示几条最近请求，避免下方大片留白
  const uiScale = useUiScale()
  const { height: viewportHeight } = useWindowSize()
  const rowCount = computed(() => {
    const extra = Math.floor((viewportHeight.value / uiScale.value - 810) / 44)
    return Math.min(MAX_ROWS, Math.max(MIN_ROWS, MIN_ROWS + extra))
  })

  /** 耗时条以 100ms 为满格，便于一眼区分快慢 */
  const elapsedWidth = (elapsed = 0): string => `${Math.min(100, elapsed)}%`

  const formatShortTime = (timestamp?: string): string => {
    if (!timestamp) return '-'
    const d = new Date(timestamp)
    if (Number.isNaN(d.getTime())) return timestamp
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    const ss = String(d.getSeconds()).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
  }

  const goPath = (path: string) => {
    router.push(path)
  }

  const handleRequestRowClick = () => {
    if (window.getSelection()?.toString().trim()) return
    goPath('/system/log')
  }

  onMounted(() => {
    void loadCockpitData()
  })
  // 从其他页面返回时保留原内容，后台静默更新
  onActivated(() => {
    if (loaded.value) void loadCockpitData(true)
  })
</script>

<style lang="scss" scoped>
  .obs-console {
    // 首屏的负边距只作用于自身，不带动外层和正在离场的页面
    display: flow-root;
    width: 100%;
    min-height: 100%;
  }

  // 首次加载：文字先占位，数据就绪后一次淡入，不出现"先显示默认值再改口"
  .obs-hero-title,
  .obs-hero-sub,
  .obs-kpi-value,
  .obs-kpi-foot {
    transition: opacity 0.3s ease;

    .is-pending & {
      opacity: 0;
    }
  }

  // 光由布局中的常驻画布绘制，首屏自身保持透明
  .obs-hero {
    --light-ink: var(--art-gray-900);
    --light-dim: var(--art-gray-600);

    position: relative;
    height: 440px;
    margin-top: calc(var(--art-header-height) * -1);
    margin-bottom: 38px;
    color: var(--light-ink);
  }

  .obs-hero-chart {
    position: absolute;
    inset: 0;
  }

  .obs-hero-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: calc(var(--art-header-height) + 16px) 32px 0;
    pointer-events: none;
  }

  .obs-hero-title {
    margin: 0;
    font-size: 36px;
    font-weight: 620;
    line-height: 1.15;
    letter-spacing: -0.035em;
  }

  .obs-hero-sub {
    margin: 8px 0 0;
    font-size: 15px;
    color: var(--light-dim);
    text-wrap: balance;
  }

  // 图表铺满首屏且为绝对定位，按钮需要定位才能浮在它上方接收点击
  .obs-hero-actions {
    position: relative;
    display: flex;
    pointer-events: auto;
    gap: 8px;
  }

  .obs-hero-btn {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    height: 36px;
    padding: 0 16px;
    font-size: 14px;
    font-weight: 550;
    color: var(--light-ink);
    cursor: pointer;
    background: color-mix(in srgb, var(--light-ink) 9%, transparent);
    border: 0;
    border-radius: 9px;
    transition: background-color 0.16s;

    &:hover {
      background: color-mix(in srgb, var(--light-ink) 15%, transparent);
    }

    &:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--theme-color) 75%, transparent);
      outline-offset: 2px;
    }

    &.is-solid {
      color: var(--art-primary-btn-fg);
      background: var(--art-primary-btn-bg);

      &:hover {
        background: var(--art-primary-btn-hover);
      }
    }
  }

  .obs-kpis {
    display: grid;
    grid-template-columns: 1.35fr 1fr 1fr 1.15fr;
    padding: 6px 12px 14px;
  }

  .obs-kpi {
    display: flex;
    flex-direction: column;
    padding: 18px 20px;
    text-align: left;
    cursor: pointer;
    background: none;
    border: 0;
    border-radius: 12px;
    transition: background-color 0.16s;

    &:hover:not(:disabled) {
      background: var(--art-hover-color);
    }

    &:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
      outline-offset: -2px;
    }

    &.is-disabled {
      cursor: default;
      opacity: 0.72;
    }
  }

  .obs-kpi-label {
    font-size: 14px;
    color: var(--art-gray-600);
  }

  .obs-kpi-value {
    margin: 6px 0;
    font-size: 36px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
    color: var(--art-gray-900);
    letter-spacing: -0.03em;
  }

  .obs-kpi-foot {
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .obs-panels {
    display: grid;
    grid-template-columns: 1.75fr 1fr;
  }

  .obs-panel {
    padding: 26px 32px 40px;
    border-top: 1px solid var(--art-card-border);
  }

  .obs-panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;

    h2 {
      margin: 0;
      font-size: 17px;
      font-weight: 620;
      color: var(--art-gray-900);
    }
  }

  .obs-link-btn {
    padding: 0;
    font-size: 13px;
    color: var(--art-gray-600);
    cursor: pointer;
    background: transparent;
    border: none;
    transition: color 0.14s;

    &:hover {
      color: var(--art-gray-900);
    }

    &:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
      outline-offset: 2px;
      border-radius: 4px;
    }
  }

  .obs-panel-empty {
    padding: 28px 0;
    font-size: 14px;
    color: var(--art-gray-500);
  }

  .obs-muted {
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .obs-request {
    position: relative;
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr) 96px 76px 74px 78px;
    gap: 12px;
    align-items: center;
    height: 44px;
    padding: 0 12px;
    margin: 0 -12px;
    font-size: 14px;
    cursor: pointer;
    border-radius: 8px;

    &:hover {
      background: var(--art-hover-color);
    }

    &:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
      outline-offset: -2px;
    }

    &.is-bad {
      background: color-mix(in srgb, var(--art-danger) 7%, transparent);

      .obs-request-path {
        color: var(--art-danger);
      }
    }

    &.is-skeleton {
      grid-template-columns: 64px minmax(0, 320px);
      pointer-events: none;

      i {
        height: 10px;
        background: var(--art-hover-color);
        border-radius: 5px;
      }
    }
  }

  // 新请求从顶部推入：整列一起下移，超出部分裁掉，总高度不变
  .obs-requests {
    clip-path: inset(0 -12px);
  }

  // 新行短暂点亮：只改变叠加层的透明度，由合成器完成，不触发重绘
  .obs-request.is-new::before {
    position: absolute;
    inset: 0;
    pointer-events: none;
    content: '';
    background: color-mix(in srgb, var(--theme-color) 18%, transparent);
    border-radius: inherit;
    opacity: 0;
    animation: obs-row-lit 0.9s ease-out;
  }

  @keyframes obs-row-lit {
    from {
      opacity: 1;
    }
  }

  .obs-request-method {
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .obs-request-path {
    overflow: hidden;
    color: var(--art-gray-900);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .obs-request-user {
    color: var(--art-gray-600);
  }

  .obs-request-bar {
    height: 4px;
    overflow: hidden;
    background: var(--art-active-color);
    border-radius: 9px;

    i {
      display: block;
      height: 100%;
      background: var(--theme-color);
      border-radius: 9px;
    }
  }

  .obs-request-num {
    font-size: 13px;
    color: var(--art-gray-500);
    text-align: right;
  }

  .obs-node {
    display: flex;
    gap: 11px;
    align-items: center;
    height: 46px;
    font-size: 14px;
    border-bottom: 1px solid var(--art-card-border);
  }

  .obs-node-dot {
    width: 8px;
    height: 8px;
    border-radius: 9px;

    &.is-healthy {
      background: var(--art-success);
    }

    &.is-unhealthy {
      background: var(--art-danger);
    }

    &.is-unknown {
      background: var(--art-gray-400);
    }
  }

  .obs-node-name {
    flex: 1;
    font-weight: 520;
    color: var(--art-gray-900);
  }

  .obs-labs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;

    button {
      display: flex;
      gap: 9px;
      align-items: center;
      height: 46px;
      padding: 0 16px;
      font-size: 14px;
      font-weight: 520;
      color: var(--art-gray-800);
      cursor: pointer;
      background: var(--art-surface-subtle);
      border: 0;
      border-radius: 10px;

      &:hover {
        background: var(--art-active-color);
      }

      &:focus-visible {
        outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
        outline-offset: 2px;
      }

      // 个数为奇数时，最后一个占满整行
      &:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
    }
  }

  @media (width <= 800px) {
    .obs-hero {
      height: 440px;
      margin-top: 0;
    }

    // 小屏顶栏占据独立空间，首屏不再延伸到它下方
    .obs-hero-head {
      padding-top: 26px;
    }
  }

  @media (width <= 900px) {
    .obs-kpis {
      grid-template-columns: 1fr 1fr;
    }

    .obs-panels {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (width <= 640px) {
    .obs-hero-head {
      flex-direction: column;
      gap: 18px;
      padding: 24px 18px 0;
    }

    .obs-hero-title {
      font-size: 30px;
    }

    .obs-kpi,
    .obs-panel {
      padding-right: 18px;
      padding-left: 18px;
    }

    .obs-kpis {
      padding: 6px 2px 14px;
    }

    .obs-kpi-value {
      font-size: 32px;
    }

    .obs-request {
      grid-template-columns: 56px minmax(0, 1fr) 70px;
    }

    .obs-request-user,
    .obs-request-bar,
    .obs-request-num.is-time {
      display: none;
    }
  }
</style>
