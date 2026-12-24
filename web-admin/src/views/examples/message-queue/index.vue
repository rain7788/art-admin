<!-- Redis 消息队列实验台（Obsidian Precision · 全幅发丝线工作台） -->
<template>
  <div class="obs-lab-page">
    <!-- 曲线的长度就是排队的消息数，由右端的后台消费者逐条取走 -->
    <LabStage
      ref="stageRef"
      title="消息队列"
      desc="曲线越长，排队的消息越多。后台 Worker 从右端逐条取走。"
      :at="at"
      :ticks="ticks"
    >
      <template #figure>
        <b>{{ shown.toLocaleString() }}</b>
        <span>条消息待消费</span>
      </template>
    </LabStage>

    <section class="lab-ribbon">
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">本次打开后入队</div>
        <div class="lab-value">{{ sentCount }}</div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">后台消费者</div>
        <div class="flex-c gap-2 mt-2.5 min-w-0">
          <span class="size-2 rounded-full bg-success shrink-0" />
          <span
            class="art-mono text-sm font-medium text-success whitespace-nowrap truncate"
            title="DemoMessageQueueWorker · Active"
          >
            DemoMessageQueueWorker
          </span>
        </div>
      </div>
      <div class="lab-ribbon-cell">
        <div class="lab-ribbon-label">单轮窗口 / 处理间隔</div>
        <div class="art-mono text-sm font-medium text-g-800 mt-2.5">30s / 100ms</div>
      </div>
    </section>

    <section class="lab-split">
      <div class="lab-col lab-col-left">
        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">LPUSH</span>
            <h3 class="lab-block-title">单条入队</h3>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 mt-3">
            <ElInput
              v-model="messageInput"
              placeholder="输入消息负载，回车立即入队…"
              style="width: 18.75rem"
              @keyup.enter="handleEnqueue"
            />
            <ElButton type="primary" :loading="sending" @click="handleEnqueue">发送消息</ElButton>
          </div>
        </div>

        <div class="lab-block">
          <div class="lab-block-head">
            <span class="lab-tag art-mono">BATCH</span>
            <h3 class="lab-block-title">批量压测推送</h3>
          </div>
          <p class="lab-block-desc">一次性批量推入多条测试消息，观察上方的曲线铺开又收短。</p>
          <div class="flex flex-wrap gap-2">
            <ElButton :loading="sending" @click="handleBatchSend(5)">推送 5 条</ElButton>
            <ElButton :loading="sending" @click="handleBatchSend(20)">推送 20 条</ElButton>
            <ElButton :loading="sending" @click="handleBatchSend(100)">推送 100 条</ElButton>
          </div>
        </div>

        <div class="lab-block lab-block-last">
          <div class="text-xs font-semibold uppercase tracking-wider text-g-500 mb-2">
            操作回执
          </div>
          <div class="lab-terminal art-mono">
            <div v-if="!logs.length" class="text-g-500">
              待命：发送消息后，后台 Worker 每 100ms 自动 RPOP 一批（日志关键字 [DemoQueue]）…
            </div>
            <div v-for="(line, i) in logs" :key="i" class="text-g-800">
              <span class="text-g-500 mr-2">[{{ line.time }}]</span>
              <span>{{ line.text }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="lab-col">
        <div class="mb-4">
          <h3 class="lab-block-title">后端接口与调度机制</h3>
          <p class="text-xs text-g-500 mt-1"
            >零额外 MQ 中间件依赖，直接复用 Redis 与内置任务调度器</p
          >
        </div>

        <div class="lab-spec-list">
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">POST /enqueue</span>
            <span>使用 Redis LPUSH 从左侧写入消息，支持批量 100 条</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">GET /status</span>
            <span>使用 Redis LLEN 实时查询当前堆积长度</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">AddLongRunningTask</span>
            <span>分布式锁保护单 Pod 消费，30s 窗口后自动轮换释放</span>
          </div>
          <div class="lab-spec-item">
            <span class="art-mono text-xs text-theme">适用场景</span>
            <span>邮件/短信异步推送、请求削峰填谷、服务间轻量解耦</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchEnqueueMessage, fetchBatchEnqueueMessage, fetchQueueStatus } from '@/api/demo'

  import LabStage from '../modules/lab-stage.vue'
  import { useQueueStage } from './modules/useQueueStage'
  import { usePagePolling } from '@/hooks/core/usePagePolling'

  defineOptions({ name: 'MessageQueue' })

  const messageInput = ref('')
  const queueLength = ref(0)
  const sentCount = ref(0)
  const stageRef = ref<InstanceType<typeof LabStage>>()
  const { at, ticks, shown, push } = useQueueStage(queueLength, (value) =>
    stageRef.value?.pulse(value)
  )
  const sending = ref(false)
  const logs = ref<{ time: string; text: string }[]>([])

  const appendLog = (text: string) => {
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    logs.value.unshift({ time, text })
    if (logs.value.length > 20) logs.value.pop()
  }

  const handleEnqueue = async () => {
    if (!messageInput.value.trim()) {
      ElMessage.warning('请输入消息内容')
      return
    }

    sending.value = true
    try {
      const payload = messageInput.value
      await fetchEnqueueMessage({ message: payload })
      ElMessage.success('消息已入队')
      appendLog(`LPUSH 成功: "${payload}"`)
      push(1)
      sentCount.value += 1
      messageInput.value = ''
      await refreshQueueStatus()
    } catch {
      // 全局拦截器已处理
    } finally {
      sending.value = false
    }
  }

  const refreshQueueStatus = async () => {
    try {
      const res = await fetchQueueStatus()
      queueLength.value = res.queueLength || 0
    } catch (error) {
      console.error('获取队列状态失败', error)
    }
  }

  const handleBatchSend = async (count: number) => {
    sending.value = true
    try {
      const messages = Array.from(
        { length: count },
        (_, i) => `批量测试消息 ${i + 1}/${count} - ${new Date().toLocaleTimeString()}`
      )
      await fetchBatchEnqueueMessage({ messages })
      ElMessage.success(`已批量发送 ${count} 条消息`)
      appendLog(`BATCH LPUSH × ${count} 完成`)
      push(count)
      sentCount.value += count
      await refreshQueueStatus()
    } catch {
      // 全局拦截器已处理
    } finally {
      sending.value = false
    }
  }

  // 队列有消息时加密查询，便于看清消费过程；清空后恢复 2 秒一次
  usePagePolling(refreshQueueStatus, () => (shown.value ? 600 : 2000))
</script>

<style lang="scss" scoped>
  @use '../modules/lab';
</style>
