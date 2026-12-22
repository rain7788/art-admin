<!-- 总览指挥舱：星空首屏 + 请求曲线，指标、请求流与基础设施均为真实数据 -->
<template>
  <div class="obs-console">
    <section class="obs-hero" :class="{ 'is-pending': !loaded, 'is-day': !isDark }">
      <ArtStarfield
        :key="String(isDark)"
        :day="!isDark"
        :count="1500"
        :speed="refreshing ? 4 : 0.7"
        :enter-speed="9"
        :nebula="0.85"
        :origin="[0.62, 0.12]"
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
          <button type="button" class="obs-hero-btn is-solid" @click="goPath('/system/log')">
            查看日志
          </button>
        </div>
      </div>
      <RequestTrend class="mt-2" :data="hourlyCounts" :ready="loaded" />
    </section>

    <section class="obs-kpis" :class="{ 'is-pending': !loaded }">
      <button
        v-for="kpi in kpis"
        :key="kpi.label"
        type="button"
        class="obs-kpi"
        @click="goPath(kpi.to)"
      >
        <span class="obs-kpi-label">{{ kpi.label }}</span>
        <span class="obs-kpi-value">{{ kpi.value }}</span>
        <span class="obs-kpi-foot">{{ kpi.foot }}</span>
      </button>
    </section>

    <section class="obs-panels">
      <div class="obs-panel is-main">
        <div class="obs-panel-head">
          <h2>最近请求</h2>
          <button type="button" class="obs-link-btn" @click="goPath('/system/log')">
            全部日志
          </button>
        </div>
        <!-- 首次加载占位：行高与真实数据一致，数据返回后页面高度不变 -->
        <template v-if="!loaded">
          <div v-for="n in rowCount" :key="n" class="obs-request is-skeleton"><i /><i /></div>
        </template>
        <div
          v-for="item in recentLogs.slice(0, rowCount)"
          :key="item.id"
          class="obs-request"
          :class="{ 'is-bad': (item.statusCode || 0) >= 500 }"
          @click="goPath('/system/log')"
        >
          <span class="obs-request-method art-mono">{{ item.requestMethod }}</span>
          <span class="obs-request-path art-mono">{{ item.requestPath }}</span>
          <span class="obs-request-user">{{ item.userName }}</span>
          <span class="obs-request-bar"><i :style="{ width: elapsedWidth(item.elapsed) }" /></span>
          <span class="obs-request-num art-mono">{{ Math.round(item.elapsed || 0) }} ms</span>
          <span class="obs-request-num is-time art-mono">{{
            formatShortTime(item.timestamp)
          }}</span>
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

        <div class="obs-panel-head mt-8"><h2>实验室</h2></div>
        <div class="obs-labs">
          <button type="button" @click="goPath('/demo/distributed-lock')">
            <ArtSvgIcon icon="ri:lock-line" />分布式锁
          </button>
          <button type="button" @click="goPath('/demo/delay-queue')">
            <ArtSvgIcon icon="ri:timer-line" />延迟队列
          </button>
          <button type="button" @click="goPath('/demo/message-queue')">
            <ArtSvgIcon icon="ri:mail-send-line" />消息队列
          </button>
          <button type="button" @click="openExternal(WEB_LINKS.SWAGGER)">
            <ArtSvgIcon icon="ri:code-s-slash-line" />API 文档
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { TransitionPresets } from '@vueuse/core'
  import { fetchGetUserList, fetchGetRoleList, fetchGetMenuTree } from '@/api/system-manage'
  import { fetchLogList, type SysLogItem } from '@/api/system-log'
  import { fetchLockStatus, fetchQueueStatus, fetchDelayQueueStatus } from '@/api/demo'
  import ArtStarfield from '@/components/core/effects/art-starfield/index.vue'
  import { useSettingStore } from '@/store/modules/setting'
  import { useUiScale } from '@/hooks/core/useUiScale'
  import { WEB_LINKS } from '@/utils/constants'
  import request from '@/utils/http'
  import RequestTrend, { type HourlyCount } from './modules/request-trend.vue'

  defineOptions({ name: 'Console' })

  /** 最近请求展示条数范围 */
  const MIN_ROWS = 6
  const MAX_ROWS = 14

  const { isDark } = storeToRefs(useSettingStore())
  const router = useRouter()
  const refreshing = ref(false)
  /** 首次数据是否已返回，返回前只占位不显示默认值 */
  const loaded = ref(false)

  const metrics = reactive({
    userTotal: 0,
    roleTotal: 0,
    menuCount: 0,
    permissionCount: 0,
    todayLogTotal: 0,
    /** 参与统计的最近请求条数 */
    sampleSize: 0,
    failedCount: 0,
    avgElapsed: 0,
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
  const recentLogs = ref<SysLogItem[]>([])
  const hourlyCounts = ref<HourlyCount[]>([])
  /** 日志接口是否请求失败，失败时不展示"运行平稳"一类结论 */
  const logsFailed = ref(false)

  /** 统计最近 12 小时（含当前小时）每小时的请求量 */
  const buildHourlyCounts = (logs: SysLogItem[]): HourlyCount[] => {
    const countMap = new Map<number, number>()
    for (const log of logs) {
      const hour = new Date(log.timestamp).getHours()
      if (!Number.isNaN(hour)) countMap.set(hour, (countMap.get(hour) || 0) + 1)
    }
    const currentHour = new Date().getHours()
    return Array.from({ length: 12 }, (_, i) => {
      const hour = (currentHour - 11 + i + 24) % 24
      return { hour: String(hour).padStart(2, '0'), count: countMap.get(hour) || 0 }
    })
  }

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

  const isErrorLog = (log: SysLogItem): boolean =>
    (log.statusCode ?? 0) >= 500 || log.level === 'Error' || log.level === 'Fatal'

  /** silent：后台静默更新，不显示刷新状态 */
  const loadCockpitData = async (silent = false) => {
    refreshing.value = !silent
    const healthStart = performance.now()

    const [userRes, roleRes, menuRes, logRes, healthRes, lockRes, queueRes, delayRes] =
      await Promise.allSettled([
        fetchGetUserList({ pageIndex: 1, pageSize: 1 }),
        fetchGetRoleList({ pageIndex: 1, pageSize: 1 }),
        fetchGetMenuTree(),
        fetchLogList({ queryDate: getLocalToday(), pageIndex: 1, pageSize: 100 }),
        request.get<{ status?: string; checks?: Record<string, { status?: string }> }>({
          url: '/common/health/ready',
          showErrorMessage: false
        }),
        fetchLockStatus(),
        fetchQueueStatus(),
        fetchDelayQueueStatus()
      ])

    if (userRes.status === 'fulfilled') {
      metrics.userTotal = userRes.value?.total ?? 0
    }
    if (roleRes.status === 'fulfilled') {
      metrics.roleTotal = roleRes.value?.total ?? 0
    }
    if (menuRes.status === 'fulfilled' && Array.isArray(menuRes.value)) {
      const counts = countMenusAndPerms(menuRes.value)
      metrics.menuCount = counts.menus
      metrics.permissionCount = counts.perms
    }

    logsFailed.value = logRes.status === 'rejected'
    if (logRes.status === 'fulfilled') {
      const list = Array.isArray(logRes.value?.data) ? logRes.value.data : []
      const elapsedList = list.flatMap((x) => (typeof x.elapsed === 'number' ? [x.elapsed] : []))
      metrics.todayLogTotal = logRes.value?.total ?? list.length
      metrics.sampleSize = list.length
      metrics.failedCount = list.filter(isErrorLog).length
      metrics.avgElapsed = elapsedList.length
        ? Math.round(elapsedList.reduce((sum, x) => sum + x, 0) / elapsedList.length)
        : 0
      recentLogs.value = list.slice(0, MAX_ROWS)
      hourlyCounts.value = buildHourlyCounts(list)
    } else if (!hourlyCounts.value.length) {
      hourlyCounts.value = buildHourlyCounts([])
    }

    metrics.healthLatency = Math.max(1, Math.round(performance.now() - healthStart))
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
    return metrics.failedCount ? `${metrics.failedCount} 个请求失败，建议查看` : '一切运行平稳'
  })

  const heroSubtitle = computed(() => {
    const { sampleSize, failedCount, avgElapsed } = metrics
    if (logsFailed.value) return '请稍后刷新重试'
    if (!sampleSize) return '今天还没有请求记录'
    const rate = failedCount ? (((sampleSize - failedCount) / sampleSize) * 100).toFixed(1) : '100'
    return `最近 ${sampleSize} 条请求中 ${rate}% 正常，平均响应 ${avgElapsed} ms`
  })

  // 数字从当前值滚动到新值；减弱动态效果时直接显示结果
  const reducedMotion = usePreferredReducedMotion()
  const rolling = useTransition(
    () => [metrics.todayLogTotal, metrics.userTotal, metrics.menuCount, metrics.queuePending],
    {
      duration: 1100,
      transition: TransitionPresets.easeOutExpo,
      disabled: computed(() => reducedMotion.value === 'reduce')
    }
  )

  const kpis = computed(() => {
    const [logs, users, menus, pending] = rolling.value.map((n) => Math.round(n).toLocaleString())
    return [
      { label: '今日请求', value: logs, foot: `平均 ${metrics.avgElapsed} ms`, to: '/system/log' },
      { label: '用户', value: users, foot: `${metrics.roleTotal} 个角色`, to: '/system/user' },
      {
        label: '菜单',
        value: menus,
        foot: `${metrics.permissionCount} 项按钮权限`,
        to: '/system/menu'
      },
      {
        label: '待消费消息',
        value: pending,
        foot: `延迟队列 ${metrics.delayTotal} · 锁${metrics.isLocked ? '占用中' : '空闲'}`,
        to: '/demo/message-queue'
      }
    ]
  })

  // 高屏多展示几条最近请求，避免下方大片留白
  const uiScale = useUiScale()
  const { height: viewportHeight } = useWindowSize()
  const rowCount = computed(() => {
    const extra = Math.floor((viewportHeight.value / uiScale.value - 900) / 48)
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

  const openExternal = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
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

  // 首屏固定为深空场景，不随明暗主题变化
  .obs-hero {
    position: relative;
    // 星空延伸到顶栏后方
    padding-top: var(--art-header-height);
    margin-top: calc(var(--art-header-height) * -1);
    overflow: hidden;
    color: #eef9f6;
    background: #03080a;
    isolation: isolate;

    > canvas {
      z-index: -2;
    }

    // 标题与图表区域压暗星空，避免星点干扰文字和数据
    &::after {
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      content: '';
      background:
        linear-gradient(90deg, rgb(3 8 10 / 82%), rgb(3 8 10 / 30%) 46%, transparent 72%),
        linear-gradient(0deg, rgb(3 8 10 / 70%), transparent 34%);
    }
  }

  // 晨曦：浅色主题下的首屏
  .obs-hero.is-day {
    --trend-line: #0a8a7d;
    --trend-glow: rgb(16 184 164 / 45%);
    --trend-fill: #10b8a4;
    --trend-grid: rgb(8 60 56 / 9%);
    --trend-tick: #3f6a65;
    --trend-cross: rgb(8 60 56 / 30%);
    --trend-dot: #0b7d72;
    --trend-dot-ring: #fff;

    color: #08302c;
    background: #e6f6f4;

    &::after {
      background:
        linear-gradient(90deg, rgb(244 252 251 / 88%), rgb(244 252 251 / 40%) 40%, transparent 66%),
        linear-gradient(0deg, var(--default-bg-color), transparent 30%);
    }

    .obs-hero-sub {
      color: #35605b;
    }

    .obs-hero-btn:not(.is-solid) {
      color: #0b4640;
      background: rgb(255 255 255 / 62%);
      backdrop-filter: blur(10px);

      &:hover {
        background: rgb(255 255 255 / 88%);
      }
    }
  }

  .obs-hero-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 36px 32px 0;
  }

  .obs-hero-title {
    margin: 0;
    font-size: 40px;
    font-weight: 640;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }

  .obs-hero-sub {
    margin: 10px 0 0;
    font-size: 16px;
    color: #b9d6d0;
    text-wrap: balance;
  }

  .obs-hero-actions {
    display: flex;
    gap: 8px;
  }

  .obs-hero-btn {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    height: 40px;
    padding: 0 18px;
    font-size: 14px;
    font-weight: 550;
    color: #dcebe7;
    cursor: pointer;
    background: rgb(255 255 255 / 7%);
    border: 0;
    border-radius: 9px;
    transition: background-color 0.16s;

    &:hover {
      background: rgb(255 255 255 / 13%);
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
    border-bottom: 1px solid var(--art-card-border);
  }

  .obs-kpi {
    display: flex;
    flex-direction: column;
    padding: 26px 32px;
    text-align: left;
    cursor: pointer;
    background: none;
    border: 0;
    border-right: 1px solid var(--art-card-border);
    transition: background-color 0.16s;

    &:last-child {
      border-right: 0;
    }

    &:hover {
      background: var(--art-hover-color);
    }
  }

  .obs-kpi-label {
    font-size: 15px;
    color: var(--art-gray-600);
  }

  .obs-kpi-value {
    margin: 8px 0;
    font-size: 46px;
    font-weight: 620;
    line-height: 1.1;
    color: var(--art-gray-900);
    letter-spacing: -0.03em;
  }

  .obs-kpi-foot {
    font-size: 14px;
    color: var(--art-gray-500);
  }

  .obs-panels {
    display: grid;
    grid-template-columns: 1.75fr 1fr;
  }

  .obs-panel {
    padding: 26px 32px 40px;

    &.is-main {
      border-right: 1px solid var(--art-card-border);
    }
  }

  .obs-panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;

    h2 {
      margin: 0;
      font-size: 19px;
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
  }

  .obs-muted {
    font-size: 14px;
    color: var(--art-gray-500);
  }

  .obs-request {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr) 96px 76px 74px 78px;
    gap: 12px;
    align-items: center;
    height: 48px;
    padding: 0 12px;
    margin: 0 -12px;
    font-size: 15px;
    cursor: pointer;
    border-radius: 8px;

    &:hover {
      background: var(--art-hover-color);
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
    height: 50px;
    font-size: 15px;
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
      height: 50px;
      padding: 0 16px;
      font-size: 15px;
      font-weight: 520;
      color: var(--art-gray-800);
      cursor: pointer;
      background: var(--art-surface-subtle);
      border: 0;
      border-radius: 10px;

      &:hover {
        background: var(--art-active-color);
      }
    }
  }

  @media (width <= 800px) {
    .obs-hero {
      padding-top: 0;
      margin-top: 0;
    }
  }

  @media (width <= 900px) {
    .obs-kpis {
      grid-template-columns: 1fr 1fr;
    }

    .obs-kpi {
      border-bottom: 1px solid var(--art-card-border);

      &:nth-child(2n) {
        border-right: 0;
      }
    }

    .obs-panels {
      grid-template-columns: minmax(0, 1fr);
    }

    .obs-panel.is-main {
      border-right: 0;
      border-bottom: 1px solid var(--art-card-border);
    }
  }

  @media (width <= 640px) {
    .obs-hero-head {
      flex-direction: column;
      gap: 18px;
      padding: 26px 18px 0;
    }

    .obs-hero-title {
      font-size: 30px;
    }

    .obs-kpi,
    .obs-panel {
      padding-right: 18px;
      padding-left: 18px;
    }

    .obs-kpi-value {
      font-size: 36px;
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
