# Frontend Overview

Art Admin frontend is built with **Vue 3 + TypeScript + Element Plus + TailwindCSS 4** as a **Nordic Emerald Slate full-bleed hairline workspace**, focused exclusively on production admin capabilities (live telemetry cockpit, system CRUD, Code-First menu orchestration, and distributed infrastructure demos) with seamless release update detection (`version.json` + stale chunk recovery).

## Tech Stack

| Tech | Version | Purpose |
| --- | --- | --- |
| Vue 3 | 3.5+ | `<script setup>` Composition API |
| Vite | 7.x | Lightning-fast build tool |
| Element Plus | 2.x | UI component library |
| TailwindCSS | 4.x | Utility-first CSS |
| Pinia | 2.x | State management |
| Axios | 1.x | HTTP client |
| TypeScript | 5.x | Type system |

## Auto Imports

The following APIs are available without explicit `import`, handled by `unplugin-auto-import`:

```ts
// Vue core
ref, reactive, computed, watch, watchEffect
onMounted, onUnmounted, nextTick

// Vue Router
useRouter, useRoute

// VueUse
useStorage, useDebounceFn, useThrottleFn
```

## Path Aliases

| Alias | Actual Path |
| --- | --- |
| `@` | `src/` |
| `@views` | `src/views/` |

## Directory Structure

```
src/
├── api/            # API wrappers
├── assets/         # Static assets and global styles
├── components/     # Core UI components (ArtTable, ArtSvgIcon, layout shell...)
├── config/         # App and theme configuration
├── directives/     # Custom directives (v-auth, v-roles, v-ripple)
├── enums/          # Static enums
├── hooks/          # Core hooks (useTable, useAuth, useTheme, useUiScale)
├── locales/        # Chinese / English i18n
├── router/         # Dynamic route loader and guards
├── store/          # Pinia stores
├── types/          # TypeScript definitions
├── utils/          # Utilities (http, dict, router, format...)
└── views/          # Feature views (dashboard, system, examples, auth, exception)
```

## Code-First Menu Manifest & Layout Orchestration

::: warning Important
Art Admin uses a **Code-First menu & permission registry** — built-in routes, components, and button permission codes are declared in backend `BuiltinMenuManifest` (alongside `PermissionCodes`) and idempotently synced into `sys_menu` / `sys_permission` on startup while preserving admin-customized display names, icons, grouping, ordering, and visibility. **Do not modify frontend static route files** (`asyncRoutes.ts`, `routesAlias.ts`); the admin Menu page focuses strictly on safe layout orchestration instead of hand-typing routes or permission codes.
:::

## UI Scaling and Style Units

The root font size ranges from 16px to 22px depending on the viewport (defined in `src/assets/styles/core/app.scss`), so text, controls, and spacing scale together on large screens. When writing styles:

- **Write plain `px` in `<style>`, `.scss`, and `.css`**: `pxToRem` in `vite.config.ts` converts it at build time using `16px = 1rem`, including Element Plus styles. Values of `1px` or less stay as hairlines, and media query conditions are not converted.
- **Write `rem` in inline styles and component props**: these values do not go through PostCSS, for example `<ElDialog width="28.125rem">` or `style="width: 16.25rem"`.
- **Multiply by `useUiScale()` where a number is required**: for example SVG coordinates and icon sizes. `ArtTable` already scales `width` and `minWidth` in column definitions, so pages do not need to.

```ts
import { useUiScale } from '@/hooks/core/useUiScale'

const uiScale = useUiScale()
const chartHeight = computed(() => Math.round(232 * uiScale.value))
```

## Animated Starfield Background

`ArtStarfield` renders with native WebGL2 and adds no third-party dependency. Its parent element needs `position: relative`.

```vue
<ArtStarfield :count="1500" :speed="0.7" :origin="[0.62, 0.12]" />
```

| Prop | Default | Description |
| --- | --- | --- |
| `count` | `2600` | Number of stars, halved when the viewport is narrower than 768px |
| `speed` | `0.55` | Target speed, with smooth acceleration and deceleration |
| `enterSpeed` | - | Initial speed on entry, used to continue the previous page's warp |
| `nebula` | `1` | Nebula intensity from 0 to 1 |
| `origin` | `[0, 0]` | Vanishing point offset, measured in canvas heights |
| `day` | `false` | Daybreak scene for the light theme |

Only `speed` can be updated after mounting. To follow the light/dark theme, recreate the component with `key`:

```vue
<ArtStarfield :key="String(isDark)" :day="!isDark" />
```

It pauses automatically when the page is hidden, the component is off screen, or the route is cached. It renders a still frame when the system prefers reduced motion, and falls back to a gradient when WebGL2 is unavailable.

## Highlights & Seamless Release Updates

- **Nordic Emerald Slate Full-Bleed UI**: Dark by default, with light and follow-system options (`#171F21` Nordic Emerald Slate dark / pale teal `#F3F9F8` light with Aurora Teal accent), animated starfield on the login page, a home page and sidebar that follow the theme (deep-space starfield in dark, daybreak gradient in light), 3-level static-group navigation, a window-wide backdrop shared by the sidebar and the top of the content area, `1px` hairline-divided full-bleed canvas, primary buttons that follow the theme color, a filter bar that collapses to fit, and flush right drawers.
- **Zero Template Bloat**: Ships only real admin modules and Redis infrastructure demos with no unused gallery pages or heavy legacy dependencies, keeping production builds fast and lean.
- **Live Engineering Cockpit**: Home dashboard wired directly to `/common/health/ready`, RBAC counts, daily Serilog request pulse, and Redis queue/lock telemetry.
- **Zero-Refresh-Pain Releases**: Production builds emit an uncached `dist/version.json` manifest; stale browser tabs detect new deployments on tab focus or route transitions and reload seamlessly straight to the clicked menu/worktab, backed by `vite:preloadError` and `router.onError` chunk recovery.
