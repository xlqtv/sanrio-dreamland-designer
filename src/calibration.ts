export type Point = { x: number; y: number }
export type Corners = readonly [Point, Point, Point, Point]
export type ScreenshotAlignment = { corners: Corners; opacity: number }
export type CampsiteScreenshot = ScreenshotAlignment & { image: string }

export function defaultAlignment(): ScreenshotAlignment {
  return {
    corners: [{ x: .19, y: .26 }, { x: .81, y: .26 }, { x: .88, y: .82 }, { x: .12, y: .82 }],
    opacity: .72,
  }
}

export function validCorners(corners: readonly Point[]): corners is Corners {
  if (corners.length !== 4 || corners.some(({ x, y }) =>
    !Number.isFinite(x) || !Number.isFinite(y) || x < -1 || x > 2 || y < -1 || y > 2)) return false

  return corners.every((a, i) => {
    const b = corners[(i + 1) % 4]
    const c = corners[(i + 2) % 4]
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > .0001
  })
}

export function cornerBounds(corners: Corners) {
  const left = Math.min(...corners.map(point => point.x))
  const top = Math.min(...corners.map(point => point.y))
  const width = Math.max(...corners.map(point => point.x)) - left
  const height = Math.max(...corners.map(point => point.y)) - top
  return { left, top, width, height, centerX: left + width / 2, centerY: top + height / 2 }
}

export function moveCorners(corners: Corners, dx: number, dy: number): Corners {
  const moved = corners.map(point => ({ x: point.x + dx, y: point.y + dy }))
  return validCorners(moved) ? moved : corners
}

export function resizeCorners(corners: Corners, axis: 'x' | 'y', size: number): Corners {
  const bounds = cornerBounds(corners)
  const center = axis === 'x' ? bounds.centerX : bounds.centerY
  const ratio = size / (axis === 'x' ? bounds.width : bounds.height)
  const scaled = corners.map(point => ({ ...point, [axis]: center + (point[axis] - center) * ratio }))
  return validCorners(scaled) ? scaled : corners
}

// A homography maps the square game grid to the four corners of the photographed ground plane.
export function perspective(corners: Corners) {
  const [topLeft, topRight, bottomRight, bottomLeft] = corners
  const dx1 = topRight.x - bottomRight.x
  const dx2 = bottomLeft.x - bottomRight.x
  const dx3 = topLeft.x - topRight.x + bottomRight.x - bottomLeft.x
  const dy1 = topRight.y - bottomRight.y
  const dy2 = bottomLeft.y - bottomRight.y
  const dy3 = topLeft.y - topRight.y + bottomRight.y - bottomLeft.y
  const base = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / base
  const h = (dx1 * dy3 - dx3 * dy1) / base
  const a = topRight.x * (1 + g) - topLeft.x
  const b = bottomLeft.x * (1 + h) - topLeft.x
  const c = topLeft.x
  const d = topRight.y * (1 + g) - topLeft.y
  const e = bottomLeft.y * (1 + h) - topLeft.y
  const f = topLeft.y
  return {
    project(x: number, y: number): Point {
      const w = g * x + h * y + 1
      return { x: (a * x + b * y + c) / w, y: (d * x + e * y + f) / w }
    },
    inverse(x: number, y: number): Point {
      const aa = a - x * g
      const bb = b - x * h
      const dd = d - y * g
      const ee = e - y * h
      const det = aa * ee - bb * dd
      return { x: ((x - c) * ee - bb * (y - f)) / det, y: (aa * (y - f) - (x - c) * dd) / det }
    },
  }
}
