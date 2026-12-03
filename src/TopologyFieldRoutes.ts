import { compactRouteFromPoints, CompactRoute, RoutePoint, RoutingCard, segmentHitsCard, routeCompactEdges } from './InfrastructureCompactRouting'
import { topologyIconPort } from './TopologyObjectField'

export interface FieldRouteNode extends RoutingCard { icon: boolean; iconRadius?: number; iconOffsetY?: number; iconCornerRadius?: number; corridorGap?: number }
export interface FieldRouteEdge { id: string; sourceID: string; targetID: string; kind: string; directed: boolean }
export interface FieldRoute extends CompactRoute { bundleID: string; memberIDs: string[] }
export interface FieldRouteBoundary { left: number; right: number; top: number; bottom: number }

/** Crossing an enclosure is valid; travelling along it is not a corridor. */
export const fieldRouteFollowsBoundary = (points: RoutePoint[], boundaries: FieldRouteBoundary[], clearance = 12) =>
    points.slice(1).some((b, i) => {
        const a = points[i]
        return boundaries.some(r => a.x === b.x
            ? Math.min(Math.abs(a.x - r.left), Math.abs(a.x - r.right)) < clearance
                && Math.min(Math.max(a.y, b.y), r.bottom) - Math.max(Math.min(a.y, b.y), r.top) > 32
            : a.y === b.y && Math.min(Math.abs(a.y - r.top), Math.abs(a.y - r.bottom)) < clearance
                && Math.min(Math.max(a.x, b.x), r.right) - Math.max(Math.min(a.x, b.x), r.left) > 32)
    })

/** Shared corridors are geometry only. Every collected edge retains a separate
 * path, exact source/target, direction, hit target and measurement. No sums. */
