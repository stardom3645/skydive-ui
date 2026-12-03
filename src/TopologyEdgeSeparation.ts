import { topologyCurveControlPoints, topologyRoundedOrthogonalPath, topologySegmentHitsBounds, TopologyTextBounds } from './TopologyLabelConnection'
import { topologyFlattenedCurve, topologyRouteInkHits, TopologyRouteIcon } from './TopologyNodeAvoidance'
import { topologyTokens } from './design-system/TopologyTokens'

type Point = { x: number; y: number }
type Cubic = [Point, Point, Point, Point]
type Box = Omit<TopologyTextBounds, 'nodeID'>
type Sample = Point & { at: number }
type Piece = { a: Sample; b: Sample; length: number; x: number; y: number }

export interface TopologySeparationEdge {
    id: string
    path: string
    eligible: boolean
    endpoints: ReadonlySet<string>
    badge?: boolean
    curved?: boolean
    simplify?: boolean
    ingress?: 'source' | 'target'
}

const reviewedScales = [.17, .24, .36, .55, .75]
const referenceScale = .36
const maximumDistance = 3 / reviewedScales[0]
const terminalInset = 20 / referenceScale
const badgeRadius = 12 / referenceScale
const minimumLength = 40 / referenceScale
const cosine = Math.cos(15 * Math.PI / 180)
const stripWidth = 64
const lengthBetween = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const overlap = (a: Box, b: Box, pad: number) => a.left <= b.right + pad && a.right >= b.left - pad
    && a.top <= b.bottom + pad && a.bottom >= b.top - pad

function pointAt([a, b, c, d]: Cubic, t: number): Point {
    const u = 1 - t, aWeight = u ** 3, bWeight = 3 * u * u * t, cWeight = 3 * u * t * t, dWeight = t ** 3
    return { x: a.x * aWeight + b.x * bWeight + c.x * cWeight + d.x * dWeight,
        y: a.y * aWeight + b.y * bWeight + c.y * cWeight + d.y * dWeight }
}

function tangentAt([a, b, c, d]: Cubic, t: number): Point {
    const u = 1 - t
    return { x: 3 * (u * u * (b.x - a.x) + 2 * u * t * (c.x - b.x) + t * t * (d.x - c.x)),
        y: 3 * (u * u * (b.y - a.y) + 2 * u * t * (c.y - b.y) + t * t * (d.y - c.y)) }
}

/** Small strips index the sampled path, and only when its bounds have a peer. */
class Route {
    readonly parts: Cubic[] = []
    readonly bounds: Box
    private pieces?: { all: Piece[]; strips: Map<number, Piece[]>; length: number }

    constructor(readonly edge: TopologySeparationEdge, points: Point[]) {
        for (let i = 0; i + 3 < points.length; i += 3) this.parts.push([points[i], points[i + 1], points[i + 2], points[i + 3]])
        this.bounds = { left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
            top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) }
    }

    get geometry() {
        if (this.pieces) return this.pieces
        const all: Piece[] = [], strips = new Map<number, Piece[]>()
        let length = 0
        this.parts.forEach((part, index) => {
            const estimate = lengthBetween(part[0], part[1]) + lengthBetween(part[1], part[2]) + lengthBetween(part[2], part[3])
            const steps = Math.min(200, Math.max(4, Math.ceil(estimate / 12)))
            let a = { ...part[0], at: index }
            for (let i = 1; i <= steps; i++) {
                const b = { ...pointAt(part, i / steps), at: index + i / steps }
                const size = lengthBetween(a, b)
                if (size) {
                    const piece = { a, b, length: size, x: (b.x - a.x) / size, y: (b.y - a.y) / size }
                    all.push(piece)
                    for (let row = Math.floor((Math.min(a.y, b.y) - maximumDistance) / stripWidth);
                        row <= Math.floor((Math.max(a.y, b.y) + maximumDistance) / stripWidth); row++) {
                        const list = strips.get(row)
                        if (list) list.push(piece)
                        else strips.set(row, [piece])
                    }
                    length += size
                }
                a = b
            }
        })
        return this.pieces = { all, strips, length }
    }

    distanceSquared(x: number, y: number, direction?: Piece, radius = maximumDistance) {
        let best = radius ** 2
        const pieces = radius <= maximumDistance ? this.geometry.strips.get(Math.floor(y / stripWidth)) || [] : this.geometry.all
        for (const other of pieces) {
            if (direction && Math.abs(direction.x * other.x + direction.y * other.y) < cosine) continue
            if (x < Math.min(other.a.x, other.b.x) - radius || x > Math.max(other.a.x, other.b.x) + radius
                || y < Math.min(other.a.y, other.b.y) - radius || y > Math.max(other.a.y, other.b.y) + radius) continue
            const t = Math.max(0, Math.min(other.length, (x - other.a.x) * other.x + (y - other.a.y) * other.y))
            best = Math.min(best, (x - other.a.x - t * other.x) ** 2 + (y - other.a.y - t * other.y) ** 2)
        }
        return best
    }
}

