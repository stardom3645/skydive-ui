import { topologyCurveControlPoints, topologySegmentHitsBounds, TopologyTextBounds } from './TopologyLabelConnection'

type Point = { x: number; y: number }
type Cubic = [Point, Point, Point, Point]
type Box = Pick<TopologyTextBounds, 'left' | 'right' | 'top' | 'bottom'>

export interface TopologyRouteIcon extends Box {
    nodeID: string
    radius: number
}

const incumbentMargins = { clearance: 6, rampLimit: 64, rampRatio: .68 }
const smootherMargins = { clearance: 10, rampLimit: 88, rampRatio: .92 }
const objectMargins = { clearance: 7, rampLimit: 88, rampRatio: .8 }
const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const split = ([a, b, c, d]: Cubic, t: number): [Cubic, Cubic] => {
    const ab = mix(a, b, t), bc = mix(b, c, t), cd = mix(c, d, t)
    const u = mix(ab, bc, t), v = mix(bc, cd, t), mid = mix(u, v, t)
    return [[a, ab, u, mid], [mid, v, cd, d]]
}
const bounds = (p: Point[]): Box => ({
    left: Math.min(...p.map(v => v.x)), right: Math.max(...p.map(v => v.x)),
    top: Math.min(...p.map(v => v.y)), bottom: Math.max(...p.map(v => v.y))
})
const overlaps = (a: Box, b: Box, margin = 0) => a.left < b.right + margin && a.right > b.left - margin
    && a.top < b.bottom + margin && a.bottom > b.top - margin

