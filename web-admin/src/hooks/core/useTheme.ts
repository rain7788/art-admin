/**
 * useTheme - 系统主题管理
 *
 * 提供完整的主题切换和管理功能，支持亮色、暗色和自动模式。
 * 自动处理主题切换时的过渡效果，确保切换流畅无闪烁。
 *
 * ## 主要功能
 *
 * 1. 主题切换 - 支持亮色、暗色、自动三种主题模式
 * 2. 自动模式 - 根据系统偏好自动切换主题
 * 3. 颜色适配 - 自动调整主题色的明暗变体（9 个层级）
 * 4. 过渡优化 - 切换时临时禁用过渡效果，避免闪烁
 * 5. 状态持久化 - 主题设置自动保存到 store
 *
 * ## 使用示例
 *
 * ```typescript
 * const { switchThemeStyles } = useTheme()
 *
 * // 切换到暗色主题
 * switchThemeStyles(SystemThemeEnum.DARK)
 *
 * // 切换到亮色主题
 * switchThemeStyles(SystemThemeEnum.LIGHT)
 *
 * // 切换到自动模式（跟随系统）
 * switchThemeStyles(SystemThemeEnum.AUTO)
 * ```
 *
 * @module useTheme
 * @author Art Admin Team
 */

import { useSettingStore } from '@/store/modules/setting'
import { SystemThemeEnum, MenuThemeEnum } from '@/enums/appEnum'
import AppConfig from '@/config'
import { SystemThemeTypes } from '@/types/store'
import { getDarkColor, getLightColor, setElementThemeColor } from '@/utils/ui'
import { usePreferredDark } from '@vueuse/core'
import { watch } from 'vue'

// 默认翡翠绿强调色在暗色模式下自动提亮为 #4FDAA3
const resolveAdaptiveThemeColor = (color: string, isDark: boolean): string => {
  if (isDark && color?.toUpperCase() === '#008A5F') {
    return '#4FDAA3'
  }
  return color
}

export function useTheme() {
  const settingStore = useSettingStore()

  // 禁用过渡效果
  const disableTransitions = () => {
    const style = document.createElement('style')
    style.setAttribute('id', 'disable-transitions')
    style.textContent = '* { transition: none !important; }'
    document.head.appendChild(style)
  }

  // 启用过渡效果
  const enableTransitions = () => {
    const style = document.getElementById('disable-transitions')
    if (style) {
      style.remove()
    }
  }

  // 设置系统主题
  const setSystemTheme = (theme: SystemThemeEnum, themeMode?: SystemThemeEnum) => {
    // 临时禁用过渡效果
    disableTransitions()

    const el = document.getElementsByTagName('html')[0]
    const isDark = theme === SystemThemeEnum.DARK

    if (!themeMode) {
      themeMode = theme
    }

    const currentTheme = AppConfig.systemThemeStyles[theme as keyof SystemThemeTypes]

    if (currentTheme) {
      el.classList.toggle(SystemThemeEnum.DARK, isDark)
    }

    // 设置按钮颜色加深或变浅（默认翡翠绿强调色按明暗自动适配）
    const primary = resolveAdaptiveThemeColor(settingStore.systemThemeColor, isDark)
    setElementThemeColor(primary)

    for (let i = 1; i <= 9; i++) {
      document.documentElement.style.setProperty(
        `--el-color-primary-light-${i}`,
        isDark ? `${getDarkColor(primary, i / 10)}` : `${getLightColor(primary, i / 10)}`
      )
    }

    // 更新store中的主题设置
    settingStore.setGlopTheme(theme, themeMode)

    // 使用 requestAnimationFrame 确保在下一帧恢复过渡效果
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        enableTransitions()
      })
    })
  }

  // 使用 VueUse 的 usePreferredDark 检测系统主题偏好
  const prefersDark = usePreferredDark()

  // 自动设置系统主题
  const setSystemAutoTheme = () => {
    const theme = prefersDark.value ? SystemThemeEnum.DARK : SystemThemeEnum.LIGHT
    setSystemTheme(theme, SystemThemeEnum.AUTO)
  }

  // 切换主题
  const switchThemeStyles = (theme: SystemThemeEnum) => {
    if (theme === SystemThemeEnum.AUTO) {
      setSystemAutoTheme()
    } else {
      setSystemTheme(theme)
    }
  }

  return {
    setSystemTheme,
    setSystemAutoTheme,
    switchThemeStyles,
    prefersDark
  }
}