function sharedRun(route: Route, peer: Route) {
    const longest = reviewedScales.map(() => 0), running = longest.slice()
    let start = 0, end = 0, currentStart = 0, currentLength = 0, best = 0, distance = 0
    const { all, length } = route.geometry
    for (const piece of all) {
        const middle = distance + piece.length / 2
        distance += piece.length
        if (middle < terminalInset || middle > length - terminalInset) continue
        const x = (piece.a.x + piece.b.x) / 2, y = (piece.a.y + piece.b.y) / 2
        const close = peer.distanceSquared(x, y, piece)
        for (let i = 0; i < reviewedScales.length; i++) {
            const scale = reviewedScales[i]
            // SVG uses a non-scaling stroke. Allow roughly two stroke widths
            // at the reference scale, with less world-space tolerance in detail.
            running[i] = close < (3 / scale) ** 2 ? running[i] + piece.length : 0
            longest[i] = Math.max(longest[i], running[i])
        }
        if (close >= (3 / referenceScale) ** 2) { currentLength = 0; continue }
        if (!currentLength) currentStart = piece.a.at
        currentLength += piece.length
        if (currentLength <= best) continue
        best = currentLength
        start = currentStart
        end = piece.b.at
    }
    return { longest, best, start, end }
}

function overlapProfile(a: Route, b: Route) {
    const from = sharedRun(a, b), to = sharedRun(b, a)
    return { ...from, longest: from.longest.map((length, i) => Math.min(length, to.longest[i])), best: Math.min(from.best, to.best) }
}

/** Search the same middle window as the control placement at the reference zoom. */
function badgeRoom(route: Route, peer: Route) {
    const { all, length } = route.geometry
    let along = 0, best = 0
    const window = Math.min(64 / referenceScale, length * .42)
    for (const { a, b, length: piece } of all) {
        along += piece
        if (Math.abs(along - piece / 2 - length / 2) > window) continue
        best = Math.max(best, peer.distanceSquared((a.x + b.x) / 2, (a.y + b.y) / 2, undefined, badgeRadius))
    }
    return best
}

