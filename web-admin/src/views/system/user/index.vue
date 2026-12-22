<!-- 用户管理页面（Obsidian Precision · 全幅无框 + 即时筛选） -->
<template>
  <div class="user-page obs-list-page">
    <header class="obs-list-head">
      <div>
        <h1 class="obs-list-title">用户管理</h1>
        <p class="obs-list-sub">管理系统成员账号、角色授权与启用状态。</p>
      </div>
      <div class="flex-c gap-2">
        <button type="button" class="obs-icon-refresh" title="刷新列表" @click="refreshData">
          <ArtSvgIcon icon="ri:refresh-line" :class="loading ? 'animate-spin' : ''" />
        </button>
        <ElButton type="primary" @click="showDialog('add')" v-ripple v-auth="'system:user:add'">
          <ArtSvgIcon icon="ri:add-line" class="mr-1 text-base" />
          新增用户
        </ElButton>
      </div>
    </header>

    <ArtFilterBar :active="hasFilter" @clear="resetAllFilters">
      <ElInput
        v-model.trim="searchForm.keyword"
        :class="{ 'is-on': searchParams.keyword }"
        placeholder="搜索用户名、姓名或手机号"
        clearable
        style="width: 16.25rem"
        @input="searchLater"
        @keyup.enter="applySearch"
      >
        <template #prefix>
          <ArtSvgIcon icon="ri:search-line" class="text-sm text-g-500" />
        </template>
      </ElInput>
      <ElSegmented
        v-if="statusOptions.length"
        v-model="statusFilter"
        :class="{ 'is-on': searchForm.status !== undefined }"
        :options="[{ label: '全部', value: 'all' }, ...statusOptions]"
        @change="applySearch"
      />
    </ArtFilterBar>

    <!-- 全幅无框表格 -->
    <ArtTable
      :loading="loading"
      :data="data as Record<string, any>[]"
      :columns="columns"
      :pagination="pagination"
      :empty-text="hasFilter ? '没有符合条件的用户' : undefined"
      @pagination:size-change="handleSizeChange"
      @pagination:current-change="handleCurrentChange"
    />

    <!-- 新增/编辑居中弹窗 -->
    <UserDialog
      v-model:visible="dialogVisible"
      :type="dialogType"
      :user-data="currentUserData"
      @success="refreshData"
    />
  </div>
</template>