const distanceSquared = (p: Point, a: Point, b: Point) => {
    const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy
    const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0
    return (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2
}

function flatten(cubic: Cubic, depth = 0, points = [cubic[0]], toleranceSquared = .25): Point[] {
    const [a, b, c, d] = cubic
    if (depth === 9 || Math.max(distanceSquared(b, a, d), distanceSquared(c, a, d)) <= toleranceSquared) {
        points.push(d)
    } else {
        const [first, second] = split(cubic, .5)
        flatten(first, depth + 1, points, toleranceSquared)
        flatten(second, depth + 1, points, toleranceSquared)
    }
    return points
}

const cubics = (path: string): Cubic[] => {
    const points = topologyCurveControlPoints(path)
    const result: Cubic[] = []
    for (let i = 0; i + 3 < points.length; i += 3) result.push([points[i], points[i + 1], points[i + 2], points[i + 3]])
    return result
}

export function topologyFlattenedCurve(path: string | readonly Cubic[]): Point[] {
    const parts = typeof path === 'string' ? cubics(path) : path
    return ([] as Point[]).concat(...parts.map(part => flatten(part)))
}

const segmentHitsIcon = (a: Point, b: Point, icon: TopologyRouteIcon, padding: number) => {
    const { nodeID, radius, left, right, top, bottom } = icon
    const x0 = left + radius, x1 = right - radius, y0 = top + radius, y1 = bottom - radius
    const padded = radius + padding
    if (x0 < x1 && topologySegmentHitsBounds(a, b, { nodeID, left: x0, right: x1, top: top - padding, bottom: bottom + padding })) return true
    if (y0 < y1 && topologySegmentHitsBounds(a, b, { nodeID, left: left - padding, right: right + padding, top: y0, bottom: y1 })) return true
    return [x0, x1].some(x => [y0, y1].some(y => distanceSquared({ x, y }, a, b) < padded ** 2))
}

export const topologyRouteInkHits = (points: Point[], icon: TopologyRouteIcon, padding = 0) =>
    points.some((b, i) => i > 0 && segmentHitsIcon(points[i - 1], b, icon, padding))

/** A conservative nearest-hit tie allows the original relation list to handle
 * coincident strokes. The caller supplies the actual SVG hit candidates. */
export function topologyNearestStrokeTies<T>(point: Point, candidates: Array<{ edge: T; path: string }>, tie: number): T[] {
    if (candidates.length < 2) return candidates.map(({ edge }) => edge)
    const toleranceSquared = Math.min(.25, (tie / 2) ** 2)
    let nearest = Infinity
    const distances = candidates.map(({ edge, path }) => {
        let squared = Infinity
        for (const cubic of cubics(path)) {
            const points = flatten(cubic, 0, [cubic[0]], toleranceSquared)
            for (let i = 1; i < points.length; i++) squared = Math.min(squared, distanceSquared(point, points[i - 1], points[i]))
        }
        const distance = Math.sqrt(squared)
        nearest = Math.min(nearest, distance)
        return { edge, distance }
    })
    return distances.filter(item => item.distance - nearest <= tie).map(item => item.edge)
}

export function topologyNearestOriginalStroke<T>(point: Point, candidates: Array<{ edge: T; path: string }>, tie: number): T | undefined {
    const nearest = topologyNearestStrokeTies(point, candidates, tie)
    return nearest.length === 1 ? nearest[0] : undefined
}

/** Replace only the part between two cuts in the original cubic. The small
 * detour follows one side of a nearby run of crossed icon silhouettes. */
export function topologyAvoidNodeInk(path: string, icons: readonly TopologyRouteIcon[],
    excluded: ReadonlySet<string>, labels: readonly TopologyTextBounds[] = [], lanes: readonly Box[] = []): string {
    const incumbent = avoidNodeInk(path, icons, excluded, labels, lanes, incumbentMargins)
    if (incumbent === path) return path
    const smoother = avoidNodeInk(path, icons, excluded, labels, lanes, smootherMargins)
    if (smoother === path || smoother === incumbent) return incumbent
    const hitIcons = (candidate: string) => {
        const hit = new Set<string>()
        for (const cubic of cubics(candidate)) {
            const candidates = icons.filter(icon => !excluded.has(icon.nodeID) && overlaps(bounds(cubic), icon))
            if (!candidates.length) continue
            const samples = flatten(cubic)
            for (const icon of candidates) if (topologyRouteInkHits(samples, icon)) hit.add(icon.nodeID)
        }
        return hit
    }
    const existing = hitIcons(incumbent)
    if ([...hitIcons(smoother)].some(id => !existing.has(id))) return incumbent
    return smoother
}

/** Repair the painted stroke around complete object ink. Only the collision
 * span and its ramps are replaced, even when the span crosses cubic joins. */
export function topologyAvoidObjectInk(path: string, icons: readonly TopologyRouteIcon[], excluded: ReadonlySet<string>,
    captions: readonly TopologyTextBounds[], lanes: readonly Box[] = [], compact = false): string {
    const ink = [...icons, ...captions.map(box => ({ ...box, radius: 0 }))]
    const avoid = (route: string) => avoidNodeInk(route, ink, excluded, [], lanes, objectMargins, true)
    const repaired = avoid(path)
    if (!compact) return repaired
    const original = cubics(repaired)
    if (original.length < 3) return repaired
    const a = original[0][0], d = original[original.length - 1][3], dy = d.y - a.y
    // Reconsider wide bypasses between aligned representative ports.
    // Keep the actual terminals and leave existing shared segments alone.
    if (Math.abs(a.x - d.x) > 1 || Math.abs(dy) < 360
        || !original.some(cubic => cubic.some(p => Math.abs(p.x - a.x) > 80))) return repaired
    const direct = `M${a.x},${a.y} C${a.x},${a.y + dy / 3} ${d.x},${d.y - dy / 3} ${d.x},${d.y}`
    const candidate = avoid(direct)
    const points = ([] as Point[]).concat(...cubics(candidate).map(cubic => flatten(cubic)))
    const shape = bounds(points)
    if (ink.some(box => !excluded.has(box.nodeID) && overlaps(shape, box) && topologyRouteInkHits(points, box))) return repaired
    const length = (pts: Point[]) => pts.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : sum, 0)
    return length(points) + objectMargins.clearance < length(([] as Point[]).concat(...original.map(cubic => flatten(cubic))))
        ? candidate : repaired
}

