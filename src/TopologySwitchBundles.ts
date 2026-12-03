import { topologyCurveBounds, topologyCurveHitsBox, topologyCurvesCross } from './TopologyFieldOrder'

type Point = { x: number; y: number }
type Bounds = { left: number; right: number; top: number; bottom: number }
type Terminal = Point & { id: string; radius: number }
type RelationPath = { id: string; path: string; sourceID: string; targetID: string }
export type OpenNICCurve = RelationPath & { source: Terminal; target: Terminal }
export type OpenNICInk = { id: string; icon?: Bounds; label?: Bounds }

const number = '(-?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?)'
const pair = `${number},${number}`
const cubicPath = new RegExp(`^M${pair} C${pair} ${pair} ${pair}$`, 'i')
const point = (x: number, y: number): Point => ({ x, y })
const equal = (a: Point, b: Point) => a.x === b.x && a.y === b.y

function readCubic(path: string) {
    const match = path.match(cubicPath)
    if (!match) return undefined
    const [sx, sy, ax, ay, bx, by, tx, ty] = match.slice(1).map(Number)
    return [point(sx, sy), point(ax, ay), point(bx, by), point(tx, ty)]
}

function cubic(points: Point[], reverse: boolean) {
    const [start, a, b, end] = reverse ? points.slice().reverse() : points
    return `M${start.x},${start.y} C${a.x},${a.y} ${b.x},${b.y} ${end.x},${end.y}`
}

/** Use the incumbent curve's exact terminal coordinates. Keep its endpoint
 * tangent and enter the receiver along the side the NIC terminal faces. */
export function topologySwitchBundleGeometry(routes: { id: string; path: string }[], frame: Bounds, reverse: boolean) {
    if (routes.length < 3) return undefined
    const endpoints = routes.map(route => {
        const points = readCubic(route.path)
        if (!points) return undefined
        const [nic, nicControl, portControl, port] = reverse ? points.reverse() : points
        return { id: route.id, nic, nicControl, portControl, port }
    })
    if (!endpoints.every((end): end is NonNullable<typeof end> => !!end)) return undefined
    const first = endpoints[0], start = first.nic
    const axis = first.nicControl.x === start.x ? 'y' : 'x'
    const crossAxis = axis === 'x' ? 'y' : 'x'
    const direction = Math.sign(first.nicControl[axis] - start[axis])
    const edge = axis === 'x' ? direction > 0 ? frame.left : frame.right : direction > 0 ? frame.top : frame.bottom
    const gap = (edge - start[axis]) * direction
    if (gap < 48 || endpoints.some(end => !equal(end.nic, start) || end.nicControl[crossAxis] !== start[crossAxis]
        || Math.sign(end.nicControl[axis] - start[axis]) !== direction
        || end.portControl[crossAxis] !== end.port[crossAxis]
        || Math.sign(end.port[axis] - end.portControl[axis]) !== direction
        || end.port.x < frame.left || end.port.x > frame.right || end.port.y < frame.top || end.port.y > frame.bottom)) return undefined

    const cross = endpoints.map(end => end.port[crossAxis]).sort((a, b) => a - b)
    const middle = (cross[Math.floor((cross.length - 1) / 2)] + cross[Math.floor(cross.length / 2)]) / 2
    const fork = { ...start, [axis]: edge - direction * Math.min(96, gap * .35), [crossAxis]: middle }
    // All segments progress along the same axis. Parallel handles give the
    // branch and shared segment the same tangent at the junction.
    const curve = (a: Point, b: Point) => {
        const step = (b[axis] - a[axis]) / 2
        return cubic([a, { ...a, [axis]: a[axis] + step }, { ...b, [axis]: b[axis] - step }, b], reverse)
    }
    return { trunk: curve(start, fork), branches: new Map(endpoints.map(end => [end.id, curve(fork, end.port)])) }
}

function sampledPath(path: string) {
    const controls = readCubic(path)
    if (!controls) return undefined
    const points = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24, s = 1 - t
        const weights = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3]
        return controls.reduce((sum, control, k) => point(sum.x + control.x * weights[k], sum.y + control.y * weights[k]), point(0, 0))
    })
    const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0)
    return { points, length, bounds: topologyCurveBounds(points) }
}

/** Four facing-side cubics are enough for this connection span. Both axes
 * progress toward the peer, so neither the line nor its handles can loop. */
function facingCurves({ source, target }: OpenNICCurve) {
    const choices: string[] = []
    const axis = ['x', 'y'] as const
    for (const from of axis) for (const to of axis) {
        const start = { x: source.x, y: source.y }, end = { x: target.x, y: target.y }
        start[from] += Math.sign(target[from] - source[from]) * source.radius
        end[to] -= Math.sign(target[to] - source[to]) * target.radius
        if ([from, to].some(key => (end[key] - start[key]) * Math.sign(target[key] - source[key]) <= 8)) continue
        const handle = (a: Point, b: Point, key: typeof from, radius: number) =>
            ({ ...a, [key]: a[key] + Math.sign(b[key] - a[key]) * Math.min(Math.abs(b[key] - a[key]) * .42, radius * 3) })
        choices.push(cubic([start, handle(start, end, from, source.radius), handle(end, start, to, target.radius), end], false))
    }
    return choices
}

