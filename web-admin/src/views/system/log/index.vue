<!-- 系统日志管理页面（Obsidian Precision · 全幅无框 + 组合查询 + 右侧详情抽屉） -->
<template>
  <div class="log-page obs-list-page">
    <header class="obs-list-head">
      <div>
        <h1 class="obs-list-title">系统日志</h1>
        <p class="obs-list-sub"
          >基于 Serilog 按日分表存储的结构化请求与异常审计记录，点击任意行查看详情。</p
        >
      </div>
      <div class="flex-c gap-2">
        <button type="button" class="obs-icon-refresh" title="刷新日志" @click="refreshData">
          <ArtSvgIcon icon="ri:refresh-line" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>
    </header>

    <ArtFilterBar
      searchable
      :active="hasFilter"
      :pending="hasPending"
      @search="applySearch"
      @clear="resetAllFilters"
    >
      <ElDatePicker
        v-model="queryDate"
        type="date"
        value-format="YYYY-MM-DD"
        :clearable="false"
        style="width: 9.125rem"
        @change="applySearch"
      />
      <ElInput
        v-model.trim="searchForm.keyword"
        :class="{ 'is-on': searchParams.keyword }"
        placeholder="搜索消息关键字"
        clearable
        style="width: 12.5rem"
        @keyup.enter="applySearch"
        @clear="applySearch"
      >
        <template #prefix>
          <ArtSvgIcon icon="ri:search-line" class="text-sm text-g-500" />
        </template>
      </ElInput>
      <ElSelect
        v-model="searchForm.level"
        placeholder="全部级别"
        clearable
        style="width: 7.5rem"
        :class="{ 'is-on': searchParams.level }"
        @change="applySearch"
      >
        <ElOption
          v-for="item in levelOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </ElSelect>
      <ElSelect
        v-model="searchForm.statusCode"
        placeholder="全部状态码"
        clearable
        style="width: 8.125rem"
        :class="{ 'is-on': searchParams.statusCode }"
        @change="applySearch"
      >
        <ElOption v-for="code in statusCodePresets" :key="code" :label="code" :value="code" />
      </ElSelect>
      <ElInput
        v-model.trim="searchForm.requestPath"
        :class="{ 'is-on': searchParams.requestPath }"
        placeholder="请求路径"
        clearable
        style="width: 10rem"
        @keyup.enter="applySearch"
        @clear="applySearch"
      />
      <ElInput
        v-model.trim="searchForm.ipAddress"
        :class="{ 'is-on': searchParams.ipAddress }"
        placeholder="完整 IP 地址"
        clearable
        style="width: 8.75rem"
        @keyup.enter="applySearch"
        @clear="applySearch"
      />
    </ArtFilterBar>

    <!-- 全幅无框日志表（支持点击整行展开右侧详情抽屉） -->
    <ArtTable
      :loading="loading"
      :data="data as Record<string, any>[]"
      :columns="columns"
      :pagination="pagination"
      :empty-text="hasFilter ? '没有符合条件的日志' : undefined"
      :table-config="{ rowKey: 'id' }"
      :row-class-name="getRowClass"
      @row-click="handleRowClick"
      @pagination:size-change="handleSizeChange"
      @pagination:current-change="handleCurrentChange"
    />

    <!-- 日志详情右侧贴边抽屉 -->
    <LogDetailDrawer v-model:visible="detailVisible" :log-data="currentLogData" />
  </div>
</template>