<script setup lang="ts">
  import ArtFilterBar from '@/components/core/forms/art-filter-bar/index.vue'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import { fetchGetUserList, fetchDeleteUser } from '@/api/system-manage'
  import UserDialog from './modules/user-dialog.vue'
  import { ElMessage, ElTag, ElMessageBox } from 'element-plus'
  import { DialogType } from '@/types'
  import { getEnumOptions, getEnumLabel, type EnumOption } from '@/utils/dict'
  import { useAuth } from '@/hooks/core/useAuth'
  import { formatDateTime } from '@/utils/format'

  defineOptions({ name: 'User' })

  const { hasAuth } = useAuth()

  const dialogType = ref<DialogType>('add')
  const dialogVisible = ref(false)
  const currentUserData = ref<Api.SystemManage.UserListItem | undefined>(undefined)

  const searchForm = ref<Pick<Api.SystemManage.UserSearchParams, 'keyword' | 'status'>>({
    keyword: undefined,
    status: undefined
  })

  const statusOptions = ref<EnumOption[]>([])

  const getUserStatusConfig = (status: number) => {
    const label = getEnumLabel(statusOptions.value, status)
    const typeMap: Record<number, 'success' | 'danger' | 'info'> = {
      1: 'success',
      0: 'danger'
    }
    return { type: typeMap[status] || 'info', text: label }
  }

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
      apiFn: fetchGetUserList,
      apiParams: {
        ...searchForm.value
      },
      columnsFactory: () => [
        {
          prop: 'username',
          label: '成员',
          minWidth: 190,
          formatter: (row: Api.SystemManage.UserListItem) => {
            const initial = (row.realName || row.username || 'U').slice(0, 1).toUpperCase()
            return h('div', { class: 'flex items-center gap-2.5' }, [
              h(
                'div',
                {
                  class:
                    'size-7.5 rounded-full bg-theme/12 flex items-center justify-center text-xs font-semibold text-theme shrink-0'
                },
                initial
              ),
              h('div', { class: 'min-w-0' }, [
                h(
                  'div',
                  { class: 'font-medium text-g-900 leading-tight truncate' },
                  row.realName || row.username
                ),
                h(
                  'div',
                  { class: 'art-mono text-[13px] text-g-500 leading-tight mt-0.5' },
                  `@${row.username}`
                )
              ])
            ])
          }
        },
        {
          prop: 'roles',
          label: '角色权限',
          minWidth: 160,
          formatter: (row: Api.SystemManage.UserListItem) => {
            if (!row.roleNames || row.roleNames.length === 0) {
              return h('span', { class: 'text-g-500 text-xs' }, '未分配')
            }
            return h(
              'div',
              { class: 'flex flex-wrap gap-1' },
              row.roleNames.map((name: string) =>
                h(ElTag, { size: 'small', type: 'info', effect: 'plain' }, () => name)
              )
            )
          }
        },
        {
          prop: 'isSuper',
          label: '超管',
          width: 82,
          formatter: (row: Api.SystemManage.UserListItem) => {
            return row.isSuper
              ? h(ElTag, { size: 'small', type: 'primary' }, () => '是')
              : h('span', { class: 'text-sm text-g-500' }, '否')
          }
        },
        {
          prop: 'status',
          label: '状态',
          width: 96,
          formatter: (row: Api.SystemManage.UserListItem) => {
            const statusConfig = getUserStatusConfig(row.status)
            return row.status === 1
              ? h('span', { class: 'obs-state' }, statusConfig.text)
              : h(ElTag, { size: 'small', type: statusConfig.type }, () => statusConfig.text)
          }
        },
        {
          prop: 'lastLoginTime',
          label: '最后登录',
          minWidth: 155,
          formatter: (row: Api.SystemManage.UserListItem) =>
            h(
              'span',
              { class: 'art-mono text-xs text-g-600 whitespace-nowrap' },
              formatDateTime(row.lastLoginTime)
            )
        },
        {
          prop: 'createdTime',
          label: '创建日期',
          minWidth: 155,
          sortable: true,
          formatter: (row: Api.SystemManage.UserListItem) =>
            h(
              'span',
              { class: 'art-mono text-xs text-g-600 whitespace-nowrap' },
              formatDateTime(row.createdTime)
            )
        },
        {
          prop: 'operation',
          label: '操作',
          width: 112,
          align: 'right',
          fixed: 'right',
          formatter: (row: Api.SystemManage.UserListItem) => {
            const buttons = []
            if (hasAuth('system:user:edit')) {
              buttons.push(
                h(ArtButtonTable, {
                  type: 'edit',
                  onClick: () => showDialog('edit', row)
                })
              )
            }
            if (hasAuth('system:user:delete')) {
              buttons.push(
                h(ArtButtonTable, {
                  type: 'delete',
                  onClick: () => deleteUser(row)
                })
              )
            }
            return h('div', { class: 'flex justify-end' }, buttons)
          }
        }
      ]
    }
  })

  /** 状态分段：全部 / 各枚举值 */
  const statusFilter = computed({
    get: () => searchForm.value.status ?? 'all',
    set: (value: string | number) => {
      searchForm.value.status =
        value === 'all' ? undefined : (Number(value) as Api.SystemManage.ActiveStatus)
    }
  })

  const hasFilter = computed(() => Object.values(searchForm.value).some((v) => v || v === 0))

  /** 边输入边筛选 */
  const searchLater = useDebounceFn(() => applySearch(), 300)

  const applySearch = () => {
    Object.assign(searchParams, {
      keyword: searchForm.value.keyword || undefined,
      status: searchForm.value.status
    })
    getData()
  }

  const resetAllFilters = () => {
    searchForm.value.keyword = undefined
    searchForm.value.status = undefined
    resetSearchParams()
  }

  const showDialog = (type: DialogType, row?: Api.SystemManage.UserListItem): void => {
    dialogType.value = type
    currentUserData.value = row
    nextTick(() => {
      dialogVisible.value = true
    })
  }

  const deleteUser = (row: Api.SystemManage.UserListItem): void => {
    ElMessageBox.confirm(`确定要删除用户"${row.username}"吗？`, '删除用户', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
      .then(async () => {
        try {
          await fetchDeleteUser(row.userId)
          ElMessage.success('删除成功')
          getData()
        } catch (error) {
          console.error('删除失败:', error)
        }
      })
      .catch(() => {})
  }

  onMounted(async () => {
    statusOptions.value = await getEnumOptions('ActiveStatus')
  })
</script>
