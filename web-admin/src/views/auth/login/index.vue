<!-- 登录页：整屏星空，表单直接落在安静的一侧；拖动滑块时逐渐加速，登录成功后穿梭进入系统 -->
<template>
  <div class="login-page" :class="{ 'is-leaving': leaving }">
    <ArtStarfield ref="skyRef" class="login-sky" :scene="scene" />

    <main class="login-panel">
      <AuthTopBar hide-mobile-logo />

      <div class="login-form">
        <div class="login-brand">
          <ArtLogo :size="Math.round(36 * uiScale)" />
          <span>{{ AppConfig.systemInfo.name }}</span>
        </div>
        <h1>{{ $t('login.title') }}</h1>

        <!-- 登录表单 -->
        <ElForm
          ref="formRef"
          :model="formData"
          :rules="rules"
          :key="formKey"
          @keyup.enter="handleSubmit"
        >
          <ElFormItem prop="username">
            <label class="login-label" for="login-username">{{ $t('login.username') }}</label>
            <ElInput
              id="login-username"
              class="login-input"
              autocomplete="username"
              v-model.trim="formData.username"
            >
            </ElInput>
          </ElFormItem>

          <ElFormItem prop="password">
            <label class="login-label" for="login-password">{{ $t('login.password') }}</label>
            <ElInput
              id="login-password"
              class="login-input"
              v-model.trim="formData.password"
              type="password"
              autocomplete="current-password"
              show-password
            >
            </ElInput>
          </ElFormItem>

          <!-- 拖拽人机验证 -->
          <div class="relative pb-6 mt-8">
            <div
              class="login-verify-box relative z-[2] overflow-hidden select-none rounded-[12px] border transition-colors duration-200"
              :class="{ '!border-danger': !isPassing && isClickPass }"
            >
              <ArtDragVerify
                ref="dragVerify"
                v-model:value="isPassing"
                :height="Math.round(48 * uiScale)"
                :textSize="`${14 * uiScale}px`"
                radius="12px"
                :text="$t('login.sliderText')"
                textColor="var(--art-gray-700)"
                :successText="$t('login.sliderSuccessText')"
                progressBarBg="color-mix(in srgb, var(--theme-color) 20%, transparent)"
                completedBg="color-mix(in srgb, var(--theme-color) 20%, transparent)"
                completedColor="var(--theme-color)"
                background="var(--art-hover-color)"
                handlerBg="var(--art-active-color)"
                @progress="progress = $event"
              />
            </div>
            <p
              class="absolute top-0 z-[1] px-px mt-2.5 text-[13px] text-danger transition-all duration-300"
              :class="!isPassing && isClickPass ? 'translate-y-12' : 'opacity-0'"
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
      </div>
    </main>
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
  import { useMotion } from '@/hooks/core/useMotion'
  import { useUiScale } from '@/hooks/core/useUiScale'
  import { RoutesAlias } from '@/router/routesAlias'
  import ArtStarfield from '@/components/core/effects/art-starfield/index.vue'
  import type { SkyScene } from '@/utils/ui/starfield'
  import ArtDragVerify from '@/components/core/forms/art-drag-verify/index.vue'

  defineOptions({ name: 'Login' })

  const { t, locale } = useI18n()
  const formKey = ref(0)

  const uiScale = useUiScale()
  const { enabled: motionOn } = useMotion()
  const { width: viewportWidth } = useWindowSize()
  const skyRef = ref<InstanceType<typeof ArtStarfield>>()
  const loading = ref(false)
  const leaving = ref(false)
  /** 滑块进度 0 ~ 1 */
  const progress = ref(0)

  // 平时缓缓向前；拖动滑块时逐渐加速，登录成功时进入穿梭
  const scene = computed<SkyScene>(() => {
    const narrow = viewportWidth.value <= 900
    return {
      speed: leaving.value ? 14 : loading.value ? 3 : 0.55 + progress.value * 1.7,
      origin: narrow ? [0.5, 0.3] : [0.36, 0.5],
      quiet: leaving.value ? [2, 3] : narrow ? [-0.5, 2] : [0.48, 0.74]
    }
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
        skyRef.value?.pulse({ x: 0, bad: true, power: 0.7 })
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
      // 表单淡出、星空加速到穿梭后再进入系统；关闭动效时直接跳转
      if (motionOn.value) {
        leaving.value = true
        await new Promise((resolve) => setTimeout(resolve, 780))
      }
      await router.push(redirect)
    } catch (error) {
      skyRef.value?.pulse({ x: 0, bad: true })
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

<style lang="scss" scoped>
  .login-page {
    position: relative;
    width: 100%;
    height: 100vh;
    height: 100dvh;
    overflow: hidden;
    background: var(--art-shell-bg);
    isolation: isolate;
  }

  .login-sky {
    z-index: -1;
    background: var(--art-shell-bg);
  }

  // 表单直接落在星空上，不加底板
  .login-panel {
    position: absolute;
    inset: 0 0 0 62%;
    display: grid;
    align-items: center;
    padding: 0 8.5vw 0 3vw;
    animation: login-panel-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .login-form {
    width: 100%;
    max-width: 380px;

    h1 {
      margin: 0 0 32px;
      font-size: 36px;
      font-weight: 620;
      line-height: 1.2;
      color: var(--art-gray-900);
      letter-spacing: -0.03em;
    }
  }

  .login-brand {
    display: flex;
    gap: 13px;
    align-items: center;
    margin-bottom: 24px;
    font-size: 17px;
    font-weight: 620;
    color: var(--art-gray-900);
    letter-spacing: -0.01em;
  }

  .login-label {
    display: block;
    width: 100%;
    font-size: 14px;
    line-height: 1.6;
    color: var(--art-gray-600);
  }

  .login-form :deep(.el-form-item) {
    margin-bottom: 32px;
  }

  .login-form :deep(.el-form-item__error) {
    padding-top: 6px;
    font-size: 14px;
  }

  // 只有一条底线的输入框，聚焦时底线从左展开
  .login-input {
    position: relative;

    &::after {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      height: 2px;
      content: '';
      background: var(--theme-color);
      transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      transform: scaleX(0);
      transform-origin: left;
    }

    &:focus-within::after {
      transform: scaleX(1);
    }

    :deep(.el-input__wrapper) {
      height: 50px;
      padding: 0;
      background: transparent !important;
      border-radius: 0 !important;
      box-shadow: 0 1px 0 var(--art-gray-400) !important;
      transition: box-shadow 0.2s ease;
    }

    &:hover :deep(.el-input__wrapper) {
      box-shadow: 0 1px 0 var(--art-gray-500) !important;
    }

    html:not(.dark) & :deep(.el-input__wrapper) {
      box-shadow: 0 1px 0 rgb(15 23 42 / 24%) !important;
    }

    html:not(.dark) &:hover :deep(.el-input__wrapper) {
      box-shadow: 0 1px 0 rgb(15 23 42 / 46%) !important;
    }

    :deep(.el-input__inner) {
      height: 50px;
      font-size: 17px;
      color: var(--art-gray-900);

      // 浏览器自动填充时保持底色一致
      &:-webkit-autofill {
        transition: background-color 9999s;
        -webkit-text-fill-color: var(--art-gray-900);
      }
    }
  }

  .login-verify-box {
    border-color: var(--art-card-border);

    :deep(.drag_verify) {
      border: none !important;
      border-radius: 11px !important;
    }

    :deep(.dv_handler) {
      border-right: 1px solid var(--art-card-border);
    }
  }

  .login-submit-btn {
    height: 50px !important;
    font-size: 16px !important;
    font-weight: 620 !important;
    border-radius: 12px !important;
  }

  // 登录成功：表单迅速淡出，只留下穿梭的星空
  .is-leaving .login-panel {
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.32s ease;
    animation: none;
  }

  @keyframes login-panel-in {
    from {
      opacity: 0;
      transform: translateY(18px);
    }
  }

  @media (width <= 900px) {
    .login-panel {
      inset: 0;
      padding: 72px 24px 40px;
      overflow: hidden auto;
    }

    .login-form {
      max-width: 480px;
      margin: 0 auto;

      h1 {
        margin-bottom: 24px;
        font-size: 30px;
      }

      :deep(.el-form-item) {
        margin-bottom: 28px;
      }
    }

    .login-brand {
      margin-bottom: 14px;
      font-size: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .login-panel {
      animation: none;
    }
  }
</style>