export function topologyFieldRoutes(nodes: FieldRouteNode[], edges: FieldRouteEdge[], boundaries: FieldRouteBoundary[] = []): Map<string, FieldRoute> {
    const byID = new Map(nodes.map(node => [node.id, node]))
    const groups = new Map<string, FieldRouteEdge[]>()
    edges.forEach(edge => {
        for (const side of ['source', 'target'] as const) {
            const key = JSON.stringify([edge[`${side}ID`], side, edge.kind, edge.directed])
            const members = groups.get(key) || []; members.push(edge); groups.set(key, members)
        }
    })
    const result = new Map<string, FieldRoute>()
    const top = (n: FieldRouteNode) => n.y - n.height / 2 - (n.above || 0) - (n.corridorGap ?? 12)
    const port = (n: FieldRouteNode) => ({ x: n.x,
        y: n.icon ? n.y + (n.iconOffsetY ?? -28) - (n.iconRadius ?? 26) : n.y - n.height / 2 })
    const clear = (edge: FieldRouteEdge, points: RoutePoint[]) => !fieldRouteFollowsBoundary(points, boundaries) && !nodes.some(node =>
        node.id !== edge.sourceID && node.id !== edge.targetID && points.slice(1).some((point, i) => segmentHitsCard(points[i], point, node, 4)))
    // Containment is not a network fan. Prefer a short parent/member segment
    // through the enclosure, instead of a rectangular trip around its header.
    edges.filter(edge => edge.kind.endsWith(':owner') || edge.kind === 'ownership').forEach(edge => {
        const source = byID.get(edge.sourceID), target = byID.get(edge.targetID)
        if (!source || !target) return
        const center = (n: FieldRouteNode) => ({ x: n.x, y: n.y + (n.icon ? n.iconOffsetY ?? -28 : 0) })
        const a = center(source), b = center(target)
        const facing = (n: FieldRouteNode, from: RoutePoint, to: RoutePoint) => {
            if (n.icon) return topologyIconPort(from, to, n.iconRadius ?? 26, n.iconCornerRadius)
            const dx = to.x - from.x, dy = to.y - from.y
            const amount = Math.min(n.width / 2 / Math.max(Math.abs(dx), .001), n.height / 2 / Math.max(Math.abs(dy), .001))
            return { x: from.x + dx * amount, y: from.y + dy * amount }
        }
        const points = [facing(source, a, b), facing(target, b, a)]
        if (clear(edge, points)) result.set(edge.id, { ...compactRouteFromPoints(points), bundleID: JSON.stringify([edge.id]), memberIDs: [edge.id] })
    })
    const route = (members: FieldRouteEdge[], key: string, side: 'source' | 'target') => {
        const hub = byID.get(members[0][`${side}ID`])
        if (!hub) return
        const opposite = side === 'source' ? 'targetID' : 'sourceID'
        const leaves = members.map(edge => byID.get(edge[opposite])).filter(Boolean) as FieldRouteNode[]
        if (!leaves.length) return
        const local = [hub, ...leaves]
        const left = Math.min(...local.map(n => n.x - n.width / 2)) - 24
        const right = Math.max(...local.map(n => n.x + n.width / 2)) + 24
        // Try local column seams before a perimeter corridor. Bound the work
        // independently of graph size; never build a viewport-sized grid.
        const seams = Array.from(new Set(local.reduce<number[]>((xs, n) => xs.concat(n.x - n.width / 2 - 24, n.x + n.width / 2 + 24), [])))
            .sort((a, b) => Math.abs(a - hub.x) - Math.abs(b - hub.x)).slice(0, 12)
        const candidates = Array.from(new Set([left, right, ...seams,
            Math.min(...nodes.map(n => n.x - n.width / 2)) - 24,
            Math.max(...nodes.map(n => n.x + n.width / 2)) + 24].reduce<number[]>((all, x) => all.concat(x, x - 40, x + 40), [])))
        // A distant perimeter must not win just because it fits every leaf.
        // Keep the shortest safe local corridor for each real relation, then
        // share paths only where those local corridors actually coincide.
        const best = new Map<string, CompactRoute>(), costs = new Map<string, number>(), trunks = new Map<string, number>()
        for (const x of candidates) {
            members.forEach(edge => {
                const leaf = byID.get(edge[opposite]); if (!leaf || leaf.id === hub.id) return
                let points = [port(hub), { x: hub.x, y: top(hub) }, { x, y: top(hub) },
                    { x, y: top(leaf) }, { x: leaf.x, y: top(leaf) }, port(leaf)]
                if (side === 'target') points = points.reverse()
                const path = compactRouteFromPoints(points)
                if (!clear(edge, path.points)) return
                const length = path.points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path.points[i].x, p.y - path.points[i].y), 0)
                if (length < (costs.get(edge.id) ?? Infinity)) { best.set(edge.id, path); costs.set(edge.id, length); trunks.set(edge.id, x) }
            })
        }
        best.forEach((path, id) => {
            const memberIDs = [...best.keys()].filter(other => trunks.get(other) === trunks.get(id))
            result.set(id, { ...path, bundleID: `${key}:${trunks.get(id)}`, memberIDs })
        })
    }
    Array.from(groups).filter(([, members]) => members.length >= 4).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
        .forEach(([key, members]) => {
            const pending = members.filter(edge => !result.has(edge.id))
            if (pending.length >= 4) route(pending, key, JSON.parse(key)[1])
        })
    // Sparse relations also avoid labels using the same local obstacle checks.
    edges.filter(edge => !result.has(edge.id)).forEach(edge => route([edge], JSON.stringify([edge.id]), 'source'))
    // Uneven VM/vNIC rows sometimes leave no straight horizontal entry. Reuse
    // the existing obstacle graph for those few relations, not for the whole fan.
    const remaining = edges.filter(edge => !result.has(edge.id) && byID.has(edge.sourceID) && byID.has(edge.targetID) && edge.sourceID !== edge.targetID)
    if (remaining.length) {
        const detours = routeCompactEdges(nodes, remaining, [], [], { padding: 12, side: () => 'top' })
        detours?.forEach((route, id) => {
            const edge = remaining.find(edge => edge.id === id)!
            const points = [port(byID.get(edge.sourceID)!), ...route.points, port(byID.get(edge.targetID)!)]
            const exact = compactRouteFromPoints(points)
            if (clear(edge, exact.points)) result.set(id, { ...exact, bundleID: JSON.stringify([id]), memberIDs: [id] })
        })
    }
    return result
}
