<!-- 角色管理页面（Obsidian Precision · 全幅无框 + 组合查询 + 权限右侧抽屉） -->
<template>
  <div class="role-page obs-list-page">
    <header class="obs-list-head">
      <div>
        <h1 class="obs-list-title">角色管理</h1>
        <p class="obs-list-sub">配置角色分组与细粒度菜单/按钮权限（权限配置从右侧抽屉展开）。</p>
      </div>
      <div class="flex-c gap-2">
        <button type="button" class="obs-icon-refresh" title="刷新列表" @click="refreshData">
          <ArtSvgIcon icon="ri:refresh-line" :class="loading ? 'animate-spin' : ''" />
        </button>
        <ElButton type="primary" @click="showDialog('add')" v-ripple v-auth="'system:role:add'">
          <ArtSvgIcon icon="ri:add-line" class="mr-1 text-base" />
          新增角色
        </ElButton>
      </div>
    </header>

    <ArtFilterBar
      searchable
      :active="hasFilter"
      :pending="hasPending"
      @search="applySearch"
      @clear="resetAllFilters"
    >
      <ElInput
        v-model.trim="searchForm.name"
        :class="{ 'is-on': searchParams.name }"
        placeholder="搜索角色名称"
        clearable
        style="width: 13.75rem"
        @keyup.enter="applySearch"
        @clear="applySearch"
      >
        <template #prefix>
          <ArtSvgIcon icon="ri:search-line" class="text-sm text-g-500" />
        </template>
      </ElInput>
      <ElInput
        v-model.trim="searchForm.code"
        :class="{ 'is-on': searchParams.code }"
        placeholder="角色编码"
        clearable
        style="width: 9.375rem"
        @keyup.enter="applySearch"
        @clear="applySearch"
      />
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
      :data="data"
      :columns="columns"
      :pagination="pagination"
      :empty-text="hasFilter ? '没有符合条件的角色' : undefined"
      @pagination:size-change="handleSizeChange"
      @pagination:current-change="handleCurrentChange"
    />

    <!-- 角色新增/编辑居中弹窗 -->
    <RoleEditDialog
      v-model="dialogVisible"
      :dialog-type="dialogType"
      :role-data="currentRoleData"
      @success="refreshData"
    />

    <!-- 菜单权限右侧全高抽屉 -->
    <RolePermissionDialog
      v-model="permissionDialog"
      :role-data="currentRoleData"
      @success="handlePermissionSuccess"
    />
  </div>
</template>

