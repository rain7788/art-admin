const tasks: (() => void)[] = []

const next = () => {
  tasks.shift()?.()
  if (tasks.length) schedule()
}

const schedule = () => {
  if ('requestIdleCallback' in window) requestIdleCallback(next)
  else setTimeout(next, 300)
}

/** 浏览器空闲时依次执行，每次只做一件，避免几项准备工作挤在同一帧 */
export function whenIdle(task: () => void) {
  tasks.push(task)
  if (tasks.length === 1) schedule()
}
