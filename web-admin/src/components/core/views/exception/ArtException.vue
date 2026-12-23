<!-- 异常页：星空前的大号状态码 -->
<template>
  <div class="art-exception">
    <ArtStarfield :scene="SCENE" />
    <div class="art-exception-core">
      <h1>{{ data.title }}</h1>
      <p>{{ data.desc }}</p>
      <ElButton type="primary" size="large" @click="backHome">{{ data.btnText }}</ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
  import ArtStarfield from '@/components/core/effects/art-starfield/index.vue'
  import { useCommon } from '@/hooks/core/useCommon'
  import { useUserStore } from '@/store/modules/user'
  import type { SkyScene } from '@/utils/ui/starfield'

  const router = useRouter()
  const userStore = useUserStore()

  interface ExceptionData {
    /** 标题 */
    title: string
    /** 描述 */
    desc: string
    /** 按钮文本 */
    btnText: string
  }

  defineProps<{
    data: ExceptionData
  }>()

  const SCENE: SkyScene = { speed: 0.4, origin: [0.68, 0.42], quiet: [0.5, 0.12] }

  const { homePath } = useCommon()

  const backHome = () => {
    const targetHomePath = homePath.value || '/'

    if (!userStore.isLogin) {
      router.push({
        name: 'Login',
        query: { redirect: targetHomePath }
      })
      return
    }

    router.push(targetHomePath)
  }
</script>

<style lang="scss" scoped>
  .art-exception {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 100vh;
    padding: 0 9vw 8vh;
    overflow: hidden;
    background: var(--art-shell-bg);
    isolation: isolate;

    > canvas {
      z-index: -1;
    }
  }

  .art-exception-core {
    h1 {
      margin: 0 0 0 -0.04em;
      font-size: clamp(104px, 13vw, 220px);
      font-weight: 620;
      font-variant-numeric: tabular-nums;
      line-height: 0.95;
      color: var(--art-gray-900);
      letter-spacing: -0.06em;
    }

    p {
      margin: 22px 0 28px;
      font-size: 18px;
      color: var(--art-gray-800);
    }
  }
</style>
