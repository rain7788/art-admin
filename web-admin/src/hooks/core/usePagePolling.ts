/**
 * 页面轮询：只在页面处于前台时定时执行，切到其他页面或标签页后自动暂停
 *
 * 上一次执行完成后才开始计时，接口变慢时不会堆积请求
 *
 * @module hooks/core/usePagePolling
 */
export function usePagePolling(task: () => Promise<unknown>, interval: MaybeRefOrGetter<number>) {
  const visibility = useDocumentVisibility()
  const active = ref(true)
  const running = computed(() => active.value && visibility.value === 'visible')
  let timer = 0
  let round = 0

  const loop = async (current: number) => {
    await task()
    if (current === round) timer = window.setTimeout(() => loop(current), toValue(interval))
  }

  const stop = () => {
    round++
    clearTimeout(timer)
  }

  onMounted(() =>
    watch(
      running,
      (value) => {
        stop()
        if (value) void loop(round)
      },
      { immediate: true }
    )
  )
  onActivated(() => (active.value = true))
  onDeactivated(() => (active.value = false))
  onBeforeUnmount(stop)
}
