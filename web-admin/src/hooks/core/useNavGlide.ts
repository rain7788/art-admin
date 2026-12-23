/**
 * 导航选中项滑动：切换菜单时，选中底色从旧位置滑到新位置
 *
 * 只在切换的瞬间叠加一个临时元素，结束后移除，静止状态仍由选中项自身的样式决定
 *
 * @module hooks/core/useNavGlide
 */
import { useMotion } from '@/hooks/core/useMotion'

const ACTIVE = '.obs-nav-item.is-active'
const DURATION = 340

export function useNavGlide(nav: Ref<HTMLElement | undefined>, activePath: Ref<string>) {
  const { enabled } = useMotion()
  let running: Animation | undefined

  // 默认在 DOM 更新前触发，此时还能取到旧选中项的位置
  watch(activePath, async () => {
    const root = nav.value
    const from = root?.querySelector(ACTIVE)?.getBoundingClientRect()
    await nextTick()
    const item = root?.querySelector<HTMLElement>(ACTIVE)
    const to = item?.getBoundingClientRect()
    if (!root || !item || !from?.height || !to?.height || !enabled.value) return

    running?.finish()
    const base = root.getBoundingClientRect()
    const glider = document.createElement('i')
    glider.className = 'obs-nav-glider'
    // 先停掉过渡再取色，否则读到的是渐变起点的透明色
    item.style.transition = 'none'
    const { backgroundColor, borderRadius } = getComputedStyle(item)
    Object.assign(glider.style, { background: backgroundColor, borderRadius })
    root.classList.add('is-gliding')
    root.prepend(glider)

    const place = (rect: DOMRect) => ({
      transform: `translate(${rect.left - base.left}px, ${rect.top - base.top}px)`,
      width: `${rect.width}px`,
      height: `${rect.height}px`
    })
    const animation = glider.animate([place(from), place(to)], {
      duration: DURATION,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both'
    })
    running = animation
    animation.onfinish = () => {
      root.classList.remove('is-gliding')
      glider.remove()
      requestAnimationFrame(() => (item.style.transition = ''))
    }
  })
}
