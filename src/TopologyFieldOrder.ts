import { topologyCardEdge } from './TopologyEdgePresentation'

export type FieldOrderRelationKind = 'physical' | 'virtual' | 'scheduling' | 'reference' | 'storage'
export interface FieldOrderRelation { id: string; sourceID: string; targetID: string; kind: FieldOrderRelationKind }
export interface FieldOrderPoint { x: number; y: number }
export interface FieldOrderPort { width: number; height: number; offsetY: number }
export interface FieldOrderNode { id: string; width: number; height: number; port?: FieldOrderPort; container: boolean }
export interface FieldOrderUnit { id: string; nodeIDs: string[]; width: number; height: number }
export interface FieldOrderGroup { id: string; units: FieldOrderUnit[]; relationKinds: FieldOrderRelationKind[] }
export interface FieldOrderResult {
    groupID: string; members: number; relations: number
    crossingsBefore: number; crossingsAfter: number; applied: boolean
}
export interface FieldOrderPlacement { units: FieldOrderUnit[]; order: number[] }

function placeFieldOrder(base: Map<string, FieldOrderPoint>, { units, order }: FieldOrderPlacement) {
    const next = new Map(base)
    order.forEach((unitIndex, slot) => {
        const unit = units[unitIndex], start = base.get(unit.id)!, end = base.get(units[slot].id)!
        unit.nodeIDs.forEach(id => {
            const point = base.get(id)!
            next.set(id, { x: point.x + end.x - start.x, y: point.y + end.y - start.y })
        })
    })
    return next
}

type Bounds = { left: number; right: number; top: number; bottom: number }
const bounds = (points: FieldOrderPoint[]): Bounds => ({ left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
    top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) })
const overlaps = (a: Bounds, b: Bounds) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
const cross = (a: FieldOrderPoint, b: FieldOrderPoint, c: FieldOrderPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const intersects = (a: FieldOrderPoint, b: FieldOrderPoint, c: FieldOrderPoint, d: FieldOrderPoint) =>
    cross(a, b, c) * cross(a, b, d) < -1e-6 && cross(c, d, a) * cross(c, d, b) < -1e-6

/** Sample the incumbent cubic, never a new router. Counts are crossing edge
 * pairs (shared terminals excluded), not an exact analytic intersection count. */
const curve = (edge: FieldOrderRelation, points: Map<string, FieldOrderPoint>, nodes: Map<string, FieldOrderNode>) => {
    const terminal = (id: string) => {
        const p = points.get(id)!, node = nodes.get(id)!, port = node.port || { width: 76, height: 76, offsetY: -26 }
        return { x: p.x, y: p.y + port.offsetY, width: port.width, height: port.height }
    }
    const numbers = topologyCardEdge(terminal(edge.sourceID), terminal(edge.targetID)).match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)!.map(Number)
    return Array.from({ length: 13 }, (_, i) => {
        const t = i / 12, s = 1 - t
        return { x: s ** 3 * numbers[0] + 3 * s * s * t * numbers[2] + 3 * s * t * t * numbers[4] + t ** 3 * numbers[6],
            y: s ** 3 * numbers[1] + 3 * s * s * t * numbers[3] + 3 * s * t * t * numbers[5] + t ** 3 * numbers[7] }
    })
}
const curvesCross = (a: FieldOrderPoint[], b: FieldOrderPoint[], ab: Bounds, bb: Bounds) => {
    if (!overlaps(ab, bb)) return false
    for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) {
        if (intersects(a[i - 1], a[i], b[j - 1], b[j])) return true
    }
    return false
}
const hitsBox = (points: FieldOrderPoint[], box: Bounds, pathBounds: Bounds) => {
    if (!overlaps(pathBounds, box)) return false
    const corners = [{ x: box.left, y: box.top }, { x: box.right, y: box.top },
        { x: box.right, y: box.bottom }, { x: box.left, y: box.bottom }]
    return points.some(p => p.x > box.left && p.x < box.right && p.y > box.top && p.y < box.bottom)
        || points.slice(1).some((p, i) => corners.some((c, j) => intersects(points[i], p, c, corners[(j + 1) % 4])))
}
export { bounds as topologyCurveBounds, curvesCross as topologyCurvesCross, hitsBox as topologyCurveHitsBox }

/** Existing slots only. Unconnected units are pinned; equal-size sibling
 * subtrees move together. Names, types, selection, zoom and pan are not inputs. */
