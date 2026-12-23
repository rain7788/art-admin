<!-- 布局容器（Obsidian Precision · 全幅通栏发丝线工作台） -->
<template>
  <div class="app-layout">
    <aside id="app-sidebar">
      <ArtSidebarMenu />
    </aside>

    <main id="app-main">
      <ArtPageLight />
      <div id="app-header" :class="{ 'is-scrolled': !arrivedState.top }">
        <ArtHeaderBar />
      </div>
      <div id="app-content" ref="contentRef">
        <ArtPageContent />
      </div>
    </main>

    <div id="app-global">
      <ArtGlobalComponent />
    </div>
  </div>
</template>

<script setup lang="ts">
  import ArtPageLight from '@/components/core/layouts/art-page-light/index.vue'

  defineOptions({ name: 'AppLayout' })

  const contentRef = ref<HTMLElement>()
  const { arrivedState } = useScroll(contentRef)
</script>

<style lang="scss" scoped>
  @use './style';
</style>
