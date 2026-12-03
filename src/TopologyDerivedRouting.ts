import { topologyCurveSamplesAt, topologySampledTextHits, TopologyTextBounds } from './TopologyLabelConnection'
import { topologyAvoidNodeInk, topologyAvoidObjectInk, topologyRouteInkHits, TopologyRouteIcon } from './TopologyNodeAvoidance'
import type { TopologyPortSide } from './TopologySmartRouting'

type Point = { x: number; y: number }
type Axis = 'x' | 'y'
export interface TopologyDerivedTerminal extends Point {
    id: string
    radius: number
    bottom: number
}

const clearance = 8
const directions: Record<TopologyPortSide, Point> = {
    top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
}
const opposite: Record<TopologyPortSide, TopologyPortSide> = {
    top: 'bottom', bottom: 'top', left: 'right', right: 'left'
}
const port = (n: TopologyDerivedTerminal, side: TopologyPortSide): Point => ({
    x: n.x + directions[side].x * n.radius,
    y: side === 'bottom' ? n.bottom : n.y + directions[side].y * n.radius
})
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const shift = (p: Point, v: Point, amount: number) => ({ x: p.x + v.x * amount, y: p.y + v.y * amount })
const xy = (p: Point) => `${p.x},${p.y}`
const cubic = (a: Point, b: Point, c: Point) => ` C${xy(a)} ${xy(b)} ${xy(c)}`
const facing = (a: TopologyDerivedTerminal, b: TopologyDerivedTerminal): TopologyPortSide =>
    Math.abs(b.y - a.y) > a.radius + b.radius ? b.y < a.y ? 'top' : 'bottom' : b.x < a.x ? 'left' : 'right'
const lateral = (axis: Axis): TopologyPortSide[] => axis === 'y' ? ['left', 'right'] : ['top', 'bottom']
const handle = (a: Point, b: Point, direction: Point) => {
    const advance = (b.x - a.x) * direction.x + (b.y - a.y) * direction.y
    return Math.min(140, distance(a, b) * .31, Math.max(10, advance * .45))
}
const join = (a: Point, ta: Point, b: Point, tb: Point) =>
    cubic(shift(a, ta, handle(a, b, ta)), shift(b, tb, handle(b, a, tb)), b)

type Candidate = { path: string; points: Point[]; hits: number; cost: number }
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
function routeCrossings(a: Point[], b: Point[]) {
    // A common endpoint has zero cross product and carries no crossing cost.
    let count = 0
    for (let i = 1; i < a.length; i++) {
        const p = a[i], u = a[i - 1]
        const left = Math.min(p.x, u.x), right = Math.max(p.x, u.x)
        const top = Math.min(p.y, u.y), bottom = Math.max(p.y, u.y)
        for (let j = 1; j < b.length; j++) {
            const q = b[j], v = b[j - 1]
            if (q.x < left && v.x < left || q.x > right && v.x > right
                || q.y < top && v.y < top || q.y > bottom && v.y > bottom) continue
            if (cross(u, p, v) * cross(u, p, q) < -1e-6 && cross(v, q, u) * cross(v, q, p) < -1e-6) count++
        }
    }
    return count
}

/** The overlay represents one selected owner, with at most four visible peers.
 * Keep its facing terminals fixed while comparing each same-side fan together. */