function shiftedRoute(route: Route, start: number, end: number, distance: number): Route | undefined {
    if (route.edge.curved) {
        const count = route.parts.length
        const lead = Math.min(.6, Math.max(.12, (end - start) * .45))
        const middle = (start + end) / 2, index = Math.min(count - 1, Math.floor(middle))
        const tangent = tangentAt(route.parts[index], middle - index)
        const size = Math.hypot(tangent.x, tangent.y)
        if (!size) return
        const normal = { x: -tangent.y / size, y: tangent.x / size }
        const first = Math.max(0, start - lead), last = Math.min(count, end + lead)
        const blend = (t: number) => {
            const mix = Math.min(1, (t - first) / Math.max(.001, start - first), (last - t) / Math.max(.001, last - end))
            return mix > 0 ? mix * mix * (3 - 2 * mix) * distance : 0
        }
        const offset = (p: Point, amount: number) => ({ x: p.x + normal.x * amount, y: p.y + normal.y * amount })
        const knots = [...new Set([first, start, end, last, ...Array.from({ length: count + 1 }, (_, i) => i)])].sort((a, b) => a - b)
        const points = [route.parts[0][0]]
        for (let i = 1; i < knots.length; i++) {
            const part = Math.floor(knots[i - 1]), a = knots[i - 1] - part, b = knots[i] - part
            const u = blend(knots[i - 1]), v = blend(knots[i])
            const p = pointAt(route.parts[part], a), q = pointAt(route.parts[part], b)
            const ta = tangentAt(route.parts[part], a), tb = tangentAt(route.parts[part], b), step = (b - a) / 3
            points.push(offset({ x: p.x + ta.x * step, y: p.y + ta.y * step }, u),
                offset({ x: q.x - tb.x * step, y: q.y - tb.y * step }, v), offset(q, v))
        }
        return routeWithPoints(route.edge, points)
    }
    if (route.parts.length > 1) {
        // Move only the straight section carrying the overlap. The original
        // ports, existing corners and all other sections stay in place.
        const { cornerRadius } = topologyTokens.fieldEdge
        const sections = route.parts.map((part, index) => {
            const [a, , , b] = part
            const axis = part.every(p => p.x === a.x) ? 'y' : part.every(p => p.y === a.y) ? 'x' : undefined
            const length = axis && Math.abs(b[axis] - a[axis])
            const inset = length ? cornerRadius * 3 / length : 1
            const first = Math.max(inset, start - index), last = Math.min(1 - inset, end - index)
            return { index, part, axis, first, last, span: length ? (last - first) * length : 0 }
        })
        const section = sections.reduce((best, section) => section.span > best.span ? section : best)
        const { index, part, axis, first, last, span } = section
        if (!axis || span < minimumLength) return
        const [a, , , b] = part
        const cross = axis === 'x' ? 'y' : 'x'
        const entry = pointAt(part, first)[axis], exit = pointAt(part, last)[axis]
        const direction = Math.sign(b[axis] - a[axis])
        const stepIn = entry - direction * cornerRadius * 2, stepOut = exit + direction * cornerRadius * 2
        if ((stepIn - a[axis]) * direction < 1 || (b[axis] - stepOut) * direction < 1) return
        const point = (along: number, offset = 0): Point => ({ ...a, [axis]: along, [cross]: a[cross] + offset })
        const local = topologyCurveControlPoints(topologyRoundedOrthogonalPath([
            a, point(stepIn), point(stepIn, distance), point(stepOut, distance), point(stepOut), b
        ], cornerRadius))
        const points = [route.parts[0][0]]
        route.parts.forEach((part, i) => points.push(...(i === index ? local : part).slice(1)))
        return routeWithPoints(route.edge, points)
    }
    const part = route.parts[0]
    const span = end - start
    const lead = Math.min(.2, Math.max(.075, span / 2))
    const first = Math.max(0, start - lead), last = Math.min(1, end + lead)
    const crestStart = Math.min(start, (first + last) / 2), crestEnd = Math.max(end, (first + last) / 2)
    const t = tangentAt(part, (start + end) / 2)
    const tangentLength = Math.hypot(t.x, t.y)
    if (!tangentLength) return
    const normal = { x: -t.y / tangentLength, y: t.x / tangentLength }
    const knots = [[0, 0], [first, 0], [crestStart, distance], [crestEnd, distance], [last, 0], [1, 0]]
    const points = [part[0]]
    for (let i = 1; i < knots.length; i++) {
        const [a, x] = knots[i - 1], [b, y] = knots[i]
        if (b <= a) continue
        const p = pointAt(part, a), q = pointAt(part, b), u = tangentAt(part, a), v = tangentAt(part, b), step = (b - a) / 3
        points.push({ x: p.x + step * u.x + normal.x * x, y: p.y + step * u.y + normal.y * x },
            { x: q.x - step * v.x + normal.x * y, y: q.y - step * v.y + normal.y * y },
            { x: q.x + normal.x * y, y: q.y + normal.y * y })
    }
    return routeWithPoints(route.edge, points)
}

function routeWithPoints(edge: TopologySeparationEdge, points: Point[]) {
    const coordinate = (p: Point) => `${p.x},${p.y}`
    let path = 'M' + coordinate(points[0])
    for (let i = 1; i < points.length; i += 3) path += ' C' + points.slice(i, i + 3).map(coordinate).join(' ')
    return new Route({ ...edge, path }, points)
}

function captionHits(route: Route, labels: readonly TopologyTextBounds[]) {
    return labels.filter(label => !route.edge.endpoints.has(label.nodeID) && overlap(route.bounds, label, 0)
        && route.geometry.all.some(({ a, b }) => topologySegmentHitsBounds(a, b, label)))
}

