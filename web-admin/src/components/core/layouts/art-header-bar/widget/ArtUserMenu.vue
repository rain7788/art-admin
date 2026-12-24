<!-- 用户菜单（支持顶栏与侧栏底部双形态） -->
<template>
  <ElPopover
    ref="userMenuPopover"
    :placement="variant === 'sidebar' ? 'top-start' : 'bottom-end'"
    width="14.75rem"
    :hide-after="0"
    :offset="10"
    :trigger="variant === 'sidebar' ? 'click' : 'hover'"
    :show-arrow="false"
    popper-class="user-menu-popover"
    popper-style="padding: 6px 14px;"
  >
    <template #reference>
      <button v-if="variant === 'sidebar'" type="button" class="sidebar-user-chip">
        <span class="sidebar-user-avatar art-mono">
          {{ userInitial }}
        </span>
        <span class="sidebar-user-meta">
          <span class="sidebar-user-name">{{ userInfo.realName || userInfo.username }}</span>
          <span class="sidebar-user-handle art-mono">@{{ userInfo.username || 'admin' }}</span>
        </span>
        <ArtSvgIcon icon="ri:expand-up-down-line" class="text-xs text-g-500 shrink-0" />
      </button>

      <button
        v-else
        type="button"
        class="topbar-user-chip flex-c gap-2 pl-1 pr-2.5 py-1 c-p rounded-full border border-[var(--default-border)] bg-[var(--art-surface-subtle)] hover:border-[var(--default-border-dashed)] transition-colors max-sm:pr-1"
      >
        <span class="topbar-user-avatar art-mono">
          {{ userInitial }}
        </span>
        <span class="text-xs font-medium text-g-800 max-w-24 truncate max-sm:hidden">
          {{ userInfo.realName || userInfo.username }}
        </span>
      </button>
    </template>
    <template #default>
      <div class="pt-2.5 pb-1">
        <div class="flex-c pb-2.5 px-0.5">
          <span class="popover-user-avatar art-mono mr-3">
            {{ userInitial }}
          </span>
          <div class="min-w-0 flex-1">
            <span class="block text-sm font-semibold text-g-900 truncate">
              {{ userInfo.realName || userInfo.username }}
            </span>
            <span class="art-mono block text-xs text-g-500 truncate mt-0.5">
              @{{ userInfo.username }}
            </span>
          </div>
        </div>
        <ul class="pt-3 mt-1 border-t border-[var(--art-card-border)]">
          <li>
            <button type="button" class="btn-item" @click="openChangePassword()">
              <ArtSvgIcon icon="ri:lock-password-line" />
              <span>{{ $t('topBar.user.changePassword') }}</span>
            </button>
          </li>
          <li v-if="shouldShowLanguage">
            <button type="button" class="btn-item" @click="toggleLanguage()">
              <ArtSvgIcon icon="ri:translate-2" />
              <span class="flex-1 text-left">{{ $t('topBar.user.language') }}</span>
              <span class="art-mono text-[12px] text-g-500">
                {{ locale === 'zh' ? '中文' : 'EN' }}
              </span>
            </button>
          </li>
          <div class="w-full h-px my-2 bg-[var(--art-card-border)]"></div>
          <button type="button" class="log-out c-p w-full" @click="loginOut">
            {{ $t('topBar.user.logout') }}
          </button>
        </ul>
      </div>
    </template>
  </ElPopover>
  <ChangePasswordDialog v-model:visible="showChangePasswordDialog" />
</template>

