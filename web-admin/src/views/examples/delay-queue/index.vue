<!-- Redis 延迟消息队列实验台（Obsidian Precision · 全幅发丝线工作台） -->
<template>
  <div class="obs-lab-page">
    <!-- 每条消息是一个波峰，向左靠近到期时刻，抵达后被后台 Worker 取走 -->
    <LabStage
      ref="stageRef"
      title="延迟队列"
      desc="每个波峰是一条延迟消息，向左移动，抵达左端时到期，由后台 Worker 用 Lua 脚本原子取走。"
      :at="at"
      :ticks="ticks"
    >
      <template #figure>
        <template v-if="next">
          <b>{{ next.seconds }} 秒</b>
          <span class="delay-next">{{ next.message }}</span>
        </template>
        <template v-else>
          <b>空</b>
          <span>没有等待到期的消息</span>
        </template>
      </template>
    </LabStage>

    <!-- 队列指标通栏带 -->
    <section class="lab-ribbon">
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">总消息数</div>
        <div class="lab-value">{{ status.totalCount }}</div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">已到期（待消费）</div>
        <div class="lab-value" :class="status.readyCount ? 'text-danger' : 'text-g-900'">{{
          status.readyCount
        }}</div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">等待到期</div>
        <div class="lab-value text-warning">
          {{ status.pendingCount }}
        </div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">下一条到期时间</div>
        <div class="art-mono text-sm font-medium text-g-800 mt-2.5">
          {{ status.nextFireAtUtc ? formatTime(status.nextFireAtUtc) : '暂无待触发任务' }}
        </div>
      </div>
    </section>

    <!-- 双栏工作台 -->
    <section class="lab-split">
      <div class="lab-col lab-col-left">
        <!-- 投递 -->
        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">PUBLISH</span>
            <h3 class="lab-block-title">投递延迟任务</h3>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 mt-3">
            <ElInput
              v-model="messageInput"
              placeholder="消息负载，如：order:timeout:9001"
              style="width: 16.25rem"
              @keyup.enter="handleEnqueue"
            />
            <ElInputNumber
              v-model="delaySeconds"
              :min="1"
              :max="300"
              :step="5"
              controls-position="right"
              style="width: 7rem"
            />
            <span class="text-xs text-g-500">秒后到期</span>
            <ElButton type="primary" :loading="sending" @click="handleEnqueue">投递</ElButton>
          </div>
          <div class="flex flex-wrap gap-2 mt-3">
            <ElButton
              size="small"
              :loading="batchSending"
              :disabled="batchSending"
              @click="handleBatchSend(5, 10)"
            >
              5 条 · 10s
            </ElButton>
            <ElButton
              size="small"
              :loading="batchSending"
              :disabled="batchSending"
              @click="handleBatchSend(10, 30)"
            >
              10 条 · 30s
            </ElButton>
            <ElButton
              size="small"
              :loading="batchSending"
              :disabled="batchSending"
              @click="handleGradient"
            >
              梯度 5/15/30/60s
            </ElButton>
          </div>
        </div>

        <!-- 队列预览 -->
        <div class="lab-block lab-block-last">
          <div class="flex-cb mb-3">
            <div>
              <h3 class="lab-block-title">队列消息预览（只读不消费）</h3>
              <p class="text-xs text-g-500 mt-0.5">
                后台 Worker 每 500ms 自动原子拉取到期消息，可在系统日志检索 [DemoDelayQueue]
              </p>
            </div>
          </div>

          <ElTable
            v-if="previewList.length"
            :data="previewList"
            size="small"
            max-height="320"
            class="lab-preview-table"
          >
            <ElTableColumn label="消息内容" prop="message" min-width="190" show-overflow-tooltip />
            <ElTableColumn label="状态" width="84">
              <template #default="{ row }">
                <ElTag :type="row.isReady ? 'success' : 'warning'" size="small">
                  {{ row.isReady ? '已到期' : '等待中' }}
                </ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn label="到期时间" width="110">
              <template #default="{ row }">
                <span class="art-mono text-xs text-g-600">{{ formatTime(row.fireAtUtc) }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn label="剩余" width="76" align="right">
              <template #default="{ row }">
                <span v-if="row.isReady" class="art-mono text-xs text-success">可消费</span>
                <span v-else class="art-mono text-xs text-warning">
                  {{ row.remainingSeconds.toFixed(0) }}s
                </span>
              </template>
            </ElTableColumn>
          </ElTable>
          <div v-else class="lab-empty">当前延迟队列为空，投递任务后将实时呈现在此。</div>
        </div>
      </div>

      <!-- 右侧后端调用参考 -->
      <div class="lab-col">
        <div class="mb-4">
          <h3 class="lab-block-title">后端 C# 调用参考</h3>
          <p class="text-xs text-g-500 mt-1"
            >ZRANGEBYSCORE + ZREM 封装在单次 Lua 脚本中，多节点并发安全</p
          >
        </div>

        <div class="mb-5">
          <div class="text-xs font-medium text-g-700 mb-2">投递延迟消息</div>
          <pre
            class="lab-code art-mono"
          ><code>_cache.DelayQueuePublish("order:timeout", orderId, TimeSpan.FromSeconds(10));

_cache.DelayQueuePublishBatch(
    "notify:batch", messages, TimeSpan.FromMinutes(5), overwrite: false);</code></pre>
        </div>

        <div class="mb-5">
          <div class="text-xs font-medium text-g-700 mb-2">原子消费到期消息</div>
          <pre
            class="lab-code art-mono"
          ><code>var messages = _cache.DelayQueueConsume("order:timeout", maxCount: 20);
foreach (var msg in messages)
{
    await CloseTimeoutOrder(msg);
}</code></pre>
        </div>

        <div class="lab-spec-list">
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">ZADD</span>
            <span>score 存 Unix 毫秒时间戳，member 存任务负载</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">Lua Atomic</span>
            <span>单脚本取出并移除到期项，避免多 Pod 重复消费</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">适用场景</span>
            <span>订单超时关单、异步退避重试、定时提醒推送</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import {
    fetchDelayEnqueue,
    fetchDelayBatchEnqueue,
    fetchDelayQueueStatus,
    fetchDelayQueuePreview
  } from '@/api/demo'

  import LabStage from '../modules/lab-stage.vue'
  import { useDelayStage, type DelayMessage } from './modules/useDelayStage'
  import { usePagePolling } from '@/hooks/core/usePagePolling'

  defineOptions({ name: 'DelayQueue' })

  const messageInput = ref('')
  const delaySeconds = ref(10)
  const sending = ref(false)
  const batchSending = ref(false)

  const status = ref({
    totalCount: 0,
    readyCount: 0,
    pendingCount: 0,
    nextFireAtUtc: null as string | null
  })
  const previewList = shallowRef<DelayMessage[]>([])
  const stageRef = ref<InstanceType<typeof LabStage>>()
  const { at, ticks, next } = useDelayStage(previewList, (value) => stageRef.value?.pulse(value))

  const formatTime = (utcStr: string) => {
    if (!utcStr) return '-'
    const d = new Date(utcStr.endsWith('Z') ? utcStr : utcStr + 'Z')
    return d.toLocaleTimeString('zh-CN', { hour12: false })
  }

  /** 内容相同的消息会互相覆盖，精确到毫秒以免连续投递的两批重名 */
  const timeStamp = () => {
    const d = new Date()
    const ms = String(d.getMilliseconds()).padStart(3, '0')
    return `${d.toLocaleTimeString('zh-CN', { hour12: false })}.${ms}`
  }

  const refreshStatus = async () => {
    try {
      status.value = await fetchDelayQueueStatus()
    } catch {
      // 全局拦截器已处理
    }
  }

  const refreshPreview = async () => {
    try {
      previewList.value = await fetchDelayQueuePreview(30)
    } catch {
      // 全局拦截器已处理
    }
  }

  const refreshAll = async () => {
    await Promise.all([refreshStatus(), refreshPreview()])
  }

  const handleEnqueue = async () => {
    if (!messageInput.value.trim()) {
      ElMessage.warning('请输入消息内容')
      return
    }
    sending.value = true
    try {
      await fetchDelayEnqueue({
        message: messageInput.value,
        delaySeconds: delaySeconds.value
      })
      ElMessage.success(`已投递，${delaySeconds.value}s 后到期`)
      messageInput.value = ''
      await refreshAll()
    } catch {
      // 全局拦截器已处理
    } finally {
      sending.value = false
    }
  }

  const handleBatchSend = async (count: number, delay: number) => {
    batchSending.value = true
    try {
      const stamp = timeStamp()
      const messages = Array.from(
        { length: count },
        (_, i) => `延迟测试 ${i + 1}/${count} - ${stamp}`
      )
      await fetchDelayBatchEnqueue({ messages, delaySeconds: delay })
      ElMessage.success(`已批量投递 ${count} 条，${delay}s 后到期`)
      await refreshAll()
    } catch {
      // 全局拦截器已处理
    } finally {
      batchSending.value = false
    }
  }

  const handleGradient = async () => {
    batchSending.value = true
    try {
      const delays = [5, 15, 30, 60]
      for (const d of delays) {
        await fetchDelayEnqueue({
          message: `梯度消息 · ${d}s 后到期 - ${timeStamp()}`,
          delaySeconds: d
        })
      }
      ElMessage.success('已投递 4 条梯度延迟消息')
      await refreshAll()
    } catch {
      // 全局拦截器已处理
    } finally {
      batchSending.value = false
    }
  }

  usePagePolling(refreshAll, 2000)
</script>

<style lang="scss" scoped>
  @use '../modules/lab';

  // 消息内容可能很长，读数区只占右侧一角
  .delay-next {
    display: block;
    max-width: 22em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .lab-preview-table {
    --el-table-bg-color: transparent;
    --el-table-tr-bg-color: transparent;
    --el-table-header-bg-color: transparent;
  }

  .lab-empty {
    padding: 28px 16px;
    font-size: 14px;
    color: var(--art-gray-500);
    text-align: center;
    background: var(--art-surface-subtle);
    border-radius: 8px;
  }
</style>