function validShift(route: Route, shifted: Route, icons: readonly TopologyRouteIcon[], labels: readonly TopologyTextBounds[]) {
    if (shifted.geometry.length > route.geometry.length * 1.06) return false
    if (route.parts.length === 1) {
        const before = route.geometry.all
        let cursor = 0
        // Check for large new turns along the incumbent's dominant axis.
        const major = Math.abs(route.parts[0][3].y - route.parts[0][0].y) >= Math.abs(route.parts[0][3].x - route.parts[0][0].x) ? 'y' : 'x'
        for (const piece of shifted.geometry.all) {
            while (cursor + 1 < before.length && Math.abs(before[cursor + 1].a[major] - piece.a[major]) < Math.abs(before[cursor].a[major] - piece.a[major])) cursor++
            const direction = before[cursor]
            if (piece.x * direction.x + piece.y * direction.y < .5) return false
        }
    }
    const samples: Point[] = shifted.geometry.all.map(piece => piece.a)
    samples.push(shifted.parts[shifted.parts.length - 1][3])
    if (icons.some(icon => !route.edge.endpoints.has(icon.nodeID) && overlap(shifted.bounds, icon, 1)
        && topologyRouteInkHits(samples, icon, 1))) return false
    const originalHits = new Set(captionHits(route, labels))
    return captionHits(shifted, labels).every(label => originalHits.has(label))
}

const laneSpill = (bounds: Box, lane: Box) => Math.max(0, lane.left - bounds.left, bounds.right - lane.right)
const inside = (p: Point, b: Box) => p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom

function curveTravel(points: Point[]) {
    const first = points[0], last = points[points.length - 1]
    const major = Math.abs(last.y - first.y) >= Math.abs(last.x - first.x) ? 'y' : 'x'
    const minor = major === 'y' ? 'x' : 'y'
    const forward = Math.sign(last[major] - first[major])
    const lateral: number[] = []
    let length = 0, reverse = 0
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], side = b[minor] - a[minor]
        length += lengthBetween(a, b)
        reverse += Math.max(0, (a[major] - b[major]) * forward)
        if (Math.abs(side) < .01) continue
        if (Math.sign(side) === Math.sign(lateral[lateral.length - 1])) lateral[lateral.length - 1] += side
        else lateral.push(side)
    }
    let turns = 0, direction = 0
    for (const run of lateral) {
        if (Math.abs(run) < topologyTokens.fieldEdge.cornerRadius * 2 / 3) continue
        const sign = Math.sign(run)
        if (direction && sign !== direction) turns++
        direction = sign
    }
    return { length, reverse, turns }
}

const orientation = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

function crossings(points: Point[], peer: Point[]) {
    let count = 0
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i]
        const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x), top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y)
        for (let j = 1; j < peer.length; j++) {
            const c = peer[j - 1], d = peer[j]
            if (Math.min(c.x, d.x) > right || Math.max(c.x, d.x) < left || Math.min(c.y, d.y) > bottom || Math.max(c.y, d.y) < top) continue
            if (orientation(a, b, c) * orientation(a, b, d) < -1e-7 && orientation(c, d, a) * orientation(c, d, b) < -1e-7) count++
        }
    }
    return count
}

function shortcut(route: Route, from: number, to: number) {
    const start = route.parts[from][0], end = route.parts[to - 1][3]
    const reach = lengthBetween(start, end) / 3
    const control = (point: Point, prior: Point) => {
        const size = lengthBetween(point, prior)
        const t = size ? reach / size : 0
        return { x: point.x + (prior.x - point.x) * t, y: point.y + (prior.y - point.y) * t }
    }
    const points = [route.parts[0][0]]
    for (let i = 0; i < from; i++) points.push(...route.parts[i].slice(1))
    points.push(control(start, route.parts[from][1]), control(end, route.parts[to - 1][2]), end)
    for (let i = to; i < route.parts.length; i++) points.push(...route.parts[i].slice(1))
    return routeWithPoints(route.edge, points)
}

/** Shortcuts keep the existing ports and end tangents. Only accept an
 * alternative once the actual curve clears object ink and nearby strokes. */
