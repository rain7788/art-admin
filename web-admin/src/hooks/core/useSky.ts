/**
 * 页面星空：内容区顶部只有一块常驻画布，各页面声明自己的画面，切换页面时平滑过渡
 *
 * @module hooks/core/useSky
 */
import type { SkyPulse, SkyScene } from '@/utils/ui/starfield'

/** 当前页面声明的画面；为空时使用列表页的默认星空 */
const declared = shallowRef<{ owner: symbol; scene: SkyScene } | null>(null)
const pulseHook = createEventHook<SkyPulse>()

/** 供布局中的常驻画布读取 */
export const useSkyStage = () => ({
  scene: computed(() => declared.value?.scene ?? null),
  onPulse: pulseHook.on
})

/** 页面声明自己的星空；页面被缓存或离开时自动交还 */
export function useSky(scene: () => SkyScene) {
  const owner = Symbol('sky')
  const active = ref(true)
  const claimed = computed(scene)

  watch(
    [claimed, active],
    ([value, on]) => {
      if (on) declared.value = { owner, scene: value }
    },
    { immediate: true }
  )

  const release = () => {
    active.value = false
    if (declared.value?.owner === owner) declared.value = null
  }
  onActivated(() => (active.value = true))
  onDeactivated(release)
  onBeforeUnmount(release)

  return {
    /** 一颗流星，表示一次事件 */
    pulse: (pulse: SkyPulse) => active.value && void pulseHook.trigger(pulse)
  }
}
