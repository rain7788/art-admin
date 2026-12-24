# Web Admin Instructions

本文件适用于 `web-admin/`，同时遵循仓库根目录 `AGENTS.md`。

## 目录

| 路径（`src/` 下） | 内容 |
| --- | --- |
| `views/` | 页面：`system/` 业务页、`dashboard/` 总览、`examples/` 实验页、`auth/` 登录 |
| `api/`、`types/api/api.d.ts` | 接口函数和全局类型 `Api.*` |
| `components/core/` | 公共组件：`tables/`、`forms/`、`layouts/`、`effects/` 等 |
| `hooks/core/` | `useTable`、`useAuth`、`usePagePolling`、`useUiScale`、`useSky`、`useMotion` 等 |
| `store/modules/`、`router/`、`directives/` | 状态、路由和菜单处理、`v-auth` 等指令 |
| `assets/styles/core/` | 设计 token、`.obs-*` 工具类、Element Plus 和深色样式 |
| `utils/`、`enums/`、`locales/` | HTTP 封装、枚举字典、固定枚举、多语言 |

## 实现方式

- 使用 Vue 3 `<script setup>`、Element Plus、Pinia、Tailwind CSS 4 和现有 Art 组件。Vue、Vue Router、Pinia、VueUse 的函数，以及模板中用到的 `src/components/` 组件会自动导入；`h()` 渲染函数里用到的自有组件，以及 `src/hooks/`、`src/api/` 和工具函数，从 `@/` 显式导入。
- 页面放 `src/views/{module}/{page}/index.vue`，用 `defineOptions({ name })` 命名，弹窗、抽屉等页面专用组件放相邻 `modules/`。
- 业务页面文案直接写中文；布局和公共组件用 `$t`，同时更新 `locales/langs/zh.json` 和 `en.json`。
- 开发前先阅读同类生产页面及其公共组件或 Hook；已有能力必须复用，不能为单个页面复制表格、表单、请求或状态基础设施。
- 生产页面决定结构和业务流程；`views/examples/` 仅存放对接后端真实能力的分布式基础设施实验页（分布式锁、延迟队列、消息队列）。

## 管理页面基础设施

| 场景 | 必须使用 | 参考实现 |
| --- | --- | --- |
| 分页列表 | `useTable + ArtTable` + `.obs-list-page` 全幅无框布局 | `views/system/user/index.vue`、`views/system/log/index.vue` |
| 搜索与筛选 | 标题下方 `ArtFilterBar` + `useTable.searchParams`；下拉、日期、状态切换选完即查，多个输入框加 `searchable` 点“查询”或回车再查，单个搜索框可边输边查 | `views/system/user/index.vue`（单搜索框）、`views/system/log/index.vue`（多条件） |
| 树表/无分页表格 | `ArtTable + useTableColumns` | `views/system/menu/index.vue` |
| 行操作 | `ArtButtonTable` 或 `ArtButtonMore` | `views/system/user/index.vue`、`views/system/role/index.vue` |
| CRUD 弹窗 | `ElDialog + ElForm` | `views/system/user/modules/user-dialog.vue`、`views/system/menu/modules/menu-dialog.vue` |
| 详情 / 权限抽屉 | `ElDrawer` 右侧贴边抽屉 | `views/system/role/modules/role-permission-dialog.vue`、`views/system/log/modules/log-detail-drawer.vue` |

- 分页、加载、搜索参数和刷新由 `useTable` 管理；不要在页面重复实现。搜索时更新 `searchParams`，重置使用 `resetSearchParams`；筛选表单从接口的 `SearchParams` 类型取字段，不用 `Record<string, any>`。
- 表格列沿用 `columnsFactory`；操作按钮使用现有类型和图标，并通过 `v-auth` 或 `useAuth` 校验权限；单行短值列（时间、IP、编码、耗时等）明确宽度并加 `whitespace-nowrap` / `showOverflowTooltip`。
- 表单统一使用 `ElForm` 配合 `ElDialog` / `ElDrawer`，覆盖初始化、校验、提交中、成功关闭、失败恢复和关闭后重置；关闭 `close-on-click-modal` 和 `close-on-press-escape`，避免误点或输入法按 Esc 丢失内容；异步状态在 `finally` 中可靠恢复。
- 固定枚举放 `src/enums/`；后端枚举使用 `getEnumOptions()` / `getEnumLabel()`，不重复缓存或映射。

## API 与契约

- 后端调用只放在 `src/api/`，使用 `@/utils/http` 的 `request`，View 和组件不直接创建请求。
- API 函数使用 `fetch + 动作 + 资源` 命名；请求和响应定义明确类型并与后端字段一致，不用 `any` 掩盖契约差异。
- 列表接口用 `request.post` 传 `params`，HTTP 层会放进请求体。`useTable` 默认识别 `items`、`total`，分页参数为 `pageIndex`、`pageSize`。
- 雪花 ID 的类型写 `string`，原样传回，不用 `Number()` 转换。
- HTTP 层已统一展示失败信息；业务 `catch` 只恢复本地状态，不重复显示通用错误。
- API 地址通过 `getApiUrl()` 或 HTTP 封装读取，不硬编码域名。

## 路由与菜单

- 菜单与按钮权限由后端 `BuiltinMenuManifest`（Code-First）声明并同步到 `sys_menu` / `sys_permission`；业务页面不修改 `asyncRoutes.ts` 或 `routesAlias.ts`。`v-auth` 使用的编码与后端 `PermissionCodes` 一致。
- 清单里的 `Component` 对应 `src/views` 下的路径，`/system/user` 会加载 `views/system/user/index.vue`。

## 样式与动效

- 保持松针绿 + 丹橙点睛（Pine + Ember）全幅发丝线布局密度和交互，复用设计 token（`var(--art-*)`）和 `.obs-*` 工具类，不引入独立页面风格或重复硬编码样式。丹橙 `--art-spark` 只标记当前菜单项，与曲线热端同色，不表示状态，也不随强调色变化。默认深色，改动后浅色和深色都要检查。
- 根字号随屏幕放大。`<style>`、`.scss` 和 `.css` 里写 `px`，构建时自动转 `rem`；行内样式和组件属性写 `rem`，如 `width="28.125rem"`；画布、图标等只能传数字的尺寸乘以 `useUiScale()`。`ArtTable` 的列宽已自动处理。
- 图标用 `<ArtSvgIcon icon="ri:..." />`，图标名写全，不用变量拼接，否则会加载完整图标集。
- 星空由布局统一绘制，页面只用 `useSky` 声明画面，不新建画布。其他持续动画遵循 `useMotion` 的开关和休眠；定时刷新用 `usePagePolling`，不直接写 `setInterval`。
- 修改公共组件时检查所有调用方，保持默认 props、事件和插槽语义。

## 验证

- 始终运行 `pnpm --dir web-admin exec vue-tsc --noEmit`。
- 对改动的 TypeScript、Vue、JavaScript 文件运行 `pnpm --dir web-admin exec eslint <changed-files...>`。首次检出要先运行一次 dev 或 build，生成 ESLint 依赖的 `.auto-import.json`。
- 涉及生产代码、Vite、依赖或构建行为时尽可能运行 `pnpm --dir web-admin build`；被基线问题阻断时保留证据并说明。
