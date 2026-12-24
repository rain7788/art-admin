<!-- 授权页右上角组件 -->
<template>
  <div
    class="absolute w-full flex-cb top-4.5 z-10 flex-c"
    :class="hideMobileLogo ? '!justify-end' : '!justify-end max-[1180px]:!justify-between'"
  >
    <div v-if="!hideMobileLogo" class="flex-cc !hidden max-[1180px]:!flex ml-2 max-sm:ml-6">
      <ArtLogo class="icon" size="38" />
      <h1 class="text-lg font-semibold ml-2 tracking-tight">{{ AppConfig.systemInfo.name }}</h1>
    </div>

    <div class="flex-cc gap-1.5 mr-2 max-sm:mr-5">
      <div class="color-picker-expandable relative flex-c max-sm:!hidden">
        <div
          class="color-dots absolute right-0 rounded-full flex-c gap-2 rounded-5 px-2.5 py-2 pr-10 pl-2.5 opacity-0"
        >
          <button
            v-for="(color, index) in mainColors"
            :key="color"
            type="button"
            class="color-dot relative size-5 c-p flex-cc rounded-full border-0 p-0 opacity-0"
            :class="{ active: color === systemThemeColor }"
            :style="{ background: color, '--index': index }"
            :aria-label="`${$t('topBar.auth.themeColor')} ${color}`"
            :aria-pressed="color === systemThemeColor"
            @click="changeThemeColor(color)"
          >
            <ArtSvgIcon v-if="color === systemThemeColor" icon="ri:check-fill" class="text-white" />
          </button>
        </div>
        <button
          type="button"
          class="btn palette-btn relative z-[2] h-8 w-8 c-p flex-cc border-0 bg-transparent p-0 rounded-lg tad-300"
          :title="$t('topBar.auth.themeColor')"
          :aria-label="$t('topBar.auth.themeColor')"
        >
          <ArtSvgIcon
            icon="ri:palette-line"
            class="text-xl text-g-800 transition-colors duration-300"
          />
        </button>
      </div>
      <ElDropdown
        v-if="shouldShowLanguage"
        @command="changeLanguage"
        popper-class="langDropDownStyle"
      >
        <button
          type="button"
          class="btn language-btn h-8 w-8 c-p flex-cc border-0 bg-transparent p-0 rounded-lg tad-300"
          :title="$t('topBar.auth.language')"
          :aria-label="$t('topBar.auth.language')"
        >
          <ArtSvgIcon
            icon="ri:translate-2"
            class="text-[19px] text-g-800 transition-colors duration-300"
          />
        </button>
        <template #dropdown>
          <ElDropdownMenu>
            <div v-for="lang in languageOptions" :key="lang.value" class="lang-btn-item">
              <ElDropdownItem
                :command="lang.value"
                :class="{ 'is-selected': locale === lang.value }"
              >
                <span class="menu-txt">{{ lang.label }}</span>
                <ArtSvgIcon icon="ri:check-fill" class="text-base" v-if="locale === lang.value" />
              </ElDropdownItem>
            </div>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
      <button
        v-if="shouldShowThemeToggle && !hideThemeToggle"
        type="button"
        class="btn theme-btn h-8 w-8 c-p flex-cc border-0 bg-transparent p-0 rounded-lg tad-300"
        :title="isDark ? $t('topBar.actions.lightMode') : $t('topBar.actions.darkMode')"
        :aria-label="isDark ? $t('topBar.actions.lightMode') : $t('topBar.actions.darkMode')"
        @click="themeAnimation"
      >
        <ArtSvgIcon
          :icon="isDark ? 'ri:sun-fill' : 'ri:moon-line'"
          class="text-xl text-g-800 transition-colors duration-300"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { useI18n } from 'vue-i18n'
  import { useSettingStore } from '@/store/modules/setting'
  import { useUserStore } from '@/store/modules/user'
  import { useHeaderBar } from '@/hooks/core/useHeaderBar'
  import { themeAnimation } from '@/utils/ui/animation'
  import { languageOptions } from '@/locales'
  import { LanguageEnum } from '@/enums/appEnum'
  import AppConfig from '@/config'

  defineOptions({ name: 'AuthTopBar' })

  withDefaults(
    defineProps<{
      hideMobileLogo?: boolean
      /** 固定场景的页面不受明暗主题影响，可隐藏切换按钮 */
      hideThemeToggle?: boolean
    }>(),
    {
      hideMobileLogo: false
    }
  )

  const settingStore = useSettingStore()
  const userStore = useUserStore()
  const { isDark, systemThemeColor } = storeToRefs(settingStore)
  const { shouldShowThemeToggle, shouldShowLanguage } = useHeaderBar()
  const { locale } = useI18n()

  const mainColors = AppConfig.systemMainColor
  const color = systemThemeColor // css v-bind 使用

  const changeLanguage = (lang: LanguageEnum) => {
    if (locale.value === lang) return
    locale.value = lang
    userStore.setLanguage(lang)
  }

  const changeThemeColor = (color: string) => {
    if (systemThemeColor.value === color) return
    settingStore.setElementTheme(color)
    settingStore.reload()
  }
</script>

<style scoped>
  .color-dots {
    pointer-events: none;
    backdrop-filter: blur(10px);
    box-shadow: 0 2px 12px var(--art-gray-300);
    transition:
      opacity 0.3s ease,
      transform 0.3s ease;
    transform: translateX(10px);
  }

  .color-dot {
    box-shadow: 0 2px 4px rgb(0 0 0 / 15%);
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    transition-delay: calc(var(--index) * 0.05s);
    transform: translateX(20px) scale(0.8);
  }

  .color-dot:hover {
    box-shadow: 0 4px 8px rgb(0 0 0 / 20%);
    transform: translateX(0) scale(1.1);
  }

  .color-picker-expandable:hover .color-dots,
  .color-picker-expandable:focus-within .color-dots {
    pointer-events: auto;
    opacity: 1;
    transform: translateX(0);
  }

  .color-picker-expandable:hover .color-dot,
  .color-picker-expandable:focus-within .color-dot {
    opacity: 1;
    transform: translateX(0) scale(1);
  }

  .btn:focus-visible,
  .color-dot:focus-visible {
    outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
    outline-offset: 2px;
  }

  .dark .color-dots {
    background-color: var(--art-gray-200);
    box-shadow: none;
  }

  .color-picker-expandable:hover .palette-btn :deep(.art-svg-icon),
  .color-picker-expandable:focus-within .palette-btn :deep(.art-svg-icon) {
    color: v-bind(color);
  }
</style>