/**
 * 初始化主题系统
 */
const LEGACY_DEFAULT_THEME_COLORS = ['#5D87FF', '#2563EB', '#6366F1', '#4F46E5']
const RETIRED_DEFAULT_THEME_COLOR = '#0D9488'
const OBSIDIAN_MIGRATION_KEY = 'art-obsidian-precision-v1'
const STARFIELD_MIGRATION_KEY = 'art-starfield-v1'
const DARK_DEFAULT_MIGRATION_KEY = 'art-dark-default-v1'

export function initializeTheme() {
  const settingStore = useSettingStore()
  const prefersDark = usePreferredDark()

  // 旧默认青绿已不在预设中，仍在使用的换成新的默认色
  if (settingStore.systemThemeColor?.toUpperCase() === RETIRED_DEFAULT_THEME_COLOR) {
    settingStore.systemThemeColor = AppConfig.systemMainColor[0]
  }

  // 仅在首次迁移到新版默认主题时重置旧版默认色，避免覆盖用户主动选择的 #6366F1 等官方预设色
  try {
    if (!localStorage.getItem(OBSIDIAN_MIGRATION_KEY)) {
      if (LEGACY_DEFAULT_THEME_COLORS.includes(settingStore.systemThemeColor?.toUpperCase())) {
        settingStore.systemThemeColor = AppConfig.systemMainColor[0]
      }
      settingStore.showWorkTab = false
      settingStore.menuOpenWidth = 248
      localStorage.setItem(OBSIDIAN_MIGRATION_KEY, '1')
    }
    // 升级到星空主题时仅执行一次，之后以用户在设置中的选择为准
    if (!localStorage.getItem(STARFIELD_MIGRATION_KEY)) {
      settingStore.switchMenuStyles(MenuThemeEnum.DESIGN)
      // 字号上调后，仍为旧默认宽度的侧栏同步加宽
      if (settingStore.menuOpenWidth === 228) settingStore.menuOpenWidth = 248
      // 旧默认的横移切页会让文字来回错位
      if (settingStore.pageTransition === 'slide-left') settingStore.setPageTransition('fade')
      localStorage.setItem(STARFIELD_MIGRATION_KEY, '1')
    }
    // 默认主题由跟随系统改为深色，仅执行一次；手动选过亮色的用户保持亮色
    if (!localStorage.getItem(DARK_DEFAULT_MIGRATION_KEY)) {
      if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
        settingStore.setGlopTheme(SystemThemeEnum.DARK, SystemThemeEnum.DARK)
      }
      localStorage.setItem(DARK_DEFAULT_MIGRATION_KEY, '1')
    }
  } catch {
    // 隐私模式忽略
  }

  // 根据系统偏好应用主题
  const applyThemeByMode = () => {
    const el = document.getElementsByTagName('html')[0]
    let actualTheme = settingStore.systemThemeType

    // 如果是 AUTO 模式，检测系统偏好
    if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
      actualTheme = prefersDark.value ? SystemThemeEnum.DARK : SystemThemeEnum.LIGHT
      // 更新实际应用的主题类型
      settingStore.systemThemeType = actualTheme
    }

    // 设置主题 class（使用 classList 保留 color-weak 等辅助类名）
    const isDark = actualTheme === SystemThemeEnum.DARK
    const currentTheme = AppConfig.systemThemeStyles[actualTheme as keyof SystemThemeTypes]
    if (currentTheme) {
      el.classList.toggle(SystemThemeEnum.DARK, isDark)
    }

    // 设置主题颜色（默认翡翠绿在暗色下自动提亮）
    const primary = resolveAdaptiveThemeColor(settingStore.systemThemeColor, isDark)
    setElementThemeColor(primary)

    // 设置圆角
    document.documentElement.style.setProperty('--custom-radius', `${settingStore.customRadius}rem`)
  }

  // 应用主题
  applyThemeByMode()

  // 持续监听系统主题偏好，用户后续切换为 AUTO 模式时也能立即响应
  watch(
    prefersDark,
    () => {
      if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
        applyThemeByMode()
      }
    },
    { immediate: false }
  )
}