function avoidNodeInk(path: string, icons: readonly TopologyRouteIcon[], excluded: ReadonlySet<string>,
    labels: readonly TopologyTextBounds[], lanes: readonly Box[], margins: typeof incumbentMargins, wholePath = false): string {
    const { clearance, rampLimit, rampRatio } = margins
    // Returning between two adjacent ramps adds an unnecessary bend.
    const joinedGap = 2 * (rampLimit + clearance) + 40
    const original = cubics(path)
    let changed = false
    const routeSpan = (spanCubics: Cubic[]): Cubic[] => {
        const outer = bounds(([] as Point[]).concat(...spanCubics))
        const possible = icons.filter(icon => !excluded.has(icon.nodeID) && overlaps(outer, icon))
        if (!possible.length) return spanCubics
        const points = ([] as Point[]).concat(...spanCubics.map(cubic => flatten(cubic)))
        const crossed = possible.filter(icon => topologyRouteInkHits(points, icon))
        if (!crossed.length) return spanCubics

        const a = spanCubics[0][0], d = spanCubics[spanCubics.length - 1][3]
        const vertical = Math.abs(d.y - a.y) >= Math.abs(d.x - a.x)
        const axis = vertical ? 'y' : 'x', crossAxis = vertical ? 'x' : 'y'
        const sign = Math.sign(d[axis] - a[axis])
        const along = (p: Point) => sign * p[axis]
        const make = (u: number, v: number): Point => vertical ? { x: v, y: sign * u } : { x: sign * u, y: v }
        if (!sign || points.some((p, i) => i > 0 && along(p) < along(points[i - 1]) - 1e-6)) {
            return spanCubics.length === 1 ? spanCubics : ([] as Cubic[]).concat(...spanCubics.map(cubic => routeSpan([cubic])))
        }
        const span = (box: Box) => {
            const first = sign * (vertical ? box.top : box.left), last = sign * (vertical ? box.bottom : box.right)
            return { lo: Math.min(first, last), hi: Math.max(first, last),
                left: vertical ? box.left : box.top, right: vertical ? box.right : box.bottom }
        }
        const cut = (where: number) => {
            const index = spanCubics.findIndex(cubic => along(cubic[3]) >= where)
            const cubic = spanCubics[index]
            let lo = 0, hi = 1
            for (let i = 0; i < 18; i++) {
                const mid = (lo + hi) / 2
                if (along(split(cubic, mid)[0][3]) < where) lo = mid
                else hi = mid
            }
            return index + (lo + hi) / 2
        }
        const portion = (from: number, to: number): Cubic[] => {
            const parts: Cubic[] = []
            for (let i = Math.floor(from); i < Math.ceil(to); i++) {
                const start = Math.max(0, from - i), end = Math.min(1, to - i)
                const cubic = spanCubics[i]
                if (start === 0 && end === 1) parts.push(cubic)
                else parts.push(split(split(cubic, start)[1], (end - start) / (1 - start))[0])
            }
            return parts
        }
        const crossedIDs = new Set(crossed.map(icon => icon.nodeID))
        // Once an icon or its caption is in the way, a bypass must clear
        // both without returning to the old lane between the two.
        const occupied = wholePath ? icons.filter(icon => crossedIDs.has(icon.nodeID)
            && along(d) > span(icon).lo && along(a) < span(icon).hi) : crossed
        const runs: Array<ReturnType<typeof span> & { ids: Set<string> }> = []
        for (const { icon, range } of occupied.map(icon => ({ icon, range: span(icon) })).sort((a, b) => a.range.lo - b.range.lo)) {
            const previous = runs[runs.length - 1]
            if (previous && range.lo - previous.hi < joinedGap) {
                previous.hi = Math.max(previous.hi, range.hi)
                previous.left = Math.min(previous.left, range.left)
                previous.right = Math.max(previous.right, range.right)
                previous.ids.add(icon.nodeID)
            } else runs.push({ ...range, ids: new Set([icon.nodeID]) })
        }

        const result: Cubic[] = []
        let previous = 0
        for (const run of runs) {
            const lo = run.lo - clearance, hi = run.hi + clearance
            const ramp = Math.max(24, Math.min(rampLimit, (run.right - run.left) * rampRatio))
            const start = Math.max(along(a) + clearance, lo - ramp), end = Math.min(along(d) - clearance, hi + ramp)
            if (lo - start < 12 || end - hi < 12) continue
            const first = cut(start), last = cut(end)
            if (first <= previous) continue
            const prefix = portion(previous, first), suffix = portion(last, spanCubics.length)
            const before = prefix[prefix.length - 1], after = suffix[0]
            const p = before[3], q = after[0]
            const inLane = (point: Point, lane: Box) => point.x >= lane.left && point.x <= lane.right
                && point.y >= lane.top && point.y <= lane.bottom
            const lane = lanes.find(lane => inLane(p, lane) && inLane(q, lane))
            // Keep the original approach tangents on both joins. Cap the
            // controls by longitudinal distance to avoid reversing direction.
            const tangent = (end: Point, adjacent: Point, step: number) => {
                const distance = Math.abs(end[axis] - adjacent[axis])
                return mix(end, adjacent, -Math.min(3, step / Math.max(.01, distance)))
            }
            const candidate = (side: number) => {
                const offset = Math.max(Math.abs(side - p[crossAxis]), Math.abs(side - q[crossAxis]))
                if (offset > Math.min(wholePath ? 208 : 156, (end - start) * .85)) return undefined
                const u = make(lo, side), v = make(hi, side)
                const route: Cubic[] = [
                    [p, tangent(p, before[2], (lo - start) / 3), make(lo - (lo - start) / 3, side), u],
                    [u, mix(u, v, 1 / 3), mix(u, v, 2 / 3), v],
                    [v, make(hi + (end - hi) / 3, side), tangent(q, after[1], (end - hi) / 3), q]
                ]
                const routeBounds = bounds([...route[0], ...route[1], ...route[2]])
                const samples: Point[] = []
                for (const part of route) samples.push(...flatten(part))
                if (icons.some(icon => overlaps(routeBounds, icon, 2) && topologyRouteInkHits(samples, icon, 2))) return undefined
                const captions = labels.filter(label => run.ids.has(label.nodeID) && overlaps(routeBounds, label)
                    && samples.some((point, i) => i > 0 && topologySegmentHitsBounds(samples[i - 1], point, label))).length
                const length = samples.slice(1).reduce((sum, point, i) => sum + Math.hypot(point.x - samples[i].x, point.y - samples[i].y), 0)
                const spill = lane ? Math.max(0, lane.left - routeBounds.left, routeBounds.right - lane.right) : 0
                return { route, captions, cost: length + spill }
            }
            const left = candidate(run.left - clearance), right = candidate(run.right + clearance)
            const best = left && right ? (left.captions < right.captions
                || left.captions === right.captions && left.cost <= right.cost ? left : right) : left || right
            if (!best) continue
            result.push(...prefix, ...best.route)
            previous = last
        }
        if (!previous) return spanCubics
        changed = true
        return [...result, ...portion(previous, spanCubics.length)]
    }
    if (!original.length) return path
    const routed = wholePath ? routeSpan(original) : ([] as Cubic[]).concat(...original.map(cubic => routeSpan([cubic])))
    if (!changed) return path
    const xy = ({ x, y }: Point) => `${x},${y}`
    return `M${xy(routed[0][0])}` + routed.map(([, b, c, d]) => ` C${xy(b)} ${xy(c)} ${xy(d)}`).join('')
}
