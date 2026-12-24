# 前端概述

Art Admin 前端基于 **Vue 3 + TypeScript + Element Plus + TailwindCSS 4** 构建，采用 **松针绿 + 丹橙点睛（Pine + Ember）全幅无框发丝线工作台**设计，聚焦真实后台业务（总览指挥舱、系统管理 CRUD、菜单编排与分布式能力实验室），并内置生产发版无感检测（`version.json`）与动态 Chunk 失效直达重载机制。

## 技术栈

| 技术 | 版本 | 说明 |
| --- | --- | --- |
| Vue 3 | 3.5+ | `<script setup>` 组合式 API |
| Vite | 7.x | 极速构建工具 |
| Element Plus | 2.x | UI 组件库 |
| TailwindCSS | 4.x | 原子化 CSS |
| Pinia | 2.x | 状态管理 |
| Axios | 1.x | HTTP 客户端 |
| TypeScript | 5.x | 类型系统 |

## 自动导入

以下 API 无需手动 `import`，由 `unplugin-auto-import` 自动处理：

```ts
// Vue 核心
ref, reactive, computed, watch, watchEffect
onMounted, onUnmounted, nextTick

// Vue Router
useRouter, useRoute

// VueUse
useStorage, useDebounceFn, useThrottleFn
```

## 路径别名

| 别名 | 实际路径 |
| --- | --- |
| `@` | `src/` |
| `@views` | `src/views/` |

```ts
import request from '@/utils/http'
import { fetchGetUserList } from '@/api/system-manage'
```

## 目录结构

```
src/
├── api/            # API 封装
├── assets/         # 静态资源与全局样式
├── components/     # 全局基础组件（ArtTable, ArtSvgIcon, 布局壳层...）
├── config/         # 应用与主题配置
├── directives/     # 自定义指令（v-auth, v-roles, v-ripple）
├── enums/          # 固定枚举
├── hooks/          # 核心 hooks（useTable, useAuth, useTheme, useUiScale, useSky）
├── locales/        # 中英文国际化
├── router/         # 动态路由加载与守卫
├── store/          # Pinia 状态管理
├── types/          # TypeScript 类型定义
├── utils/          # 工具函数（http, dict, router, format...）
└── views/          # 业务页面视图（dashboard, system, examples, auth, exception）
```

## 代码声明路由与菜单编排（Code-First）

::: warning 重要
Art Admin 采用 **Code-First 后端路由与权限声明**——内置菜单、路由、组件与按钮权限编码统一在后端 `BuiltinMenuManifest`（配合 `PermissionCodes`）中声明，应用启动时自动幂等同步至 `sys_menu` / `sys_permission`（保留后台调整过的显示名称、图标、分组、排序与可见性）。**禁止修改前端静态路由文件**（`asyncRoutes.ts`、`routesAlias.ts`），新增业务页面只需在后端清单与路由中声明，无需在后台手工填路由或手写菜单 SQL。
:::

## 界面缩放与样式单位

根字号随视口在 16px～19px 之间变化（定义在 `src/assets/styles/core/app.scss`），大屏下文字、控件和间距等比小幅放大。编写样式时：

- **`<style>` 与 `.scss` / `.css` 中直接写 `px`**：构建时由 `vite.config.ts` 中的 `pxToRem` 按 `16px = 1rem` 转换，Element Plus 样式同样生效；`1px` 及以下保留为发丝线，媒体查询条件不转换。
- **行内样式和组件属性写 `rem`**：这些值不经过 PostCSS，例如 `<ElDialog width="28.125rem">`、`style="width: 16.25rem"`。
- **必须传数字的尺寸乘以 `useUiScale()`**：例如 SVG 坐标、图标尺寸。`ArtTable` 已自动处理列配置中的 `width` 和 `minWidth`，页面无需重复计算。

```ts
import { useUiScale } from '@/hooks/core/useUiScale'

const uiScale = useUiScale()
const chartHeight = computed(() => Math.round(232 * uiScale.value))
```

