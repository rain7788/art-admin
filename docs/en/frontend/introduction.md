# Frontend Overview

Art Admin frontend is built with **Vue 3 + TypeScript + Element Plus + TailwindCSS 4** as a **Pine + Ember full-bleed hairline workspace**, focused exclusively on production admin capabilities (live telemetry cockpit, system CRUD, Code-First menu orchestration, and distributed infrastructure demos) with seamless release update detection (`version.json` + stale chunk recovery).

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
├── hooks/          # Core hooks (useTable, useAuth, useTheme, useUiScale, useSky)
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

The root font size ranges from 16px to 19px depending on the viewport (defined in `src/assets/styles/core/app.scss`), so text, controls, and spacing scale up together, slightly, on large screens. When writing styles:

- **Write plain `px` in `<style>`, `.scss`, and `.css`**: `pxToRem` in `vite.config.ts` converts it at build time using `16px = 1rem`, including Element Plus styles. Values of `1px` or less stay as hairlines, and media query conditions are not converted.
- **Write `rem` in inline styles and component props**: these values do not go through PostCSS, for example `<ElDialog width="28.125rem">` or `style="width: 16.25rem"`.
- **Multiply by `useUiScale()` where a number is required**: for example SVG coordinates and icon sizes. `ArtTable` already scales `width` and `minWidth` in column definitions, so pages do not need to.

```ts
import { useUiScale } from '@/hooks/core/useUiScale'

const uiScale = useUiScale()
const chartHeight = computed(() => Math.round(232 * uiScale.value))
```

## Icons

All icons come from [Remix Icon](https://remixicon.com/), written as `ri:` plus the icon name. The data is served from your own site, so it works on an internal network:

```vue
<ArtSvgIcon icon="ri:home-line" />
```

The build picks out the icons written in `src` and ships them with the first load, so new icons need no registration. Other icons, such as ones chosen in menu management, load the full icon set the first time they are shown. Write icon names in full, for example `on ? 'ri:sun-line' : 'ri:moon-line'`. Names assembled from variables cannot be detected at build time: they still display, but they trigger loading the full icon set.

## Animated Starfield Background

The starfield renders with native WebGL2 and adds no third-party dependency. A single persistent canvas sits at the top of the content area. Each page declares its own scene with `useSky`, and route changes transition smoothly between scenes. Pages that declare nothing get the default list-page starfield.

```ts
import { useSky } from '@/hooks/core/useSky'

const { pulse } = useSky(() => ({
  height: 480,
  speed: 0.42,
  quiet: [0.38, 0.06],
  at: (x) => ({ level: 0.1 + 0.4 * x, heat: x })
}))

// A meteor that represents one event
pulse({ x: 0.98, bad: false })
```

| Field | Default | Description |
| --- | --- | --- |
| `height` | Full canvas | Scene height in CSS pixels |
| `speed` | `0.55` | Forward speed, with smooth acceleration and deceleration |
| `density` | `1` | Share of the total star count, from 0 to 1 |
| `nebula` | `1` | Nebula intensity from 0 to 1 |
| `origin` | `[0.5, 0.5]` | Vanishing point: a fraction of the canvas width and of the window height |
| `quiet` | - | Horizontal range over which the sky calms down, for the side that holds text or forms |
| `fade` / `fadeTop` | - | Height in CSS pixels over which the bottom or top blends into the page background |
| `at` | - | Data curve: returns the height `level` and the warmth `heat` at position `x`. No curve is drawn when omitted |
| `rate` | `5` | How fast the curve moves to a new shape |

Pages without a content area, such as login and error pages, use the component directly. Its parent element needs `position: relative`:

```vue
<ArtStarfield :scene="{ speed: 0.5, origin: [0.3, 0.46] }" />
```

`useMotion` decides when the animation plays:

- It follows the display refresh rate, and stops when the page is hidden or the canvas is off screen.
- After 90 seconds without input it glides to a stop, and resumes on the next input.
- It shows a still frame when the system prefers reduced motion or no graphics acceleration is available, and keeps a plain background when WebGL2 is unsupported.
- "Motion effects" in the settings panel offers Auto, Full, Power saver, and Off. Auto switches to power-saver quality when rendering is too heavy, or when the battery is at 20% or below and not charging.

## Highlights & Seamless Release Updates

- **Pine + Ember Full-Bleed UI**: Dark by default, with light and follow-system options (`#0D1310` dark / `#F8FBF9` light, with pine-tinted neutrals; an emerald accent by default with full multi-accent linkage; ember orange marks only the current menu item and the hot end of a curve, such as "now" or a message about to come due), an animated starfield on the login page and across the top of the content area, 3-level static-group navigation, `1px` hairline-divided full-bleed canvas, primary buttons that follow the theme color, a filter bar that collapses to fit, and flush right drawers.
- **Zero Template Bloat**: Ships only real admin modules and Redis infrastructure demos with no unused gallery pages or heavy legacy dependencies, keeping production builds fast and lean.
- **Live Engineering Cockpit**: Home dashboard wired directly to `/common/health/ready`, RBAC counts, a 12-hour Serilog request curve with a live request stream, and Redis queue/lock telemetry.
- **Zero-Refresh-Pain Releases**: Production builds emit an uncached `dist/version.json` manifest; stale browser tabs detect new deployments on tab focus or route transitions and reload seamlessly straight to the clicked menu/worktab, backed by `vite:preloadError` and `router.onError` chunk recovery.
