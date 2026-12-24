<!-- Redis 分布式锁实验台（Obsidian Precision · 全幅发丝线工作台） -->
<template>
  <div class="obs-lab-page">
    <!-- 锁的示波器：最近 45 秒的持有情况，光高是剩余 TTL，排队越多光越暖 -->
    <LabStage
      ref="stageRef"
      title="分布式锁"
      desc="曲线的高度是锁的剩余时间，随时间向左流走。每个请求是一颗流星，没抢到锁的是暗红色。"
      :at="at"
      :ticks="ticks"
    >
      <template #figure>
        <template v-if="lockStatus.isLocked">
          <b>{{ Math.max(1, Math.ceil(remaining)) }} 秒</b>
          <span>剩余 TTL，{{ waiting }} 个请求在等</span>
        </template>
        <template v-else-if="held">
          <b>加锁中</b>
          <span>正在确认剩余 TTL，{{ waiting }} 个请求在等</span>
        </template>
        <template v-else>
          <b>空闲</b>
          <span>等待下一次加锁</span>
        </template>
      </template>
    </LabStage>

    <!-- 状态通栏指标带 -->
    <section class="lab-ribbon">
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">锁键名</div>
        <div class="art-mono text-sm text-g-800 mt-2 truncate">
          {{ lockStatus.lockKey || '-' }}
        </div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">正在进行的请求</div>
        <div class="lab-value">{{ inFlight }}</div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">本次打开后的结果</div>
        <div class="lab-value">
          {{ tally.acquired }}<small>次获取</small>{{ tally.rejected }}<small>次未获取</small>
        </div>
      </div>
    </section>

    <!-- 左右发丝线双栏 -->
    <section class="lab-split">
      <!-- 左侧交互操作区 -->
      <div class="lab-col lab-col-left">
        <!-- TryLock -->
        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">TRY LOCK</span>
            <h3 class="lab-block-title">方式一：TryLock（即时返回）</h3>
          </div>
          <p class="lab-block-desc">
            尝试获取锁，无论成功或失败都立即返回，不阻塞等待。适合防重复提交与快速失败场景。
          </p>
          <div class="flex flex-wrap items-center gap-2.5">
            <ElInputNumber
              v-model="tryLockHoldSeconds"
              :min="1"
              :max="30"
              :step="1"
              controls-position="right"
              style="width: 7.75rem"
            />
            <span class="text-xs text-g-500">持有秒数</span>
            <ElButton type="primary" :loading="tryLocking" @click="handleTryLock">
              TryLock 获取锁
            </ElButton>
          </div>
        </div>

        <!-- LockAsync -->
        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">LOCK ASYNC</span>
            <h3 class="lab-block-title">方式二：LockAsync（排队等待）</h3>
          </div>
          <p class="lab-block-desc">
            若锁被占用则轮询重试直至获取成功或超时，并由看门狗自动续期。适合串行关键资源操作。
          </p>
          <div class="flex flex-wrap items-center gap-2.5">
            <ElInputNumber
              v-model="waitLockHoldSeconds"
              :min="1"
              :max="15"
              :step="1"
              controls-position="right"
              style="width: 7rem"
            />
            <span class="text-xs text-g-500">持有(s)</span>
            <ElInputNumber
              v-model="waitLockWaitSeconds"
              :min="1"
              :max="30"
              :step="1"
              controls-position="right"
              style="width: 7rem"
            />
            <span class="text-xs text-g-500">超时(s)</span>
            <ElButton :loading="waitLocking" @click="handleWaitLock">LockAsync 等待获取</ElButton>
          </div>
        </div>

        <!-- 并发竞争 -->
        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">CONCURRENCY</span>
            <h3 class="lab-block-title">并发竞争演练</h3>
          </div>
          <p class="lab-block-desc">同时发出 3 路并发请求，直观验证互斥与排队行为。</p>
          <div class="flex flex-wrap gap-2">
            <ElButton
              :loading="concurrentTryLocking"
              :disabled="concurrentTryLocking || concurrentWaitLocking"
              @click="handleConcurrentTryLock"
            >
              并发 3 × TryLock
            </ElButton>
            <ElButton
              :loading="concurrentWaitLocking"
              :disabled="concurrentTryLocking || concurrentWaitLocking"
              @click="handleConcurrentWaitLock"
            >
              并发 3 × WaitLock
            </ElButton>
          </div>
        </div>

        <!-- 终端输出面板 -->
        <div class="lab-block lab-block-last">
          <div class="flex-cb mb-2">
            <span class="text-xs font-semibold uppercase tracking-wider text-g-500">
              实时执行回执
            </span>
            <button
              v-if="logs.length"
              type="button"
              class="text-xs text-g-500 hover:text-g-900 cursor-pointer bg-transparent border-0"
              @click="logs = []"
            >
              清空
            </button>
          </div>
          <div class="lab-terminal art-mono">
            <div v-if="!logs.length" class="text-g-500"
              >待命：触发上方任一操作查看 Redis 锁回执…</div
            >
            <div
              v-for="(line, idx) in logs"
              :key="idx"
              class="lab-terminal-line"
              :class="line.ok ? 'text-success' : 'text-warning'"
            >
              <span class="text-g-500 mr-2">[{{ line.time }}]</span>
              <span>{{ line.text }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧 C# 参考代码区 -->
      <div class="lab-col">
        <div class="mb-4">
          <h3 class="lab-block-title">后端 C# 调用参考</h3>
          <p class="lab-block-desc">基于 FreeRedis + Lua 原子脚本，支持 using 自动释放</p>
        </div>

        <div class="mb-5">
          <div class="text-xs font-medium text-g-700 mb-2">TryLock（立即返回）</div>
          <pre
            class="lab-code art-mono"
          ><code>using var locker = _cache.TryLock("my-resource", timeoutSeconds: 30);
if (locker == null)
    throw new BadRequestException("操作正在进行中，请稍后再试");

await DoSomethingAsync();</code></pre>
        </div>

        <div class="mb-5">
          <div class="text-xs font-medium text-g-700 mb-2">LockAsync（排队 + 看门狗续期）</div>
          <pre class="lab-code art-mono"><code>await using var locker = await _cache.LockAsync(
    "my-resource",
    timeout: TimeSpan.FromSeconds(30),
    waitTimeout: TimeSpan.FromSeconds(10),
    retryInterval: 200,
    enableWatchdog: true);

if (locker == null)
    throw new BadRequestException("获取锁超时");

await DoSomethingAsync();</code></pre>
        </div>

        <div class="lab-spec-list">
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">SetNx</span>
            <span>原子抢锁，严格保证单实例互斥</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">Lua Release</span>
            <span>校验唯一持有 Token 后释放，杜绝误删他人锁</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">Watchdog</span>
            <span>每 timeout/3 自动续租，防止长耗时任务提前过期</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { fetchTryLock, fetchWaitLock, fetchLockStatus } from '@/api/demo'
  import { usePagePolling } from '@/hooks/core/usePagePolling'
  import LabStage from '../modules/lab-stage.vue'
  import { useLockStage } from './modules/useLockStage'

  defineOptions({ name: 'DistributedLock' })

  const tryLockHoldSeconds = ref(5)
  const waitLockHoldSeconds = ref(3)
  const waitLockWaitSeconds = ref(10)

  const tryLocking = ref(false)
  const waitLocking = ref(false)
  const concurrentTryLocking = ref(false)
  const concurrentWaitLocking = ref(false)

  const logs = ref<{ time: string; text: string; ok: boolean }[]>([])
  const lockStatus = ref({ isLocked: false, lockKey: '', remainingTtlSeconds: 0 })

  const appendLog = (text: string, ok: boolean) => {
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    logs.value.unshift({ time, text, ok })
    if (logs.value.length > 20) logs.value.pop()
  }

  const refreshStatus = async () => {
    try {
      lockStatus.value = await fetchLockStatus()
    } catch {
      // 全局拦截器已处理
    }
  }

  const stageRef = ref<InstanceType<typeof LabStage>>()
  const { at, ticks, held, waiting, remaining, inFlight, tally, track } = useLockStage(lockStatus, {
    refresh: () => void refreshStatus(),
    pulse: (value) => stageRef.value?.pulse(value)
  })

  const handleTryLock = async () => {
    tryLocking.value = true
    try {
      const res = await track('try', fetchTryLock({ holdSeconds: tryLockHoldSeconds.value }))
      appendLog(
        `TryLock: ${res.message}${res.acquired ? ` (持有 ${res.heldForMs}ms)` : ''}`,
        Boolean(res.acquired)
      )
      await refreshStatus()
    } catch {
      // 全局拦截器已处理
    } finally {
      tryLocking.value = false
    }
  }

  const handleWaitLock = async () => {
    waitLocking.value = true
    try {
      const res = await track(
        'wait',
        fetchWaitLock({
          holdSeconds: waitLockHoldSeconds.value,
          waitSeconds: waitLockWaitSeconds.value
        })
      )
      appendLog(
        `LockAsync: ${res.message}${res.acquired ? ` (持有 ${res.heldForMs}ms)` : ''}`,
        Boolean(res.acquired)
      )
      await refreshStatus()
    } catch {
      // 全局拦截器已处理
    } finally {
      waitLocking.value = false
    }
  }

  const handleConcurrentTryLock = async () => {
    if (concurrentTryLocking.value || concurrentWaitLocking.value) return
    concurrentTryLocking.value = true
    try {
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          track('try', fetchTryLock({ holdSeconds: 5 })).catch(() => ({
            acquired: false,
            message: '请求失败',
            lockKey: '',
            heldForMs: 0
          }))
        )
      )
      results.forEach((r, i) =>
        appendLog(`并发 TryLock #${i + 1}: ${r.message}`, Boolean(r.acquired))
      )
      await refreshStatus()
    } finally {
      concurrentTryLocking.value = false
    }
  }

  const handleConcurrentWaitLock = async () => {
    if (concurrentTryLocking.value || concurrentWaitLocking.value) return
    concurrentWaitLocking.value = true
    try {
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          track('wait', fetchWaitLock({ holdSeconds: 2, waitSeconds: 15 })).catch(() => ({
            acquired: false,
            message: '请求失败',
            lockKey: '',
            heldForMs: 0
          }))
        )
      )
      results.forEach((r, i) =>
        appendLog(`并发 WaitLock #${i + 1}: ${r.message}`, Boolean(r.acquired))
      )
      await refreshStatus()
    } finally {
      concurrentWaitLocking.value = false
    }
  }

  usePagePolling(refreshStatus, 2000)
</script>

<style lang="scss" scoped>
  @use '../modules/lab';
</style>