<script setup lang="ts">
  import ArtFilterBar from '@/components/core/forms/art-filter-bar/index.vue'
  import { ButtonMoreItem } from '@/components/core/forms/art-button-more/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import { fetchGetRoleList, fetchDeleteRole } from '@/api/system-manage'
  import ArtButtonMore from '@/components/core/forms/art-button-more/index.vue'
  import RoleEditDialog from './modules/role-edit-dialog.vue'
  import RolePermissionDialog from './modules/role-permission-dialog.vue'
  import { ElMessage, ElTag, ElMessageBox } from 'element-plus'
  import { getEnumLabel, getEnumOptions, type EnumOption } from '@/utils/dict'
  import { formatDateTime } from '@/utils/format'

  defineOptions({ name: 'Role' })

  const statusOptions = ref<EnumOption[]>([])

  const searchForm = ref<Pick<Api.SystemManage.RoleSearchParams, 'name' | 'code' | 'status'>>({
    name: undefined,
    code: undefined,
    status: undefined
  })

  const dialogVisible = ref(false)
  const permissionDialog = ref(false)
  const currentRoleData = ref<Api.SystemManage.RoleListItem | undefined>(undefined)

  const getStatusConfig = (status: number) => {
    const label = getEnumLabel(statusOptions.value, status)
    const typeMap: Record<number, 'success' | 'danger' | 'info'> = {
      1: 'success',
      0: 'danger'
    }
    return { type: typeMap[status] || 'info', text: label }
  }

  const {
    columns,
    data: tableData,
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
      apiFn: fetchGetRoleList,
      apiParams: {
        ...searchForm.value
      },
      columnsFactory: () => [
        {
          prop: 'name',
          label: '角色名称',
          minWidth: 150,
          formatter: (row: Api.SystemManage.RoleListItem) =>
            h('span', { class: 'font-medium text-g-900' }, row.name)
        },
        {
          prop: 'code',
          label: '角色编码',
          minWidth: 150,
          showOverflowTooltip: true,
          formatter: (row: Api.SystemManage.RoleListItem) =>
            h('span', { class: 'art-mono text-xs text-g-700 whitespace-nowrap' }, row.code)
        },
        {
          prop: 'description',
          label: '角色描述',
          minWidth: 200,
          showOverflowTooltip: true
        },
        {
          prop: 'status',
          label: '角色状态',
          width: 100,
          formatter: (row: Api.SystemManage.RoleListItem) => {
            const statusConfig = getStatusConfig(row.status)
            return row.status === 1
              ? h('span', { class: 'obs-state' }, statusConfig.text)
              : h(ElTag, { size: 'small', type: statusConfig.type }, () => statusConfig.text)
          }
        },
        {
          prop: 'createdTime',
          label: '创建日期',
          width: 170,
          sortable: true,
          formatter: (row: Api.SystemManage.RoleListItem) =>
            h(
              'span',
              { class: 'art-mono text-xs text-g-600 whitespace-nowrap' },
              formatDateTime(row.createdTime)
            )
        },
        {
          prop: 'operation',
          label: '操作',
          width: 84,
          align: 'right',
          fixed: 'right',
          formatter: (row: Api.SystemManage.RoleListItem) =>
            h('div', { class: 'flex justify-end' }, [
              h(ArtButtonMore, {
                list: [
                  {
                    key: 'permission',
                    label: '菜单权限',
                    icon: 'ri:shield-keyhole-line',
                    auth: 'system:role:edit'
                  },
                  {
                    key: 'edit',
                    label: '编辑角色',
                    icon: 'ri:edit-2-line',
                    auth: 'system:role:edit'
                  },
                  {
                    key: 'delete',
                    label: '删除角色',
                    icon: 'ri:delete-bin-4-line',
                    color: 'var(--art-danger)',
                    auth: 'system:role:delete'
                  }
                ],
                onClick: (item: ButtonMoreItem) => buttonMoreClick(item, row)
              })
            ])
        }
      ]
    }
  })

  const data = computed(() => tableData.value as Record<string, any>[])
  const dialogType = ref<'add' | 'edit'>('add')

  /** 状态分段：全部 / 各枚举值 */
  const statusFilter = computed({
    get: () => searchForm.value.status ?? 'all',
    set: (value: string | number) => {
      searchForm.value.status =
        value === 'all' ? undefined : (Number(value) as Api.SystemManage.ActiveStatus)
    }
  })

  const hasFilter = computed(() => Object.values(searchForm.value).some((v) => v || v === 0))

  /** 输入框内容与当前结果的条件不一致，提醒点查询 */
  const hasPending = computed(() =>
    (['name', 'code'] as const).some((k) => (searchForm.value[k] || '') !== (searchParams[k] || ''))
  )

  const applySearch = () => {
    Object.assign(searchParams, {
      name: searchForm.value.name || undefined,
      code: searchForm.value.code || undefined,
      status: searchForm.value.status
    })
    getData()
  }

  const resetAllFilters = () => {
    searchForm.value.name = undefined
    searchForm.value.code = undefined
    searchForm.value.status = undefined
    resetSearchParams()
  }

  const showDialog = (type: 'add' | 'edit', row?: Api.SystemManage.RoleListItem) => {
    dialogVisible.value = true
    dialogType.value = type
    currentRoleData.value = row
  }

  const buttonMoreClick = (item: ButtonMoreItem, row: Api.SystemManage.RoleListItem) => {
    switch (item.key) {
      case 'permission':
        showPermissionDialog(row)
        break
      case 'edit':
        showDialog('edit', row)
        break
      case 'delete':
        deleteRole(row)
        break
    }
  }

  const showPermissionDialog = (row?: Api.SystemManage.RoleListItem) => {
    permissionDialog.value = true
    currentRoleData.value = row
  }

  const handlePermissionSuccess = async () => {
    await refreshData()
    currentRoleData.value = undefined
  }

  const deleteRole = (row: Api.SystemManage.RoleListItem) => {
    ElMessageBox.confirm(`确定删除角色"${row.name}"吗？此操作不可恢复！`, '删除确认', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
      .then(async () => {
        try {
          await fetchDeleteRole(row.id)
          ElMessage.success('删除成功')
          refreshData()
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
