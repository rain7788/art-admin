<!-- 筛选栏：一行放得下时全部展示，放不下时自动收起，可展开 -->
<!-- 条件生效后给控件加 is-on 类：控件变色，收起时计入“更多”旁的数字 -->
<template>
  <div
    class="obs-filter-bar"
    :class="{
      'is-overflowed': overflowed,
      'is-expanded': expanded && overflowed,
      'is-pending': pending
    }"
  >
    <div ref="listRef" class="obs-filter-list" :class="{ 'is-collapsed': !expanded }">
      <slot />
    </div>

    <div class="obs-filter-actions">
      <!-- 有改动还没查询时变为实色提醒 -->
      <ElButton
        v-if="searchable"
        type="primary"
        class="obs-filter-search"
        :plain="!pending"
        title="查询"
        @click="emit('search')"
      >
        <ArtSvgIcon icon="ri:search-line" />
        <span class="obs-filter-action-text">查询</span>
      </ElButton>

      <!-- 始终占位，避免出现时把条件挤到下一行 -->
      <button
        type="button"
        class="obs-filter-action obs-filter-clear"
        :class="{ 'is-idle': !active }"
        title="清除筛选"
        @click="emit('clear')"
      >
        <ArtSvgIcon icon="ri:close-line" />
        <span class="obs-filter-action-text">清除筛选</span>
      </button>

      <button
        v-if="overflowed"
        type="button"
        class="obs-filter-action"
        :class="{ 'is-on': !expanded && hiddenActiveCount }"
        :title="expanded ? '收起筛选' : '更多筛选'"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <ArtSvgIcon :icon="expanded ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'" />
        <span class="obs-filter-action-text">{{ expanded ? '收起' : '更多' }}</span>
        <!-- 收起时提示还有几个看不见的条件在生效 -->
        <em v-if="!expanded && hiddenActiveCount">{{ hiddenActiveCount }}</em>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'ArtFilterBar' })

  defineProps<{
    /** 是否有条件在生效，决定是否显示“清除筛选” */
    active: boolean
    /** 显示“查询”按钮，用于有多个输入框的页面 */
    searchable?: boolean
    /** 有输入尚未查询 */
    pending?: boolean
  }>()

  const emit = defineEmits<{ search: []; clear: [] }>()

  const listRef = ref<HTMLElement>()
  const expanded = ref(false)
  const overflowed = ref(false)
  const hiddenActiveCount = ref(0)

  /** 标记排到第一行之后的条件：收起时不可见，也不参与键盘切换 */
  const measure = () => {
    const items = Array.from(listRef.value?.children ?? []) as HTMLElement[]
    if (!items.length) return
    // 控件高度略有差异，超过半个控件高才算换行
    const firstRowEnd = items[0].offsetTop + items[0].offsetHeight / 2
    const extra = items.filter((el) => el.offsetTop > firstRowEnd)
    items.forEach((el) => el.toggleAttribute('data-extra', extra.includes(el)))
    overflowed.value = extra.length > 0
    hiddenActiveCount.value = extra.filter((el) => el.classList.contains('is-on')).length
  }

  useResizeObserver(listRef, measure)
  onUpdated(() => nextTick(measure))
</script>
