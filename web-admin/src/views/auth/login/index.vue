<!-- 登录页面（星空背景 · 居中欢迎卡片） -->
<template>
  <div
    class="login-app-page dark relative flex-cc w-full min-h-screen overflow-hidden px-4 py-10"
    :class="{ 'is-leaving': leaving }"
  >
    <!-- 动态星空：验证通过后加速，登录成功进入跃迁 -->
    <ArtStarfield :count="3000" :speed="starSpeed" />

    <!-- 顶栏工具（主题色 / 语言 / 明暗切换） -->
    <AuthTopBar class="left-0" hide-mobile-logo hide-theme-toggle />

    <!-- 居中 App 欢迎卡片 -->
    <div class="login-app-card relative z-[2] w-full max-w-[440px]">
      <!-- 品牌标识与欢迎标题 -->
      <div class="mb-8 text-center">
        <div class="flex-cc mb-5">
          <ArtLogo :size="Math.round(60 * uiScale)" />
        </div>
        <h1 class="text-[30px] font-semibold tracking-tight text-g-900">
          {{ $t('login.title') }}
        </h1>
        <p class="mt-2 text-[15px] text-g-600">
          {{ $t('login.subTitle') }}
        </p>
      </div>

      <!-- 登录表单 -->
      <ElForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        :key="formKey"
        @keyup.enter="handleSubmit"
      >
        <ElFormItem prop="username">
          <ElInput
            class="login-input"
            :placeholder="$t('login.placeholder.username')"
            v-model.trim="formData.username"
          >
            <template #prefix>
              <ArtSvgIcon icon="ri:user-3-line" class="text-g-500 text-base" />
            </template>
          </ElInput>
        </ElFormItem>

        <ElFormItem prop="password">
          <ElInput
            class="login-input"
            :placeholder="$t('login.placeholder.password')"
            v-model.trim="formData.password"
            type="password"
            autocomplete="off"
            show-password
          >
            <template #prefix>
              <ArtSvgIcon icon="ri:lock-2-line" class="text-g-500 text-base" />
            </template>
          </ElInput>
        </ElFormItem>

        <!-- 拖拽人机验证 -->
        <div class="relative pb-5 mt-5">
          <div
            class="login-verify-box relative z-[2] overflow-hidden select-none rounded-[10px] border transition-colors duration-200"
            :class="{ '!border-[#ff8b9a]': !isPassing && isClickPass }"
          >
            <ArtDragVerify
              ref="dragVerify"
              v-model:value="isPassing"
              :height="Math.round(48 * uiScale)"
              :textSize="`${15 * uiScale}px`"
              radius="10px"
              :text="$t('login.sliderText')"
              textColor="var(--art-gray-700)"
              :successText="$t('login.sliderSuccessText')"
              progressBarBg="rgb(94 234 212 / 14%)"
              completedBg="rgb(94 234 212 / 16%)"
              completedColor="#8ff3e2"
              background="rgb(255 255 255 / 5%)"
              handlerBg="rgb(255 255 255 / 9%)"
            />
          </div>
          <p
            class="absolute top-0 z-[1] px-px mt-2.5 text-[13px] text-[#ff8b9a] transition-all duration-300"
            :class="!isPassing && isClickPass ? 'translate-y-11' : 'opacity-0'"
          >
            {{ $t('login.placeholder.slider') }}
          </p>
        </div>

        <div class="mt-4">
          <ElButton
            class="w-full login-submit-btn"
            type="primary"
            @click="handleSubmit"
            :loading="loading"
            v-ripple
          >
            {{ $t('login.btnText') }}
          </ElButton>
        </div>
      </ElForm>

      <!-- 极简底部注脚 -->
      <div class="mt-7 pt-4 border-t border-[var(--art-card-border)] text-center">
        <span class="art-mono text-[13px] text-g-500">
          {{ AppConfig.systemInfo.name }} · .NET 10 · Vue 3.5
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import { useUserStore } from '@/store/modules/user'
  import { useI18n } from 'vue-i18n'
  import { HttpError } from '@/utils/http/error'
  import { fetchLogin } from '@/api/auth'
  import { getDemoAccount } from '@/utils/appConfig'
  import { ElNotification, type FormInstance, type FormRules } from 'element-plus'
  import { useUiScale } from '@/hooks/core/useUiScale'
  import { RoutesAlias } from '@/router/routesAlias'
  import ArtStarfield from '@/components/core/effects/art-starfield/index.vue'
  import ArtDragVerify from '@/components/core/forms/art-drag-verify/index.vue'

  defineOptions({ name: 'Login' })

  const { t, locale } = useI18n()
  const formKey = ref(0)

  const uiScale = useUiScale()
  const reducedMotion = usePreferredReducedMotion()
  const leaving = ref(false)

  // 巡航 → 验证通过后小幅加速 → 提交登录时进入跃迁，失败则自然减速
  const starSpeed = computed(() => {
    if (loading.value || leaving.value) return 13
    return isPassing.value ? 3 : 1
  })

  // 监听语言切换，重置表单校验
  watch(locale, () => {
    formKey.value++
  })

  const dragVerify = ref()
  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()
  const isPassing = ref(false)
  const isClickPass = ref(false)
  const formRef = ref<FormInstance>()

  const formData = reactive({
    username: '',
    password: ''
  })

  const rules = computed<FormRules>(() => ({
    username: [{ required: true, message: t('login.placeholder.username'), trigger: 'blur' }],
    password: [{ required: true, message: t('login.placeholder.password'), trigger: 'blur' }]
  }))

  const loading = ref(false)

  onMounted(() => {
    // 本地开发或演示站点配置了演示账号时预填，正式环境保持为空
    const demoAccount = getDemoAccount()
    if (demoAccount) {
      formData.username = demoAccount.username
      formData.password = demoAccount.password
    }
  })

  // 登录提交
  const handleSubmit = async () => {
    if (!formRef.value) return

    try {
      const valid = await formRef.value.validate()
      if (!valid) return

      if (!isPassing.value) {
        isClickPass.value = true
        return
      }

      loading.value = true

      const { username, password } = formData
      const {
        token,
        refreshToken,
        username: respUsername,
        realName
      } = await fetchLogin({
        username,
        password
      })

      if (!token) {
        throw new Error('Login failed - no token received')
      }

      userStore.setToken(token, refreshToken)
      userStore.setLoginStatus(true)

      const displayName = realName || respUsername || username
      showLoginSuccessNotice(displayName)

      const rawRedirect = route.query.redirect as string | undefined
      const redirect = rawRedirect && !rawRedirect.startsWith(RoutesAlias.Login) ? rawRedirect : '/'
      // 卡片淡出、星空跃迁后再进入系统；减弱动态效果时直接跳转
      if (reducedMotion.value !== 'reduce') {
        leaving.value = true
        await new Promise((resolve) => setTimeout(resolve, 950))
      }
      await router.push(redirect)
    } catch (error) {
      if (!(error instanceof HttpError)) {
        console.error('[Login] Unexpected error:', error)
      }
    } finally {
      loading.value = false
      leaving.value = false
      resetDragVerify()
    }
  }

  const resetDragVerify = () => {
    isClickPass.value = false
    dragVerify.value?.reset()
  }

  const showLoginSuccessNotice = (displayName?: string) => {
    setTimeout(() => {
      ElNotification({
        title: t('login.success.title'),
        type: 'success',
        duration: 2500,
        zIndex: 10000,
        message: displayName
          ? `${t('login.success.message')}, ${displayName}!`
          : `${t('login.success.message')}!`
      })
    }, 600)
  }
