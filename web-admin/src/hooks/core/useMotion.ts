/**
 * 动效调度：全站动效是否播放、画质高低、什么时候休息
 *
 * - 画面始终跟随显示器刷新率；负担过重时改为隔一次刷新画一帧，并降低像素密度，不会自动变成静止
 * - 没有图形加速、系统要求减弱动态效果或手动关闭时，只显示静态画面
 * - 页面不可见时停下；长时间无人操作时慢慢滑停，一有操作立即恢复
 *
 * @module hooks/core/useMotion
 */
import { useSettingStore } from '@/store/modules/setting'
import { isSoftwareRendering } from '@/utils/ui/starfield'

export type MotionLevel = 'auto' | 'full' | 'eco' | 'off'

/** 无操作多久后停下 */
const REST_AFTER = 90_000

export const useMotion = createSharedComposable(() => {
  const { motionLevel } = storeToRefs(useSettingStore())
  const reduced = usePreferredReducedMotion()
  const visibility = useDocumentVisibility()
  const battery = useBattery()
  const { idle } = useIdle(REST_AFTER)

  const software = isSoftwareRendering()
  /** 本次打开期间实测负担过重；不持久化，下次打开重新判断 */
  const strained = ref(false)

  const lowBattery = computed(
    () => battery.isSupported.value && !battery.charging.value && battery.level.value <= 0.2
  )

  /** 是否播放动效；false 时只显示静态画面 */
  const enabled = computed(
    () =>
      reduced.value !== 'reduce' &&
      motionLevel.value !== 'off' &&
      (motionLevel.value === 'full' || !software)
  )
  /** 是否使用省电画质 */
  const eco = computed(
    () =>
      motionLevel.value === 'eco' ||
      (motionLevel.value === 'auto' && (strained.value || lowBattery.value))
  )
  const hidden = computed(() => visibility.value !== 'visible')
  /** 长时间无人操作：画面慢慢滑停，有新事件时可短暂唤醒 */
  const resting = computed(() => idle.value)

  const reportSlow = () => (strained.value = true)

  // 供样式和主题切换动画判断当前状态
  watchEffect(
    () =>
      (document.documentElement.dataset.motion = !enabled.value
        ? 'still'
        : eco.value
          ? 'eco'
          : 'full')
  )

  return { enabled, eco, hidden, resting, reportSlow }
})
