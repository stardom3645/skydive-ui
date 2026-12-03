import { topologyCurveControlPoints, TopologyLabelEndpoint } from './TopologyLabelConnection'
import type { TopologyPortSide, TopologyRoutingOptions } from './TopologySmartRouting'
import { topologyTokens } from './design-system/TopologyTokens'

export interface TopologyAnchorEdge {
    id: string
    source: TopologyLabelEndpoint
    target: TopologyLabelEndpoint
    options: TopologyRoutingOptions
}

type Point = { x: number; y: number }
type End = 'source' | 'target'
type Entry = { edge: TopologyAnchorEdge; end: End; peer: TopologyLabelEndpoint }
type Candidate = { path: string; points: Point[]; hits: number; cost: number; options: TopologyRoutingOptions }
type Plan = { routes: Candidate[]; hits: number; conflicts: number; cost: number }
type Curve = Omit<Candidate, 'options'>
const ends: End[] = ['source', 'target']
const compare = (a: Plan, b: Plan) => a.hits - b.hits || a.conflicts - b.conflicts || a.cost - b.cost
const facing = (node: TopologyLabelEndpoint, peer: TopologyLabelEndpoint): TopologyPortSide => {
    const dx = peer.x - node.x, dy = peer.y - node.y
    return Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'top' : 'bottom'
}
const sideAlternatives = (side: TopologyPortSide): TopologyPortSide[] =>
    side === 'left' || side === 'right' ? [side, 'top', 'bottom'] : [side, 'left', 'right']
const cross = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)

function conflicts(a: Point[], b: Point[], port: Point) {
    let count = 0
    // An intentional shared terminal is exempt. Check the remainder of
    // both sampled curves, including shallow crossings and parallel runs.
    for (let i = 1; i < a.length; i++) {
        const p = a[i - 1], q = a[i]
        const terminalApproach = Math.hypot(q.x - port.x, q.y - port.y) < 100
        const left = Math.min(p.x, q.x) - 8, right = Math.max(p.x, q.x) + 8
        const top = Math.min(p.y, q.y) - 8, bottom = Math.max(p.y, q.y) + 8
        for (let j = 1; j < b.length; j++) {
            const r = b[j - 1], s = b[j]
            if (r.x < left && s.x < left || r.x > right && s.x > right || r.y < top && s.y < top || r.y > bottom && s.y > bottom) continue
            if (cross(p, q, r) * cross(p, q, s) < -1e-7 && cross(r, s, p) * cross(r, s, q) < -1e-7) count += 24
            else if (!terminalApproach && Math.hypot((p.x + q.x - r.x - s.x) / 2, (p.y + q.y - r.y - s.y) / 2) < 8) count++
        }
    }
    return count
}

/** Coordinate compact-node approaches while preserving one path per input ID.
 * Projections and real relations remain owned by the renderer. */