</script>

<style scoped>
  @import './style.css';
</style>

<style lang="scss" scoped>
  // 登录页固定为深空场景，不随明暗主题变化
  .login-app-page {
    --el-text-color-regular: #eaf6f3;
    --el-text-color-placeholder: #8aa5a0;
    --el-color-primary: #5eead4;
    --mint: #5eead4;

    // 深空背景更暗，文字灰阶比常规暗色模式提亮一档
    --art-gray-500: #8ba6a1;
    --art-gray-600: #a9c3be;
    --art-gray-700: #c6dad6;
    --art-gray-800: #dcebe8;
    --art-gray-900: #f3fffc;

    background: #03080a;
  }

  .login-app-card {
    padding: 44px 40px 30px;
    background: linear-gradient(180deg, rgb(20 38 40 / 62%), rgb(9 19 21 / 72%));
    backdrop-filter: blur(20px) saturate(1.3);
    border-radius: 22px;
    box-shadow:
      inset 0 1px 0 rgb(214 255 247 / 16%),
      inset 0 0 0 1px rgb(214 255 247 / 8%),
      0 40px 120px rgb(0 0 0 / 55%);
    transition:
      opacity 0.6s ease,
      transform 0.95s cubic-bezier(0.5, 0, 0.75, 0);
    animation: loginCardIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;

    @media (width <= 480px) {
      padding: 34px 24px 26px;
    }
  }

  // 跃迁：卡片迎面掠过，画面最后被星光吞没
  .is-leaving {
    .login-app-card {
      opacity: 0;
      transform: scale(1.22);
      animation: none;
    }

    &::after {
      position: absolute;
      inset: 0;
      z-index: 5;
      pointer-events: none;
      content: '';
      background: radial-gradient(circle, #dffcf6, #5eead4 45%, #0d3a36);
      animation: loginFlash 0.95s cubic-bezier(0.7, 0, 0.84, 0) both;
    }
  }

  .login-verify-box {
    border-color: rgb(214 255 247 / 10%);

    :deep(.drag_verify) {
      border: none !important;
      border-radius: 11px !important;
    }

    :deep(.dv_handler) {
      border-right: 1px solid rgb(214 255 247 / 10%);
    }
  }

  .login-input {
    :deep(.el-input__wrapper) {
      height: 48px;
      padding: 0 16px;
      background-color: rgb(255 255 255 / 5%);
      border-radius: 12px;
      box-shadow: 0 0 0 1px rgb(214 255 247 / 10%) inset;
      transition:
        box-shadow 0.18s ease,
        background-color 0.18s ease;

      &:hover {
        background-color: rgb(255 255 255 / 7%);
      }

      &.is-focus {
        background-color: rgb(255 255 255 / 8%);
        box-shadow:
          0 0 0 1.5px var(--mint) inset,
          0 0 0 4px rgb(94 234 212 / 14%);
      }
    }

    :deep(.el-input__inner) {
      font-size: 16px;
    }
  }

  .login-submit-btn {
    --el-button-bg-color: var(--mint) !important;
    --el-button-border-color: var(--mint) !important;
    --el-button-text-color: #04211d !important;
    --el-button-hover-bg-color: #8ff3e2 !important;
    --el-button-hover-border-color: #8ff3e2 !important;
    --el-button-hover-text-color: #04211d !important;
    --el-button-active-bg-color: #3fd9c2 !important;
    --el-button-active-border-color: #3fd9c2 !important;
    --el-button-active-text-color: #04211d !important;

    height: 50px !important;
    font-size: 16px !important;
    font-weight: 620 !important;
    border-radius: 12px !important;
    box-shadow: 0 10px 34px rgb(45 212 191 / 26%) !important;
  }

  @keyframes loginCardIn {
    from {
      opacity: 0;
      transform: translateY(18px) scale(0.97);
    }
  }

  @keyframes loginFlash {
    from {
      opacity: 0;
    }

    to {
      opacity: 0.9;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .login-app-card {
      animation: none;
    }
  }
</style>
