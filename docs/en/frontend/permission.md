# Permission Control

Art Admin uses the `v-auth` directive for button-level permission control. A button permission code is the backend's `sys_permission.code`, returned by the menu API as `authMark`.

::: warning Frontend checks only affect visibility
Hiding buttons is only a UX improvement. The backend checks menu grants with `RequireMenu` and button grants with `RequirePermission` and returns 403 when the user lacks them. See [Authentication](/en/backend/authentication#endpoint-permissions). When adding a button, use the same permission code for the frontend `v-auth` and the backend endpoint.
:::

## v-auth Directive

```vue
<template>
  <ElButton v-auth="'system:user:add'">Add User</ElButton>
  <ElButton v-auth="'system:user:edit'">Edit</ElButton>
  <ElButton v-auth="'system:role:delete'" type="danger">Delete Role</ElButton>
</template>
```

### How It Works

```ts
function checkAuthPermission(el: HTMLElement, binding: AuthBinding): void {
  const authList = router.currentRoute.value.meta.authList || []
  const hasPermission = authList.some(
    (item) => item.authMark === binding.value
  )
  // No permission → remove element from DOM
  if (!hasPermission)
    el.parentNode?.removeChild(el)
}
```

The permission list comes from route meta (`route.meta.authList`), provided by the backend menu API.

## useAuth Hook

For programmatic permission checks:

```ts
const { hasAuth } = useAuth()

if (hasAuth('system:user:edit')) {
  // Has edit permission
}

const showEditButton = computed(() => hasAuth('system:user:edit'))
```

## Permission Identifier Format

Pattern: `module:resource:action`

```
system:user:add        # System - User - Add
system:user:edit       # System - User - Edit
system:role:assign     # System - Role - Assign permissions
order:list:export      # Order - List - Export
```

## Declaring a New Permission

Button permissions are declared in backend code, so no SQL is needed:

1. Add a code constant to `PermissionCodes`.
2. Register it under `Permissions` in `BuiltinMenuManifest` with the page it belongs to.
3. Use the same code in `RequirePermission` on the endpoint and in `v-auth` on the button.

The API syncs the manifest to the `sys_permission` table on startup. See [Database Migrations](/en/database/migration#new-pages-need-no-menu-sql) for a full example.