function simplifyRoutes(routes: Route[], changed: Map<Route, Route>, icons: readonly TopologyRouteIcon[],
    labels: readonly TopologyTextBounds[]) {
    const samples = new WeakMap<Route, Point[]>()
    const pointsFor = (route: Route) => {
        let points = samples.get(route)
        if (!points) { points = topologyFlattenedCurve(route.parts); samples.set(route, points) }
        return points
    }
    const affected = routes.filter(route => route.edge.simplify).map(original => ({ original, route: changed.get(original) ?? original }))
        .filter(({ route }) => route.parts.length >= 3 && route.parts.length <= 16)
        .map(({ original, route }) => ({ original, route, travel: curveTravel(pointsFor(route)) }))
        .filter(({ travel }) => travel.length >= minimumLength * 3 && (travel.turns >= 2 || travel.reverse > 8))
    affected.sort((a, b) => b.travel.turns - a.travel.turns || b.travel.reverse - a.travel.reverse || a.route.edge.id.localeCompare(b.route.edge.id))
    for (const { original, route, travel } of affected.slice(0, 24)) {
        const points = pointsFor(route)
        const from = route.edge.ingress === 'source' ? 1 : 0
        const to = route.parts.length - Number(route.edge.ingress === 'target')
        const peers = routes.filter(peer => peer !== original).map(peer => changed.get(peer) ?? peer)
            .filter(peer => overlap(route.bounds, peer.bounds, maximumDistance))
        if (peers.length > 32) continue
        const relevant = (box: TopologyTextBounds) => !route.edge.endpoints.has(box.nodeID) && overlap(route.bounds, box, 2)
        const nearbyInk = [...icons.filter(relevant), ...labels.filter(relevant).map(box => ({ ...box, radius: 0 }))]
        const alternatives: { route: Route; cost: number }[] = []
        for (let i = from; i < to - 1; i++) for (let j = i + 2; j <= to; j++) {
            const candidate = shortcut(route, i, j)
            if (!inside({ x: candidate.bounds.left, y: candidate.bounds.top }, route.bounds)
                || !inside({ x: candidate.bounds.right, y: candidate.bounds.bottom }, route.bounds)) continue
            const trace = pointsFor(candidate)
            const next = curveTravel(trace)
            if (next.turns > travel.turns || next.reverse > travel.reverse + 1 || next.length > travel.length + 1
                || next.turns === travel.turns && next.reverse >= travel.reverse - 2 && next.length >= travel.length - 4) continue
            if (nearbyInk.some(box => overlap(candidate.bounds, box, 2) && topologyRouteInkHits(trace, box, 2))) continue
            alternatives.push({ route: candidate, cost: next.length + next.turns * topologyTokens.fieldEdge.cornerRadius + next.reverse * 2 })
        }
        if (!alternatives.length) continue
        alternatives.sort((a, b) => a.cost - b.cost)
        const baseline = new Map<Route, { crossings: number; run: ReturnType<typeof overlapProfile> }>()
        for (const { route: candidate } of alternatives.slice(0, 5)) {
            const trace = pointsFor(candidate)
            const safe = peers.every(peer => {
                if (!overlap(candidate.bounds, peer.bounds, maximumDistance)) return true
                let prior = baseline.get(peer)
                const path = pointsFor(peer), cross = crossings(trace, path)
                if (!prior) {
                    prior = { crossings: crossings(points, path), run: overlapProfile(route, peer) }
                    baseline.set(peer, prior)
                }
                if (cross > prior.crossings) return false
                const next = overlapProfile(candidate, peer)
                return next.longest.every((span, i) => span < minimumLength || span <= prior.run.longest[i] + 8)
                    && (!route.edge.badge || badgeRoom(candidate, peer) + 4 >= badgeRoom(route, peer))
                    && (!peer.edge.badge || badgeRoom(peer, candidate) + 4 >= badgeRoom(peer, route))
            })
            if (safe) { changed.set(original, candidate); break }
        }
    }
}

/** Only a bounded number of affected strokes are changed per scene. Every
 * candidate is evaluated against nearby incumbent and already accepted paths. */