<script setup lang="ts">
  import ArtFilterBar from '@/components/core/forms/art-filter-bar/index.vue'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import { fetchLogList, type SysLogItem, type SysLogListRequest } from '@/api/system-log'
  import LogDetailDrawer from './modules/log-detail-drawer.vue'

  defineOptions({ name: 'SystemLog' })

  const getLocalToday = (): string => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const detailVisible = ref(false)
  const currentLogData = ref<SysLogItem | null>(null)
  const queryDate = ref(getLocalToday())

  const levelOptions = [
    { label: 'Info', value: 'Information' },
    { label: 'Warning', value: 'Warning' },
    { label: 'Error', value: 'Error' },
    { label: 'Fatal', value: 'Fatal' }
  ]
  const statusCodePresets = [200, 400, 401, 403, 500]

  const searchForm = ref<
    Pick<SysLogListRequest, 'level' | 'keyword' | 'requestPath' | 'ipAddress' | 'statusCode'>
  >({
    level: undefined,
    keyword: undefined,
    requestPath: undefined,
    ipAddress: undefined,
    statusCode: undefined
  })

  const {
    columns,
    data,
    loading,
    pagination,
    getData,
    searchParams,
    resetSearchParams,
    handleSizeChange,
    handleCurrentChange,
    refreshData
  } = useTable({
    core: {
      apiFn: (params: any) => {
        const { pageIndex, pageSize, statusCode, ...rest } = params
        const transformedParams: SysLogListRequest = {
          ...rest,
          queryDate: queryDate.value || getLocalToday(),
          pageSize,
          pageIndex
        }
        if (statusCode !== undefined && statusCode !== '') {
          transformedParams.statusCode = Number(statusCode)
        }
        return fetchLogList(transformedParams)
      },
      apiParams: {
        ...searchForm.value
      },
      columnsFactory: () => [
        {
          prop: 'timestamp',
          label: '时间',
          width: 176,
          formatter: (row: any) =>
            h(
              'span',
              { class: 'art-mono text-xs text-g-600 whitespace-nowrap' },
              formatTimestamp(row.timestamp)
            )
        },
        {
          prop: 'statusCode',
          label: '状态',
          width: 88,
          formatter: (row: SysLogItem) =>
            h(
              'span',
              { class: ['log-status art-mono', getStatusTone(row.statusCode)] },
              row.statusCode ?? '-'
            )
        },
        {
          prop: 'requestPath',
          label: '请求',
          minWidth: 320,
          showOverflowTooltip: true,
          formatter: (row: SysLogItem) =>
            h('span', { class: 'art-mono' }, [
              h('span', { class: 'log-method' }, row.requestMethod || '-'),
              h('span', { class: 'log-path' }, row.requestPath || '-')
            ])
        },
        {
          prop: 'userName',
          label: '用户',
          width: 112,
          showOverflowTooltip: true,
          formatter: (row: any) => row.userName || '-'
        },
        {
          prop: 'ipAddress',
          label: 'IP 地址',
          width: 148,
          showOverflowTooltip: true,
          formatter: (row: any) =>
            h(
              'span',
              { class: 'art-mono text-xs text-g-600 whitespace-nowrap' },
              row.ipAddress || '-'
            )
        },
        {
          prop: 'elapsed',
          label: '耗时',
          width: 190,
          formatter: (row: SysLogItem) => {
            // 应用自身的日志没有耗时
            if (row.elapsed == null) return '-'
            const elapsed = Math.round(row.elapsed)
            // 耗时条以 100ms 为满格，与总览页一致；超过 1 秒标红
            const width = `${Math.min(100, Math.max(3, elapsed))}%`
            return h('div', { class: ['log-elapsed', elapsed > 1000 ? 'is-error' : ''] }, [
              h('i', [h('b', { style: { width } })]),
              h('span', { class: 'art-mono whitespace-nowrap' }, `${elapsed} ms`)
            ])
          }
        },
        {
          prop: 'operation',
          label: '详情',
          width: 72,
          align: 'right',
          fixed: 'right',
          formatter: (row: any) =>
            h('div', { class: 'flex justify-end', onClick: (e: Event) => e.stopPropagation() }, [
              h(ArtButtonTable, {
                type: 'view',
                onClick: () => showLogDetail(row)
              })
            ])
        }
      ]
    },
    transform: {
      responseAdapter: (response: any) => {
        return {
          records: Array.isArray(response?.data) ? response.data : [],
          total: response?.total || 0
        }
      }
    },
    hooks: {
      onError: (error) => {
        console.error('获取日志失败:', error)
      }
    }
  })

  /** 状态码语义：5xx 为错误，4xx 为警告，其余不着色 */
  const getStatusTone = (statusCode = 0): string =>
    statusCode >= 500 ? 'is-error' : statusCode >= 400 ? 'is-warning' : ''

  const getRowClass = ({ row }: { row: SysLogItem }): string =>
    (row.statusCode ?? 0) >= 500 ? 'is-error-row' : ''

  const formatTimestamp = (timestamp: string | Date | undefined): string => {
    if (!timestamp) return '-'
    const date = new Date(timestamp)
    const mm = String(date.getMonth() + 1).padStart(2, '0')
    const dd = String(date.getDate()).padStart(2, '0')
    const hh = String(date.getHours()).padStart(2, '0')
    const mi = String(date.getMinutes()).padStart(2, '0')
    const ss = String(date.getSeconds()).padStart(2, '0')
    return `${mm}-${dd} ${hh}:${mi}:${ss}`
  }

  const hasFilter = computed(() => Object.values(searchForm.value).some((v) => v || v === 0))

  /** 输入框内容与当前结果的条件不一致，提醒点查询 */
  const hasPending = computed(() =>
    (['keyword', 'requestPath', 'ipAddress'] as const).some(
      (k) => (searchForm.value[k] || '') !== (searchParams[k] || '')
    )
  )

  const applySearch = () => {
    Object.assign(searchParams, {
      level: searchForm.value.level || undefined,
      keyword: searchForm.value.keyword || undefined,
      requestPath: searchForm.value.requestPath || undefined,
      ipAddress: searchForm.value.ipAddress || undefined,
      statusCode: searchForm.value.statusCode
    })
    getData()
  }

  const resetAllFilters = () => {
    searchForm.value = {}
    resetSearchParams()
  }

  const handleRowClick = (row: SysLogItem) => {
    // 拖选单元格文本复制时不误打开详情抽屉
    if (window.getSelection()?.toString().trim()) return
    showLogDetail(row)
  }

  const showLogDetail = (row: SysLogItem) => {
    currentLogData.value = row
    detailVisible.value = true
  }