export function topologyCommonAnchorPaths(edges: TopologyAnchorEdge[],
    route: (edge: TopologyAnchorEdge, options: TopologyRoutingOptions) => Curve): Map<string, string> {
    const groups = new Map<string, { side: TopologyPortSide; entries: Entry[] }>()
    const groupIngress = new Map<string, Entry[]>()
    for (const edge of edges) {
        for (const end of ends) {
            const node = edge[end], peer = end === 'source' ? edge.target : edge.source
            if (node.groupIngress) {
                const entries = groupIngress.get(node.id) ?? []
                entries.push({ edge, end, peer })
                groupIngress.set(node.id, entries)
                continue
            }
            if (!node.icon) continue
            const side = edge.options[`${end}Ports`]?.[0] ?? facing(node, peer)
            const key = JSON.stringify([node.id, side])
            const group = groups.get(key) ?? { side, entries: [] }
            group.entries.push({ edge, end, peer })
            groups.set(key, group)
        }
    }
    const paths = new Map<string, string>()
    const chosen = new Map<string, TopologyRoutingOptions>()
    const coordinated = new Map<string, Entry[][]>()
    const resultFor = (edge: TopologyAnchorEdge, options = chosen.get(edge.id) ?? edge.options): Candidate =>
        ({ ...route(edge, options), options })
    for (const entries of groupIngress.values()) {
        entries.sort((a, b) => a.peer.x - b.peer.x || a.peer.y - b.peer.y || a.edge.id.localeCompare(b.edge.id))
        const midpoint = (entries.length - 1) / 2
        const gap = topologyTokens.fieldEdge.laneGap * 2
        const step = Math.min(gap, 4 * gap / Math.max(1, entries.length - 1))
        for (const [index, { edge, end }] of entries.entries()) {
            chosen.set(edge.id, { ...edge.options, [`${end}IngressOffset`]: (index - midpoint) * step })
        }
        for (const { edge } of entries) paths.set(edge.id, resultFor(edge).path)
        for (const { edge } of entries) coordinated.set(edge.id, [entries])
    }
    const portAt = (entry: Entry, candidate: Candidate) => {
        const points = topologyCurveControlPoints(candidate.path)
        return entry.end === 'source' ? points[0] : points[points.length - 1]
    }
    const conflictTotal = (routes: Candidate[], port: Point) => routes.reduce((n, route, i) => n + routes.slice(0, i)
        .reduce((sum, peer) => sum + conflicts(route.points, peer.points, port), 0), 0)
    const receiving = (entries: Entry[]) => entries.filter(entry => entry.end === 'target').length * 2 >= entries.length
    const cohorts = [...groups.values()].filter(g => new Set(g.entries.map(e => e.peer.id)).size >= 2)
        .sort((a, b) => Number(receiving(b.entries)) - Number(receiving(a.entries)) || b.entries.length - a.entries.length
            || a.entries[0].edge[a.entries[0].end].id.localeCompare(b.entries[0].edge[b.entries[0].end].id))
    for (const { side, entries } of cohorts) {
        // Parallel links to precisely the same peer share the port policy but
        // do not vote multiple times when choosing its position.
        const unique = [...new Map(entries.map(entry => [entry.peer.id, entry])).values()]
        if (unique.length > 8) continue
        const initial = unique.map(entry => resultFor(entry.edge))
        const initialPort = portAt(unique[0], initial[0])
        const baselineHits = initial.reduce((n, r) => n + r.hits, 0)
        const alreadyShared = unique.every((entry, i) => {
            const p = portAt(entry, initial[i])
            return p.x === initialPort.x && p.y === initialPort.y
        })
        const baselineConflicts = conflictTotal(initial, initialPort)
        if (alreadyShared && !baselineConflicts && !baselineHits) continue
        const planSides = (useBow: boolean) => {
            let best: Plan | undefined, bestOrder: Entry[] = []
            for (const [sideIndex, port] of sideAlternatives(side).entries()) {
                if (entries.some(({ edge, end }) => edge.options[`${end}Ports`] && !edge.options[`${end}Ports`]!.includes(port))) continue
                const axis = port === 'left' || port === 'right' ? 'y' : 'x'
                const ordered = unique.slice().sort((a, b) => a.peer[axis] - b.peer[axis] || a.peer.id.localeCompare(b.peer.id))
                let plans: Plan[] = [{ routes: [], hits: 0, conflicts: 0, cost: sideIndex * 12 }]
                for (const entry of ordered) {
                    const proposals: Candidate[] = []
                    for (const bend of useBow ? [0, -54, 54, 70, 86, 108] : [0, -54, 54, 108]) {
                        const options = { ...(chosen.get(entry.edge.id) ?? entry.edge.options), [`${entry.end}Ports`]: [port],
                            [`${entry.end}Bend`]: bend }
                        proposals.push(resultFor(entry.edge, options))
                        if (useBow && axis === 'y') for (const bow of [.23, .34, .55]) {
                            proposals.push(resultFor(entry.edge, { ...options, [`${entry.end}Bow`]: bow }))
                        }
                    }
                    const next: Plan[] = []
                    for (const candidate of proposals) {
                        const previous = new Map<Candidate, number>()
                        const sharedPort = portAt(entry, candidate)
                        for (const plan of plans) {
                            const hits = plan.hits + candidate.hits
                            if (hits > baselineHits) continue
                            next.push({ routes: [...plan.routes, candidate], hits, cost: plan.cost + candidate.cost,
                                conflicts: plan.conflicts + plan.routes.reduce((n, prior) => {
                                    if (!previous.has(prior)) previous.set(prior, conflicts(candidate.points, prior.points, sharedPort))
                                    return n + previous.get(prior)!
                                }, 0) })
                        }
                    }
                    plans = next.sort(compare).slice(0, useBow && ordered.length <= 3 ? 24 : 8)
                }
                if (plans.length && (!best || compare(plans[0], best) < 0)) { best = plans[0]; bestOrder = ordered }
            }
            return { best, bestOrder }
        }
        let { best, bestOrder } = planSides(false)
        if (!alreadyShared && (!best || best.conflicts > baselineConflicts)) {
            const alternatives = planSides(true)
            if (alternatives.best && (!best || compare(alternatives.best, best) < 0)) {
                best = alternatives.best
                bestOrder = alternatives.bestOrder
            }
        }
        if (!best || best.hits === baselineHits && best.conflicts > baselineConflicts) continue
        // A shared face can simplify the reading of obstructed approaches.
        // With equal clearance and separation, keep that trade local.
        if (best.hits === baselineHits && best.conflicts === baselineConflicts
            && best.cost > initial.reduce((cost, route) => cost + route.cost, 0) + topologyTokens.fieldEdge.cornerRadius * 4) continue
        const byPeer = new Map(bestOrder.map((entry, i) => [entry.peer.id, { end: entry.end, options: best!.routes[i].options }]))
        const updates = new Map<string, Candidate>()
        const affected = new Set<Entry[]>()
        for (const entry of entries) {
            const { end, options: plan } = byPeer.get(entry.peer.id)!
            const options = { ...(chosen.get(entry.edge.id) ?? entry.edge.options),
                [`${entry.end}Ports`]: plan[`${end}Ports`],
                [`${entry.end}Bend`]: plan[`${end}Bend`],
                [`${entry.end}Bow`]: plan[`${end}Bow`] }
            updates.set(entry.edge.id, resultFor(entry.edge, options))
            for (const earlier of coordinated.get(entry.edge.id) ?? []) affected.add(earlier)
        }
        // Planning the opposite end must not undo a convergence already
        // checked for crossings and obstacle clearance.
        if ([...affected].some(prior => {
            const before = prior.map(entry => resultFor(entry.edge))
            const after = prior.map((entry, i) => updates.get(entry.edge.id) ?? before[i])
            const port = portAt(prior[0], before[0])
            return after.some((route, i) => route.hits > before[i].hits)
                || conflictTotal(after, port) > conflictTotal(before, port)
        })) continue
        for (const [id, candidate] of updates) {
            chosen.set(id, candidate.options)
            paths.set(id, candidate.path)
            const prior = coordinated.get(id) ?? []
            prior.push(unique)
            coordinated.set(id, prior)
        }
    }
    return paths
}