export function topologySeparateEdges(edges: readonly TopologySeparationEdge[], icons: readonly TopologyRouteIcon[],
    labels: readonly TopologyTextBounds[] = [], lanes: readonly Box[] = []): ReadonlyMap<string, string> {
    const routes: Route[] = []
    for (const edge of edges) {
        const points = topologyCurveControlPoints(edge.path)
        if (points.length) routes.push(new Route(edge, points))
    }
    routes.sort((a, b) => a.bounds.left - b.bounds.left || a.edge.id.localeCompare(b.edge.id))
    const pairs: Array<{ a: Route; b: Route; length: number }> = []
    const changed = new Map<Route, Route>()
    const maxShift = 42
    const neighborLimit = 32
    const eligible = (route: Route) => route.edge.eligible
    const near = (a: Route, b: Route) => overlap(a.bounds, b.bounds, maxShift + maximumDistance)
    let checked = 0, checkedBadges = 0
    for (let i = 0; i < routes.length; i++) {
        const a = routes[i]
        for (let j = i + 1; j < routes.length; j++) {
            const b = routes[j]
            if (b.bounds.left > a.bounds.right + maximumDistance) break
            if ((!eligible(a) && !eligible(b)) || !overlap(a.bounds, b.bounds, maximumDistance)) continue
            if (a.edge.badge && b.edge.badge) {
                if (checkedBadges >= 64) continue
                checkedBadges++
            } else {
                if (checked >= 116) continue
                checked++
            }
            const length = overlapProfile(a, b).best
            if (length >= minimumLength) pairs.push({ a, b, length })
        }
    }
    pairs.sort((a, b) => Number(!!b.a.edge.badge && !!b.b.edge.badge) - Number(!!a.a.edge.badge && !!a.b.edge.badge)
        || b.length - a.length || a.a.edge.id.localeCompare(b.a.edge.id) || a.b.edge.id.localeCompare(b.b.edge.id))
    for (const { a, b } of pairs.slice(0, 10)) {
        if (changed.has(a) && changed.has(b) || !a.edge.curved && !b.edge.curved && (changed.has(a) || changed.has(b))) continue
        let best: { original: Route; route: Route; gain: number } | undefined
        for (const [original, other] of [[a, b], [b, a]]) {
            if (!eligible(original) || changed.has(original)) continue
            const peer = changed.get(other) ?? other
            const peers = routes.filter(other => other !== original && (near(original, other) || near(original, changed.get(other) || other)))
                .map(other => changed.get(other) || other)
            if (peers.length > neighborLimit) continue
            const baseline = peers.map(other => overlapProfile(original, other))
            const run = baseline[peers.indexOf(peer)]
            if (!run || run.best < minimumLength) continue
            const lane = lanes.find(lane => inside(original.parts[0][0], lane)
                && inside(original.parts[original.parts.length - 1][3], lane))
            for (const offset of [-22, 22, -maxShift, maxShift]) {
                const candidate = shiftedRoute(original, run.start, run.end, offset)
                if (!candidate) continue
                let gain = 0
                const safe = peers.every((other, index) => {
                    const before = baseline[index], after = overlapProfile(candidate, other)
                    // One sample of tolerance accounts for changes in sample
                    // phase. Creating a new long run is always a veto.
                    for (let i = 0; i < reviewedScales.length; i++) {
                        if (after.longest[i] >= minimumLength && before.longest[i] < minimumLength) return false
                        if (after.longest[i] > before.longest[i] + 12 && after.longest[i] >= minimumLength) return false
                    }
                    if (other === peer) {
                        if (after.best > before.best - 24) return false
                        if (original.edge.badge && badgeRoom(candidate, other) + 4 < badgeRoom(original, other)) return false
                        if (other.edge.badge && badgeRoom(other, candidate) + 4 < badgeRoom(other, original)) return false
                    }
                    gain += before.longest.reduce((sum, length, i) => sum + length - after.longest[i], 0)
                    return true
                })
                if (!safe || gain < 60 || best && gain <= best.gain || !validShift(original, candidate, icons, labels)) continue
                if (lane && laneSpill(candidate.bounds, lane) > laneSpill(original.bounds, lane) + 16) continue
                best = { original, route: candidate, gain }
            }
        }
        if (best) changed.set(best.original, best.route)
    }
    simplifyRoutes(routes, changed, icons, labels)
    return new Map([...changed].map(([original, candidate]) => [original.edge.id, candidate.edge.path]))
}

/** Badge candidates are tested on the final curves in scene coordinates. */
export function topologyBadgeCollisionProbe(path: string): ((x: number, y: number, radius: number) => boolean) | undefined {
    const points = topologyCurveControlPoints(path)
    if (!points.length) return
    const route = new Route({ id: '', path, eligible: false, endpoints: new Set() }, points)
    return (x, y, radius) => overlap(route.bounds, { left: x, right: x, top: y, bottom: y }, radius)
        && route.distanceSquared(x, y, undefined, radius) < radius ** 2
}