<script setup lang="ts">
  import { useI18n } from 'vue-i18n'
  import { ElMessageBox } from 'element-plus'
  import { LanguageEnum } from '@/enums/appEnum'
  import { useUserStore } from '@/store/modules/user'
  import { useHeaderBar } from '@/hooks/core/useHeaderBar'
  import ChangePasswordDialog from './ChangePasswordDialog.vue'

  defineOptions({ name: 'ArtUserMenu' })

  withDefaults(
    defineProps<{
      variant?: 'topbar' | 'sidebar'
    }>(),
    {
      variant: 'topbar'
    }
  )

  const { t, locale } = useI18n()
  const userStore = useUserStore()
  const { shouldShowLanguage } = useHeaderBar()

  const { getUserInfo: userInfo } = storeToRefs(userStore)
  const userMenuPopover = ref()
  const showChangePasswordDialog = ref(false)

  const userInitial = computed(() => {
    const raw = (userInfo.value.realName || userInfo.value.username || 'A').trim()
    return raw.slice(0, 1).toUpperCase()
  })

  const toggleLanguage = (): void => {
    const next = locale.value === LanguageEnum.ZH ? LanguageEnum.EN : LanguageEnum.ZH
    locale.value = next
    userStore.setLanguage(next)
    closeUserMenu()
  }

  /**
   * 打开修改密码弹窗
   */
  const openChangePassword = (): void => {
    closeUserMenu()
    setTimeout(() => {
      showChangePasswordDialog.value = true
    }, 180)
  }

  /**
   * 用户登出确认
   */
  const loginOut = (): void => {
    closeUserMenu()
    setTimeout(() => {
      ElMessageBox.confirm(t('common.logOutTips'), t('common.tips'), {
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel'),
        customClass: 'login-out-dialog'
      })
        .then(() => {
          userStore.logOutAndRevoke()
        })
        .catch(() => {})
    }, 180)
  }

  /**
   * 关闭用户菜单弹出层
   */
  const closeUserMenu = (): void => {
    setTimeout(() => {
      userMenuPopover.value?.hide()
    }, 80)
  }
</script>

<style scoped>
  @reference '@styles/core/tailwind.css';

  @layer components {
    .sidebar-user-chip {
      display: flex;
      gap: 9px;
      align-items: center;
      width: 100%;
      padding: 6px 8px;
      text-align: left;
      cursor: pointer;
      background: transparent;
      border: none;
      border-radius: 7px;
      outline: none;
      transition: background-color 0.14s ease;

      &:hover {
        background-color: var(--art-hover-color);
      }

      &:focus-visible {
        outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
        outline-offset: -2px;
      }
    }

    .topbar-user-chip:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
      outline-offset: 2px;
    }

    .sidebar-user-avatar {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 26px;
      height: 26px;
      font-size: 12px;
      font-weight: 700;
      color: var(--theme-color);
      background: var(--art-el-active-color);
      border-radius: 7px;
    }

    .sidebar-user-meta {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }

    .sidebar-user-name {
      overflow: hidden;
      font-size: 14px;
      font-weight: 600;
      line-height: 1.2;
      color: var(--art-gray-900);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sidebar-user-handle {
      margin-top: 2px;
      overflow: hidden;
      font-size: 12px;
      line-height: 1.1;
      color: var(--art-gray-500);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .topbar-user-avatar {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 24px;
      height: 24px;
      font-size: 12px;
      font-weight: 700;
      line-height: 1;
      color: var(--theme-color);
      background: var(--art-el-active-color);
      border-radius: 999px;
    }

    .popover-user-avatar {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 34px;
      height: 34px;
      font-size: 14px;
      font-weight: 700;
      color: var(--theme-color);
      background: var(--art-el-active-color);
      border-radius: 9px;
    }

    .btn-item {
      @apply flex w-full items-center px-2.5 py-2 mb-1 select-none rounded-lg cursor-pointer text-g-700 transition-colors border-0 bg-transparent text-left;

      span {
        @apply text-sm;
      }

      .art-svg-icon {
        @apply mr-2 text-base text-g-600;
      }

      &:hover {
        @apply text-g-900;

        background-color: var(--art-hover-color);
      }

      &:focus-visible {
        outline: 2px solid color-mix(in srgb, var(--theme-color) 65%, transparent);
        outline-offset: -2px;
      }
    }
  }

  .log-out {
    @apply py-1.5 mt-2.5 text-xs font-medium text-center text-g-700 bg-transparent border border-[var(--default-border)] rounded-lg transition-all duration-200 hover:border-danger/40 hover:text-danger hover:bg-danger/5;

    &:focus-visible {
      outline: 2px solid color-mix(in srgb, var(--art-danger) 65%, transparent);
      outline-offset: 2px;
    }
  }
</style>