## 图标

统一使用 [Remix Icon](https://remixicon.com/)，写法为 `ri:` 加图标名，数据全部来自本站，内网环境可用：

```vue
<ArtSvgIcon icon="ri:home-line" />
```

构建时自动挑出 `src` 中写到的图标，随首包加载，新增图标无需登记。其他图标（例如在菜单编排中自选的图标）首次显示时再加载完整图标集。图标名要写全，例如 `on ? 'ri:sun-line' : 'ri:moon-line'`；用变量拼接的名称无法在构建时识别，仍能显示，但会触发加载完整图标集。

## 动态星空背景

星空使用原生 WebGL2 绘制，不引入第三方依赖。内容区顶部只有一块常驻画布，各页面用 `useSky` 声明自己的画面，切换页面时平滑过渡；不声明时使用列表页的默认星空。

```ts
import { useSky } from '@/hooks/core/useSky'

const { pulse } = useSky(() => ({
  height: 480,
  speed: 0.42,
  quiet: [0.38, 0.06],
  at: (x) => ({ level: 0.1 + 0.4 * x, heat: x })
}))

// 一颗流星，表示一次事件
pulse({ x: 0.98, bad: false })
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `height` | 整个画布 | 画面高度（CSS 像素） |
| `speed` | `0.55` | 前进速度，变化时平滑加减速 |
| `density` | `1` | 星星数量占总数的比例，取值 0～1 |
| `nebula` | `1` | 星云强度，取值 0～1 |
| `origin` | `[0.5, 0.5]` | 消失点：横向为画布宽度的比例，纵向为窗口高度的比例 |
| `quiet` | - | 横向从哪里到哪里逐渐安静下来，用于文字和表单所在的一侧 |
| `fade` / `fadeTop` | - | 底部、顶部融入页面底色的高度（CSS 像素） |
| `at` | - | 数据曲线：返回横坐标 `x` 处的高度 `level` 和冷暖 `heat`，缺省时不画 |
| `rate` | `5` | 曲线走到新形状的速度 |

登录页、异常页等没有内容区的页面直接使用组件，父元素需设置 `position: relative`：

```vue
<ArtStarfield :scene="{ speed: 0.5, origin: [0.3, 0.46] }" />
```

播放规则由 `useMotion` 统一调度：

- 画面跟随显示器刷新率；页面不可见、画布离开视口时停下。
- 90 秒没有操作时慢慢滑停，一有操作立即恢复。
- 系统开启“减弱动态效果”或没有图形加速时显示静态画面；不支持 WebGL2 时保留纯色底。
- 设置面板的“动态效果”可选自动、全开、省电和关闭。自动模式下，负担过重或电量不高于 20% 且未充电时改用省电画质。

## 核心特性与发版保护

- **松针绿 + 丹橙点睛全幅视觉（Pine + Ember）**：默认深色，可切换亮色或跟随系统（暗色 `#0D1310` / 亮色 `#F8FBF9`，中性色都带松针绿；默认翡翠绿强调色，并支持多强调色全联动；丹橙只标记当前菜单项和曲线的热端，如“现在”、即将到期）、登录页与内容区顶部的动态星空、三层静态分组导航、`1px` 发丝线直分全幅画布、跟随系统主题色的主按钮、自适应收起的筛选栏与右侧贴边抽屉。
- **零模板包袱**：仅保留核心系统功能与后端分布式能力实验页，不含静态演示页和冗余重型依赖，生产构建秒级完成。
- **真实遥测指挥舱**：首页直连 `/common/health/ready`、RBAC 统计、Serilog 近 12 小时请求曲线与实时请求流与 Redis 队列/锁状态。
- **发版无感更新**：生产构建自动生成 `dist/version.json`（Nginx 禁缓存），未刷新页面的旧标签页在切回前台或下次点击菜单时无缝重载到新版本并直达目标路由，配合 `vite:preloadError` / `router.onError` 兜底消除发版后旧 Chunk 404 问题。
