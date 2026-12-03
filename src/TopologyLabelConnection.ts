import { topologyFieldConnection } from './TopologyFieldLayout'

export interface TopologyTextBounds { nodeID: string; left: number; right: number; top: number; bottom: number }
export type TopologyLabelEndpoint = Parameters<typeof topologyFieldConnection>[0] & {
    id: string; bottomAnchorY?: number; groupIngress?: Point
}
type Point = { x: number; y: number }
const coordinate = ({ x, y }: Point) => `${x},${y}`
const command = (b: Point, c: Point, d: Point) => ` C${coordinate(b)} ${coordinate(c)} ${coordinate(d)}`
const interpolate = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

export function topologyOrthogonalCorner(a: Point, corner: Point, b: Point, maximumRadius: number): [Point, Point, Point, Point] {
    const before = Math.hypot(a.x - corner.x, a.y - corner.y), after = Math.hypot(b.x - corner.x, b.y - corner.y)
    const radius = Math.min(maximumRadius, before / 2, after / 2)
    const start = interpolate(corner, a, radius / before), end = interpolate(corner, b, radius / after)
    return [start, interpolate(start, corner, .552285), interpolate(end, corner, .552285), end]
}

/** Keep straight runs in the same cubic representation used by hit testing,
 * label-safe terminal fitting and relationship inspection. */
export function topologyRoundedOrthogonalPath(points: Point[], maximumRadius: number): string {
    const stops = points.filter((point, i) => !i || point.x !== points[i - 1].x || point.y !== points[i - 1].y)
    let current = stops[0], path = `M${coordinate(current)}`
    const line = (end: Point) => {
        if (current.x === end.x && current.y === end.y) return
        path += command(interpolate(current, end, 1 / 3), interpolate(current, end, 2 / 3), end)
        current = end
    }
    for (let i = 1; i < stops.length - 1; i++) {
        const [a, corner, b] = [stops[i - 1], stops[i], stops[i + 1]]
        if (a.x === corner.x && corner.x === b.x || a.y === corner.y && corner.y === b.y) continue
        const [start, first, second, end] = topologyOrthogonalCorner(a, corner, b, maximumRadius)
        line(start)
        path += command(first, second, end)
        current = end
    }
    line(stops[stops.length - 1])
    return path
}

export const topologyCurveSamplesAt = (path: string, steps: number): Point[] => {
    const values = path.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)?.map(Number) || []
    if (values.length < 8) return []
    let a = { x: values[0], y: values[1] }
    const points = [a]
    for (let offset = 2; offset + 5 < values.length; offset += 6) {
        const b = { x: values[offset], y: values[offset + 1] }, c = { x: values[offset + 2], y: values[offset + 3] },
            d = { x: values[offset + 4], y: values[offset + 5] }
        for (let i = 1; i <= steps; i++) {
            const t = i / steps, s = 1 - t
            points.push({ x: s ** 3 * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t ** 3 * d.x,
                y: s ** 3 * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t ** 3 * d.y })
        }
        a = d
    }
    return points
}
export const topologyCurveSamples = (path: string) => topologyCurveSamplesAt(path, 24)
const samples = topologyCurveSamples
const hits = (a: Point, b: Point, box: TopologyTextBounds) => {
    // Most sampled segments are entirely on one side of the caption.
    if (Math.max(a.x, b.x) <= box.left || Math.min(a.x, b.x) >= box.right
        || Math.max(a.y, b.y) <= box.top || Math.min(a.y, b.y) >= box.bottom) return false
    let lo = 0, hi = 1
    const dx = b.x - a.x, dy = b.y - a.y
    for (const [p, q] of [[-dx, a.x - box.left], [dx, box.right - a.x], [-dy, a.y - box.top], [dy, box.bottom - a.y]]) {
        if (!p) { if (q <= 0) return false; continue }
        const r = q / p
        if (p < 0) lo = Math.max(lo, r)
        else hi = Math.min(hi, r)
        if (lo >= hi) return false
    }
    return true
}
export const topologySegmentHitsBounds = hits
export const topologySampledTextHits = (points: Point[], boxes: TopologyTextBounds[]) => {
    if (!points.length || !boxes.length) return []
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    for (const point of points) {
        left = Math.min(left, point.x)
        right = Math.max(right, point.x)
        top = Math.min(top, point.y)
        bottom = Math.max(bottom, point.y)
    }
    return boxes.filter(box => {
        if (box.left > right || box.right < left || box.top > bottom || box.bottom < top) return false
        for (let i = 1; i < points.length; i++) {
            if (hits(points[i - 1], points[i], box)) return true
        }
        return false
    })
}
export const topologyCurveTextHits = (path: string, boxes: TopologyTextBounds[]) =>
    boxes.length ? topologySampledTextHits(samples(path), boxes) : []

/** Adapt only a curve that actually intersects text. Keep the incumbent cubic
 * everywhere else. Side ports remain on the same real circle/enclosure, and
 * two tangent-continuous cubics avoid the occupied label band without H/V or
 * Manhattan segments. No relationship, direction or node position is changed. */
