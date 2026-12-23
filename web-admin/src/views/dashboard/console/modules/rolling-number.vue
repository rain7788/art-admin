<!-- 数字滚动：变化较大时滚动到新值，逐条累加时直接更新；独立成组件，滚动时只重绘这一处文字 -->
<template>{{ Math.round(shown).toLocaleString() }}</template>

<script setup lang="ts">
  import { executeTransition, TransitionPresets } from '@vueuse/core'
  import { useMotion } from '@/hooks/core/useMotion'

  defineOptions({ name: 'RollingNumber' })

  /** 变化小于该值时不滚动 */
  const ROLL_THRESHOLD = 5

  const props = defineProps<{ value: number }>()
  const { enabled } = useMotion()
  const shown = ref(props.value)
  let round = 0

  watch(
    () => props.value,
    (value) => {
      const current = ++round
      if (!enabled.value || Math.abs(value - shown.value) < ROLL_THRESHOLD) {
        shown.value = value
        return
      }
      void executeTransition(shown, shown.value, value, {
        duration: 1100,
        transition: TransitionPresets.easeOutExpo,
        abort: () => current !== round
      })
    }
  )
</script>
