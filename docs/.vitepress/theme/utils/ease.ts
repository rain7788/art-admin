export const smooth = (from: number, to: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return k * k * (3 - 2 * k)
}

export const bump = (x: number, center: number, width: number): number =>
  Math.exp(-(((x - center) / width) ** 2))