export function topologyLabelConnection(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, labels: TopologyTextBounds[]): string {
    const original = topologyFieldConnection(source, target), crossed = topologyCurveTextHits(original, labels)
    if (!crossed.length) return original
    const ink = (node: TopologyLabelEndpoint) => ({ x: node.x, y: node.y + (node.icon ? node.iconOffsetY ?? -28 : 0),
        radius: node.icon ? node.iconRadius ?? 26 : node.width / 2,
        halfHeight: node.icon ? node.iconRadius ?? 26 : node.height / 2 })
    const a = ink(source), b = ink(target)
    const relevant = labels.filter(box => box.nodeID === source.id || box.nodeID === target.id || crossed.includes(box))
    const originalPoints = samples(original)
    let best = original, bestHits = crossed.length,
        bestLength = originalPoints.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - originalPoints[i].x, p.y - originalPoints[i].y), 0)
    const consider = (path: string) => {
        const count = topologyCurveTextHits(path, labels).length, points = samples(path)
        const length = points.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0)
        if (count < bestHits || count === bestHits && length < bestLength) { best = path; bestHits = count; bestLength = length }
    }
    const margin = 24
    for (const boxes of [relevant, labels.filter(box => box.bottom >= Math.min(a.y, b.y) - 64 && box.top <= Math.max(a.y, b.y) + 64)]) {
        const left = Math.min(a.x - a.radius, b.x - b.radius, ...boxes.map(box => box.left)),
            right = Math.max(a.x + a.radius, b.x + b.radius, ...boxes.map(box => box.right))
        for (const sign of [b.x < a.x ? -1 : 1, b.x < a.x ? 1 : -1]) for (const multiplier of [1, 2, 4]) {
            const x = (sign > 0 ? right : left) + sign * margin * multiplier, mid = (a.y + b.y) / 2
            consider(`M${a.x + sign * a.radius},${a.y} C${x},${a.y} ${x},${a.y} ${x},${mid} C${x},${b.y} ${x},${b.y} ${b.x + sign * b.radius},${b.y}`)
        }
        // Same-layer peers may meet another row's name. Use the existing top
        // surfaces and a smooth upper arch instead of a horizontal backtrack.
        if (Math.abs(a.y - b.y) < 32) {
            const y = Math.min(a.y - a.halfHeight, b.y - b.halfHeight, ...boxes.map(box => box.top)) - margin,
                mid = (a.x + b.x) / 2, dx = (b.x - a.x) * .2
            consider(`M${a.x},${a.y - a.halfHeight} C${a.x},${y} ${mid - dx},${y} ${mid},${y} C${mid + dx},${y} ${b.x},${y} ${b.x},${b.y - b.halfHeight}`)
        }
        if (!bestHits) break
    }
    return best
}

export interface TopologyLabelTerminal {
    id: string
    x: number
    y: number
    radius: number
    label: TopologyTextBounds
    labelVisible?: boolean
    surroundingInk?: TopologyTextBounds[]
}

/** Both node shapes reserve exactly the visible caption and count. */
export const topologyLabelBottomAnchor = (node: TopologyLabelTerminal, gap: number) =>
    node.labelVisible === false ? node.y + node.radius : Math.max(node.y + node.radius, node.label.bottom) + gap

export const topologyCurveControlPoints = (path: string) => {
    if (!/^M[^A-Z]+(?:C[^A-Z]+)+$/i.test(path.replace(/e[+-]?\d+/gi, ''))) return []
    const values = path.match(/-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number) || []
    if (values.length < 8 || (values.length - 2) % 6) return []
    return Array.from({ length: values.length / 2 }, (_, i) => ({ x: values[i * 2], y: values[i * 2 + 1] }))
}

/** Refit downward terminals to their measured captions. Keep the incumbent
 * cubic segments and leave genuinely lateral and upward terminals on the icon. */
export function topologyLabelSafeCurve(path: string, source: TopologyLabelTerminal | undefined,
    target: TopologyLabelTerminal | undefined, gap: number): string {
    if (!source && !target) return path
    const points = topologyCurveControlPoints(path)
    if (!points.length) return path
    const last = points.length - 1
    let moved = false
    for (const [node, end, control, next] of [[source, 0, 1, 3], [target, last, last - 1, last - 3]] as const) {
        if (!node || node.labelVisible === false) continue
        const port = points[end]
        const bottom = topologyLabelBottomAnchor(node, gap)
        const bottomPort = port.y >= node.y + node.radius / 2 && Math.abs(port.x - node.x) < node.radius / 2
        // The incumbent router can use a side port for a steep descent.
        // Resolve that terminal below its own caption if it crosses the text.
        const sidePort = Math.abs(port.y - node.y) < 1 && Math.abs(port.x - node.x) >= node.radius / 2
        const descendsThroughCaption = sidePort && points[next].y > bottom
            && topologyCurveTextHits(path, [node.label]).length > 0
        if (!bottomPort && !descendsThroughCaption) continue
        if (port.y === bottom && port.x === node.x) continue

        const segmentHeight = points[next].y - port.y
        const adjacent = points[control]
        const handleHeight = descendsThroughCaption ? Math.hypot(adjacent.x - port.x, adjacent.y - port.y) : adjacent.y - port.y
        const reach = segmentHeight > 0 && handleHeight >= 0 && handleHeight <= segmentHeight
            ? Math.max(0, points[next].y - bottom) * (handleHeight / segmentHeight)
            : handleHeight
        points[end] = { x: node.x, y: bottom }
        points[control] = { x: descendsThroughCaption ? node.x : adjacent.x + node.x - port.x, y: bottom + reach }
        moved = true
    }
    if (!moved) return path
    let result = `M${coordinate(points[0])}`
    for (let i = 1; i < points.length; i += 3) result += command(points[i], points[i + 1], points[i + 2])
    return result
}