/** Score a small fixed set of individual curves using the same geometric
 * tests as field ordering. Ink and other actual edges are a veto, not a
 * routing grid. The original is the fallback on ties and across tradeoffs. */
export function topologyOpenNICCurves(edges: OpenNICCurve[], references: RelationPath[], ink: OpenNICInk[]) {
    type Sample = NonNullable<ReturnType<typeof sampledPath>>
    const paths = new Map<string, string>()
    if (edges.length > 48) return paths
    const samples = new Map<string, { edge: RelationPath; sample: Sample }>()
    for (const edge of references) {
        const sample = sampledPath(edge.path)
        if (sample) samples.set(edge.id, { edge, sample })
    }
    const clears = (edge: RelationPath, other: RelationPath) =>
        edge.sourceID !== other.sourceID && edge.sourceID !== other.targetID
        && edge.targetID !== other.sourceID && edge.targetID !== other.targetID
    for (const edge of edges.slice().sort((a, b) => a.id.localeCompare(b.id))) {
        const baseline = samples.get(edge.id)?.sample
        if (!baseline) continue
        const score = (shape: Sample) => {
            const { points, bounds, length } = shape
            let crossings = 0, icons = 0, labels = 0
            for (const { edge: other, sample } of samples.values()) {
                if (clears(edge, other) && topologyCurvesCross(points, sample.points, bounds, sample.bounds)) crossings++
            }
            for (const node of ink) {
                if (node.id !== edge.sourceID && node.id !== edge.targetID
                    && node.icon && topologyCurveHitsBox(points, node.icon, bounds)) icons++
                if (node.label && topologyCurveHitsBox(points, node.label, bounds)) labels++
            }
            return { crossings, icons, labels, length }
        }
        let best = score(baseline)
        for (const path of facingCurves(edge)) {
            const sample = sampledPath(path)!
            const next = score(sample)
            if (next.crossings > best.crossings || next.icons > best.icons || next.labels > best.labels || next.length > baseline.length * 1.02) continue
            if (next.crossings === best.crossings && next.icons === best.icons && next.labels === best.labels && next.length >= best.length - 6) continue
            best = next
            paths.set(edge.id, path)
            samples.set(edge.id, { edge, sample })
        }
    }
    return paths
}

export const topologySwitchBundleComparisonEnabled = (development: boolean, search: string) =>
    development && new URLSearchParams(search).get('topologyEdgeBundling') === '1'

export const topologyCollapsedFanoutEnabled = (development: boolean, search: string) =>
    development && new URLSearchParams(search).get('topologyCollapsedFanout') === '1'

/** Keep the existing receiving port and its tangent. Reverse the cubic when
 * the grouped endpoint is the actual target of the collected relationship. */
export function topologyCollapsedFanoutGeometry(anchor: Point, routes: { id: string; path: string }[], reverse: boolean, clearance: number) {
    const terminals = new Map<string, { port: Point; tangent: Point }>()
    for (const route of routes) {
        const points = readCubic(route.path)
        if (!points) continue
        const port = points[reverse ? 0 : 3], control = points[reverse ? 1 : 2]
        if (port.y <= anchor.y || control.y > port.y) continue
        terminals.set(route.id, { port, tangent: point(control.x - port.x, control.y - port.y) })
    }
    const gap = Math.min(clearance, ...Array.from(terminals.values(), end => end.port.y - anchor.y))
    // Use at most half the open span so the fork is reachable below the
    // group's caption while the branches still have room before the peers.
    const stem = gap / 2
    const distinctPorts = new Set(Array.from(terminals.values(), end => `${end.port.x},${end.port.y}`))
    const fork = distinctPorts.size >= 2 && stem >= 16 ? point(anchor.x, anchor.y + stem) : anchor
    const trunk = fork === anchor ? undefined : cubic([anchor, point(anchor.x, anchor.y + stem / 3),
        point(anchor.x, fork.y - stem / 3), fork], reverse)
    const branches = new Map<string, string>()
    for (const [id, { port, tangent }] of terminals) {
        const reach = Math.min((port.y - fork.y) * .42, 120)
        const departure = trunk ? Math.min((gap - stem) * .42, reach) : reach
        const norm = Math.hypot(tangent.x, tangent.y) || 1
        // A facing port keeps its incumbent tangent. Keep the handles short
        // enough to leave room for a branch to reach the port without a loop.
        const entry = point(port.x + tangent.x / norm * reach, Math.max(fork.y, port.y + tangent.y / norm * reach))
        branches.set(id, cubic([fork, point(fork.x, fork.y + departure), entry, port], reverse))
    }
    return { trunk, branches }
}
