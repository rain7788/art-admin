/**
 * 界面缩放系数
 *
 * 根字号随视口放大（见 app.scss），样式中的 px 在构建时转为 rem 自动跟随；
 * 只有必须以数字传入的尺寸（表格列宽、画布坐标等）需要乘以该系数。
 *
 * @module hooks/core/useUiScale
 */
export const useUiScale = createSharedComposable(() => {
  const { width, height } = useWindowSize()
  const scale = ref(1)
  watch(
    [width, height],
    () => {
      scale.value = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
    },
    { immediate: true }
  )
  return readonly(scale)
})