export function optimizeTopologyFieldOrder(nodes: FieldOrderNode[], groups: FieldOrderGroup[], relations: FieldOrderRelation[],
    original: Map<string, FieldOrderPoint>) {
    let positions = new Map(original)
    const byID = new Map(nodes.map(node => [node.id, node]))
    const edges = relations.filter(edge => byID.has(edge.sourceID) && byID.has(edge.targetID)
        && original.has(edge.sourceID) && original.has(edge.targetID) && edge.sourceID !== edge.targetID)
    const results: FieldOrderResult[] = []
    const placements: FieldOrderPlacement[] = []
    let remaining = 120000
    // Inner groups settle first; moving an equal-size outer subtree carries
    // its internal layout and frame intact. One bounded sweep, no force loop.
    for (const group of groups.slice().sort((a, b) => a.units.reduce((n, unit) => n + unit.nodeIDs.length, 0)
        - b.units.reduce((n, unit) => n + unit.nodeIDs.length, 0) || a.id.localeCompare(b.id))) {
        if (remaining <= 0 || group.units.length < 2 || group.units.length > 256) continue
        const units = group.units, owner = new Map<string, number>()
        if (units.some(unit => unit.width !== units[0].width || unit.height !== units[0].height
            || !positions.has(unit.id) || unit.nodeIDs.some(id => !positions.has(id)))) continue
        units.forEach((unit, i) => unit.nodeIDs.forEach(id => owner.set(id, i)))
        const incident = edges.filter(edge => group.relationKinds.includes(edge.kind) && (owner.has(edge.sourceID) || owner.has(edge.targetID)))
        if (incident.length < 2 || incident.length > 256) continue
        const anchors = units.map(() => [] as number[])
        // Prefer physical evidence for infrastructure and scheduling for K8s.
        // The caller supplies semantic priorities, never resource-name tests.
        for (const kind of group.relationKinds) {
            incident.filter(edge => edge.kind === kind).forEach(edge => {
                const a = owner.get(edge.sourceID), b = owner.get(edge.targetID)
                if (a !== undefined && b === undefined) anchors[a].push(positions.get(edge.targetID)!.x)
                if (b !== undefined && a === undefined) anchors[b].push(positions.get(edge.sourceID)!.x)
            })
            if (anchors.filter(xs => xs.length).length > 1) break
            anchors.forEach(xs => { xs.length = 0 })
        }
        const movable = units.map((_, i) => i).filter(i => anchors[i].length > 0)
        if (movable.length < 2) continue
        const base = positions, initial = units.map((_, i) => i)
        const area = bounds(([] as FieldOrderPoint[]).concat(...incident.map(edge => curve(edge, base, byID))))
        const margin = Math.max(units[0].width, units[0].height)
        area.left -= margin; area.right += margin; area.top -= margin; area.bottom += margin
        // Other real paths can cross this group's fan without having a member
        // endpoint. Include those fixed paths in the objective as well.
        const stationary = edges.filter(edge => group.relationKinds.includes(edge.kind)
            && !owner.has(edge.sourceID) && !owner.has(edge.targetID)).map(edge => {
                const points = curve(edge, base, byID); return { edge, points, bounds: bounds(points) }
            }).filter(item => overlaps(item.bounds, area))
        if (incident.length + stationary.length > 512) continue
        let budget = Math.min(30000, remaining)
        const score = (order: number[]) => {
            const cost = incident.length * (incident.length - 1) / 2 + incident.length * stationary.length
            if (cost > budget) return undefined
            budget -= cost; remaining -= cost
            const next = placeFieldOrder(base, { units, order }), curves = incident.map(edge => curve(edge, next, byID)), curveBounds = curves.map(bounds)
            const labels = nodes.filter(node => next.has(node.id)).map(node => {
                const p = next.get(node.id)!, port = node.port || { width: 76, height: 76, offsetY: -26 }
                const top = node.container ? -node.height / 2 : port.offsetY + port.height / 2 + 8
                return { id: node.id, left: p.x - node.width / 2, right: p.x + node.width / 2,
                    top: p.y + top, bottom: p.y + top + (node.container ? node.height : 54),
                    icon: { left: p.x - port.width / 2, right: p.x + port.width / 2,
                        top: p.y + port.offsetY - port.height / 2, bottom: p.y + port.offsetY + port.height / 2 } }
            })
            const kinds = new Map<FieldOrderRelationKind, number>()
            let crossings = 0, hits = 0, iconHits = 0, distance = 0, movement = 0
            for (let i = 0; i < incident.length; i++) {
                const edge = incident[i], a = next.get(edge.sourceID)!, b = next.get(edge.targetID)!
                distance += Math.hypot(a.x - b.x, a.y - b.y)
                const compare = (other: FieldOrderRelation, points: FieldOrderPoint[], otherBounds: Bounds) => {
                    if ([edge.sourceID, edge.targetID].some(id => id === other.sourceID || id === other.targetID)) return
                    if (curvesCross(curves[i], points, curveBounds[i], otherBounds)) {
                        crossings++
                        new Set([edge.kind, other.kind]).forEach(kind => kinds.set(kind, (kinds.get(kind) || 0) + 1))
                    }
                }
                for (let j = i + 1; j < incident.length; j++) compare(incident[j], curves[j], curveBounds[j])
                stationary.forEach(item => compare(item.edge, item.points, item.bounds))
                // Protect painted identity/headers, not their much larger
                // invisible click slots. Ancestor frames are not obstacles.
                for (const label of labels) {
                    if (label.id === edge.sourceID || label.id === edge.targetID) continue
                    if (hitsBox(curves[i], label, curveBounds[i])) hits++
                    if (hitsBox(curves[i], label.icon, curveBounds[i])) iconHits++
                }
            }
            order.forEach((unit, slot) => { const a = base.get(units[unit].id)!, b = base.get(units[slot].id)!
                movement += Math.hypot(a.x - b.x, a.y - b.y) })
            return { crossings, kinds, hits, iconHits, distance, movement, positions: next }
        }
        const before = score(initial)
        if (!before || !before.crossings) continue
        let best = before, bestOrder = initial
        const better = (value: ReturnType<typeof score>) => value && value.hits <= before.hits && value.iconHits <= before.iconHits
            && value.distance <= before.distance * 1.1
            && group.relationKinds.every(kind => (value.kinds.get(kind) || 0) <= (before.kinds.get(kind) || 0))
            && (value.crossings < best.crossings || value.crossings === best.crossings && value.movement < best.movement)
        const mean = anchors.map(xs => xs.reduce((a, b) => a + b, 0) / xs.length)
        const median = anchors.map(xs => { const sorted = xs.slice().sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] })
        const columns = movable.slice().sort((a, b) => base.get(units[a].id)!.x - base.get(units[b].id)!.x
            || base.get(units[a].id)!.y - base.get(units[b].id)!.y || a - b)
        const exchanges: Array<[number, number]> = []
        if (movable.length <= 16) {
            movable.forEach((a, i) => movable.slice(i + 1).forEach(b => exchanges.push([a, b])))
        } else {
            // Both grid axes, not just the row-major boundary between rows.
            for (const order of [movable, columns]) order.slice(1).forEach((b, i) => exchanges.push([order[i], b]))
        }
        for (const values of [mean, median]) {
            const ordered = movable.slice().sort((a, b) => values[a] - values[b] || a - b)
            for (const slots of [movable, columns]) {
                const order = initial.slice(); slots.forEach((slot, i) => { order[slot] = ordered[i] })
                const value = score(order)
                if (better(value)) { best = value!; bestOrder = order }
            }
        }
        // Adjacent exchanges refine the seed; ties keep the stable incoming
        // order, including numeric port order within an identical target set.
        for (let pass = 0; pass < 2; pass++) {
            let changed = false
            for (const [left, right] of exchanges) {
                if (budget <= 0) break
                const a = bestOrder[left], b = bestOrder[right]
                if (Math.abs(mean[a] - mean[b]) < .01) continue
                const order = bestOrder.slice(); [order[left], order[right]] = [b, a]
                const value = score(order)
                if (better(value)) { best = value!; bestOrder = order; changed = true }
            }
            if (!changed) break
        }
        const applied = before.crossings - best.crossings >= Math.max(1, Math.ceil(before.crossings * .05))
        results.push({ groupID: group.id, members: units.length, relations: incident.length,
            crossingsBefore: before.crossings, crossingsAfter: applied ? best.crossings : before.crossings, applied })
        if (applied) {
            positions = best.positions
            placements.push({ units, order: bestOrder })
        }
    }
    return { positions, results, placements }
}