</script>

<style lang="scss" scoped>
  .log-page {
    :deep(.el-tag) {
      border-radius: 5px !important;
    }

    :deep(.el-table__row) {
      cursor: pointer;
    }

    :deep(.log-status) {
      font-size: 14px;
      color: var(--art-gray-500);

      &.is-warning {
        font-weight: 700;
        color: var(--art-warning);
      }

      &.is-error {
        font-weight: 700;
        color: var(--art-danger);
      }
    }

    :deep(.log-method) {
      display: inline-block;
      width: 70px;
      font-size: 13px;
      color: var(--art-gray-500);
    }

    :deep(.log-path) {
      font-size: 14px;
      color: var(--art-gray-900);
    }

    :deep(.log-elapsed) {
      display: flex;
      gap: 12px;
      align-items: center;

      i {
        width: 72px;
        height: 4px;
        overflow: hidden;
        background: var(--art-active-color);
        border-radius: 9px;
      }

      b {
        display: block;
        height: 100%;
        background: var(--theme-color);
        border-radius: 9px;
      }

      span {
        font-size: 13px;
        color: var(--art-gray-600);
      }

      &.is-error b {
        background: var(--art-danger);
      }

      &.is-error span {
        color: var(--art-danger);
      }
    }

    :deep(.el-table__body tr.is-error-row.is-error-row > td.el-table__cell) {
      background: color-mix(in srgb, var(--art-danger) 6%, var(--default-box-color)) !important;
    }

    :deep(.is-error-row > td:first-child) {
      box-shadow: inset 3px 0 0 var(--art-danger);
    }
  }
</style>
