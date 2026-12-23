# 权限控制

Art Admin 使用 `v-auth` 指令实现按钮级权限控制。按钮权限标识即后端 `sys_permission.code`，由菜单接口以 `authMark` 返回。

::: warning 前端控制只影响显示
隐藏按钮只是交互优化。后端通过 `RequireMenu` 校验页面权限，通过 `RequirePermission` 校验按钮权限，没有权限的请求返回 403，详见[认证鉴权](/zh/backend/authentication#接口权限)。新增按钮时，前端 `v-auth` 和后端接口应使用同一个权限编码。
:::

## v-auth 指令

```vue
<template>
  <!-- 有权限才显示 -->
  <ElButton v-auth="'system:user:add'">新增用户</ElButton>
  <ElButton v-auth="'system:user:edit'">编辑</ElButton>
  <ElButton v-auth="'system:role:delete'" type="danger">删除角色</ElButton>
</template>
```

### 工作原理

```ts
function checkAuthPermission(el: HTMLElement, binding: AuthBinding): void {
  const authList = router.currentRoute.value.meta.authList || []
  const hasPermission = authList.some(
    (item) => item.authMark === binding.value
  )
  // 无权限 → 直接从 DOM 中移除元素
  if (!hasPermission)
    el.parentNode?.removeChild(el)
}
```

权限列表从路由元信息（`route.meta.authList`）中获取，由后端在菜单接口中返回。

## useAuth Hook

在 JS/TS 中判断权限：

```ts
const { hasAuth } = useAuth()

// 条件判断
if (hasAuth('system:user:edit')) {
  // 有编辑权限
}

// 动态渲染
const showEditButton = computed(() => hasAuth('system:user:edit'))
```

## 权限标识规范

格式：`模块:资源:动作`

```
system:user:add         # 系统-用户-新增
system:user:edit        # 系统-用户-编辑
system:user:delete      # 系统-用户-删除
system:role:assign      # 系统-角色-分配权限
order:list:export       # 订单-列表-导出
```

## 声明新权限

按钮权限在后端代码中声明，不需要写 SQL：

1. 在 `PermissionCodes` 中增加编码常量。
2. 在 `BuiltinMenuManifest` 的 `Permissions` 中登记，并指定所属页面。
3. 后端接口用 `RequirePermission`，前端按钮用 `v-auth`，两处使用同一个编码。

API 启动时会把清单同步到 `sys_permission` 表。完整写法见[数据库迁移](/zh/database/migration#新增页面不写菜单-sql)。