export function topologyDerivedRoutes(source: TopologyDerivedTerminal, targets: TopologyDerivedTerminal[],
    icons: readonly TopologyRouteIcon[], labels: readonly TopologyTextBounds[]): Map<string, string> {
    const fans = new Map<TopologyPortSide, TopologyDerivedTerminal[]>()
    for (const target of targets) {
        const side = facing(source, target), fan = fans.get(side)
        if (fan) fan.push(target)
        else fans.set(side, [target])
    }
    const paths = new Map<string, string>(), preceding: Candidate[] = []
    for (const side of Object.keys(directions) as TopologyPortSide[]) {
        const peers = fans.get(side)
        if (!peers) continue
        const axis: Axis = side === 'top' || side === 'bottom' ? 'y' : 'x'
        const across: Axis = axis === 'y' ? 'x' : 'y'
        peers.sort((a, b) => a[across] - b[across] || a[axis] - b[axis] || a.id.localeCompare(b.id))
        let best = { hits: Infinity, crossings: Infinity, cost: Infinity, routes: [] as Candidate[] }
        for (const from of [side, ...lateral(axis)]) {
            if (best.hits === 0 && best.crossings === 0) break
            const options = peers.map(target => {
                const a = port(source, from), ta = directions[from], variants: Candidate[] = []
                const excluded = new Set([source.id, target.id])
                const between = (box: TopologyTextBounds) => box.right >= Math.min(source.x, target.x) - 220
                    && box.left <= Math.max(source.x, target.x) + 220 && box.bottom >= Math.min(source.y, target.y) - 220
                    && box.top <= Math.max(source.y, target.y) + 220
                const nearby = icons.filter(between), captions = labels.filter(between)
                const evaluate = (path: string, penalty: number) => {
                    const points = topologyCurveSamplesAt(path, 48)
                    const text = topologySampledTextHits(points, captions)
                    const left = Math.min(...points.map(p => p.x)), right = Math.max(...points.map(p => p.x))
                    const top = Math.min(...points.map(p => p.y)), bottom = Math.max(...points.map(p => p.y))
                    const bodies = nearby.filter(icon => {
                        const pad = excluded.has(icon.nodeID) ? -0.25 : clearance / 2
                        return left <= icon.right + pad && right >= icon.left - pad
                            && top <= icon.bottom + pad && bottom >= icon.top - pad
                            && topologyRouteInkHits(points, icon, pad)
                    })
                    const length = points.slice(1).reduce((sum, point, i) => sum + distance(point, points[i]), 0)
                    variants.push({ path, points, hits: bodies.length + text.length, cost: length + penalty })
                    return [...bodies, ...text].filter(box => !excluded.has(box.nodeID))
                }

                for (const to of [opposite[side], ...lateral(axis)]) {
                    const b = port(target, to), tb = directions[to]
                    const penalty = (to === opposite[side] ? 0 : 96) + (from === side ? 0 : 128)
                    const direct = `M${xy(a)}` + join(a, ta, b, tb)
                    const occupied = evaluate(direct, penalty)
                    if (occupied.length) {
                        const avoided = topologyAvoidNodeInk(direct, nearby, excluded, captions)
                        if (avoided !== direct) evaluate(avoided, penalty + 18)
                        const repaired = topologyAvoidObjectInk(direct, nearby, excluded, captions)
                        if (repaired !== direct && repaired !== avoided) evaluate(repaired, penalty + 18)
                    }
                    const offset = Math.sign(b[axis] - a[axis])
                    if (!offset) continue
                    const longitudinal = axis === 'y' ? { x: 0, y: offset } : { x: offset, y: 0 }
                    const backward = { x: -longitudinal.x, y: -longitudinal.y }
                    const low = (box: TopologyTextBounds) => across === 'x' ? box.left : box.top
                    const high = (box: TopologyTextBounds) => across === 'x' ? box.right : box.bottom
                    const start = (box: TopologyTextBounds) => axis === 'x' ? box.left : box.top
                    const end = (box: TopologyTextBounds) => axis === 'x' ? box.right : box.bottom
                    const extent = Math.abs(b[axis] - a[axis]), midpoint = (a[axis] + b[axis]) / 2
                    const first = occupied.length ? Math.min(...occupied.map(start)) : midpoint
                    const last = occupied.length ? Math.max(...occupied.map(end)) : midpoint
                    const room = Math.min(extent * .13, clearance * 2)
                    const progress = (position: number) => Math.min(extent - room, Math.max(room, (position - a[axis]) * offset))
                    const before = progress((offset > 0 ? first : last) - offset * clearance)
                    const after = progress((offset > 0 ? last : first) + offset * clearance)
                    const near = Math.min((a[across] + b[across]) / 2, ...occupied.map(low))
                    const far = Math.max((a[across] + b[across]) / 2, ...occupied.map(high))
                    for (const lane of [near - clearance * 2, far + clearance * 2, near - clearance * 5, far + clearance * 5]) {
                        const u = { [axis]: a[axis] + offset * before, [across]: lane } as Point
                        const v = { ...u, [axis]: a[axis] + offset * after }
                        const middle = before < after ? join(u, longitudinal, v, backward) : ''
                        evaluate(`M${xy(a)}` + join(a, ta, u, backward) + middle + join(v, longitudinal, b, tb), penalty + 24)
                    }
                }
                return variants.sort((a, b) => a.hits - b.hits || a.cost - b.cost).slice(0, 6)
            })
            // Cache pair comparisons across combinations. Neither a crossing
            // nor a shared port can alter the identity of a represented edge.
            const crossings = new Map<Candidate, Map<Candidate, number>>()
            const pairCost = (a: Candidate, b: Candidate) => {
                let row = crossings.get(a)
                if (!row) { row = new Map(); crossings.set(a, row) }
                if (!row.has(b)) row.set(b, routeCrossings(a.points, b.points))
                return row.get(b)!
            }
            const search = (routes: Candidate[], hits: number, crossings: number, cost: number) => {
                if (hits > best.hits || hits === best.hits && (crossings > best.crossings
                    || crossings === best.crossings && cost >= best.cost)) return
                if (routes.length === options.length) { best = { routes, hits, crossings, cost }; return }
                for (const candidate of options[routes.length]) {
                    const added = [...preceding, ...routes].reduce((sum, route) => sum + pairCost(candidate, route), 0)
                    search([...routes, candidate], hits + candidate.hits, crossings + added, cost + candidate.cost)
                }
            }
            search([], 0, 0, 0)
        }
        peers.forEach((target, i) => paths.set(target.id, best.routes[i].path))
        preceding.push(...best.routes)
    }
    return paths
}
