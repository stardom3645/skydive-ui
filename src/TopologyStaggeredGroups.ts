import { topologyCardEdge } from './TopologyEdgePresentation'
import { topologyCurveSamples, topologySegmentHitsBounds } from './TopologyLabelConnection'
import type { FieldBounds, FieldLayoutNode, FieldPoint, TopologyFieldPlan } from './TopologyFieldLayout'
import type { FieldOrderRelation } from './TopologyFieldOrder'

export interface StaggeredMetrics {
    width: number; height: number; crossings: number; overlaps: number; iconHits: number; labelHits: number
    groupPasses: number; groupPassLength: number; edgeLength: number
}
export interface StaggeredGroupResult {
    before?: StaggeredMetrics; after?: StaggeredMetrics
    moves: Array<{ id: string; hostID: string; dx: number }>
    evaluated: number; limited: boolean; relationCount: number; pathCount: number
    reason: 'improved' | 'unchanged' | 'no-space' | 'budget'
}
interface Unit extends FieldBounds { id: string; hostID: string; ids: Set<string>; min: number; max: number; weight: number }
interface Curve extends FieldBounds { sourceID: string; targetID: string; points: FieldPoint[]; length: number }
interface InkBox { id: string; icon: FieldBounds; label: FieldBounds; circle: boolean }
const overlap = (a: FieldBounds, b: FieldBounds) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
const bounds = (points: FieldPoint[]): FieldBounds => ({ left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
    top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) })
const cross = (a: FieldPoint, b: FieldPoint, c: FieldPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const intersect = (a: FieldPoint, b: FieldPoint, c: FieldPoint, d: FieldPoint) =>
    cross(a, b, c) * cross(a, b, d) < -1e-5 && cross(c, d, a) * cross(c, d, b) < -1e-5
const hits = (curve: Curve, box: FieldBounds) => overlap(curve, box)
    && curve.points.slice(1).some((p, i) => topologySegmentHitsBounds(curve.points[i], p, { ...box, nodeID: '' }))
const circleHit = (curve: Curve, circle: FieldBounds) => {
    if (!overlap(curve, circle)) return false
    const x = (circle.left + circle.right) / 2, y = (circle.top + circle.bottom) / 2, radius = (circle.right - circle.left) / 2
    return curve.points.slice(1).some((q, i) => {
        const p = curve.points[i], dx = q.x - p.x, dy = q.y - p.y
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1)))
        return Math.hypot(p.x + t * dx - x, p.y + t * dy - y) < radius
    })
}

/** A bounded presentation pass AFTER member ordering. Only complete logical
 * group subtrees translate; no resource name, routing rule or selection enters
 * the decision. Host frames, vertical coordinates and Fit envelope stay fixed. */
export function staggerTopologyGroups(nodes: FieldLayoutNode[], relations: FieldOrderRelation[], base: TopologyFieldPlan): TopologyFieldPlan {
    if (!base.bounds || base.orientation) return base
    const byID = new Map(nodes.map(node => [node.id, node]))
    const hosts = nodes.filter(node => node.type === 'host' && !node.container && base.regions.has(node.id)).sort((a, b) => a.id.localeCompare(b.id))
    const containers = nodes.filter(node => node.container)
    const units: Unit[] = []
    for (const host of hosts) {
        const frame = base.regions.get(host.id)!, members = new Set(frame.nodeIDs)
        const groups = containers.filter(node => members.has(node.id))
        for (const node of groups) {
            // Nested containers travel with their outer group, never twice.
            if (groups.some(parent => parent.id !== node.id && base.regions.get(parent.id)?.nodeIDs.includes(node.id))) continue
            const p = base.positions.get(node.id)!, area = base.regions.get(node.id)
            const rect = area || { left: p.x - node.width / 2, right: p.x + node.width / 2, top: p.y - node.height / 2, bottom: p.y + node.height / 2 }
            const ids = new Set([node.id, ...(area?.nodeIDs || [])])
            if ([...ids].some(id => id !== node.id && !members.has(id))) continue
            units.push({ ...rect, id: node.id, hostID: host.id, ids, weight: node.weight,
                min: frame.left + 24 - rect.left, max: frame.right - 24 - rect.right })
        }
    }
    units.sort((a, b) => a.weight - b.weight || a.hostID.localeCompare(b.hostID) || a.id.localeCompare(b.id))
    // Duplicate collected edges keep their evidence/IDs. Identical projected
    // paths count once for geometry, as they do when drawn on the same pixels.
    const unique = new Map<string, FieldOrderRelation>()
    relations.filter(edge => ['physical', 'virtual'].includes(edge.kind) && byID.has(edge.sourceID) && byID.has(edge.targetID)
        && edge.sourceID !== edge.targetID).sort((a, b) => a.id.localeCompare(b.id)).forEach(edge => {
        const key = JSON.stringify([[edge.sourceID, edge.targetID].sort(), edge.kind])
        if (!unique.has(key)) unique.set(key, edge)
    })
    const edges = [...unique.values()], positions = new Map([...base.positions].map(([id, p]) => [id, { ...p }]))
    const eligible = units.filter(unit => unit.max - unit.min >= 32)
    const skipped: StaggeredGroupResult = { moves: [], evaluated: 0, limited: true,
        relationCount: relations.length, pathCount: edges.length, reason: 'budget' }
    if (edges.length > 1024 || nodes.length > 2000 || eligible.length > 32) return { ...base, staggered: skipped }
    const offsets = new Map(units.map(unit => [unit.id, 0]))
    const parentGroup = new Map<string, string>()
    units.forEach(unit => unit.ids.forEach(id => parentGroup.set(id, unit.id)))
    const shifted = (unit: Unit): FieldBounds => ({ left: unit.left + offsets.get(unit.id)!, right: unit.right + offsets.get(unit.id)!, top: unit.top, bottom: unit.bottom })
    let work = 0, evaluated = 0, limited = false
    const budget = 24000000, tick = () => ++work <= budget
    const curveCache = new Map<string, Curve>()
    const boxCache = new Map<string, InkBox>()
    const hitCache = new WeakMap<Curve, WeakMap<InkBox, { icon: boolean; label: boolean }>>()
    const pairCache = new WeakMap<Curve, WeakMap<Curve, { crossed: boolean; near: boolean }>>()
    const curve = (edge: FieldOrderRelation): Curve => {
        const terminal = (id: string) => {
            const p = positions.get(id)!, node = byID.get(id)!, port = node.port || { width: 76, height: 76, offsetY: -26 }
            return { x: p.x, y: p.y + port.offsetY, width: port.width, height: port.height }
        }
        const a = terminal(edge.sourceID), b = terminal(edge.targetID), key = JSON.stringify([edge.sourceID, edge.targetID, a, b])
        const cached = curveCache.get(key)
        if (cached) return cached
        // The same incumbent Bézier as the canvas; sampling evaluates it and
        // never generates an alternate route or a corridor.
        const points = topologyCurveSamples(topologyCardEdge(a, b)).filter((_, i) => i % 2 === 0)
        const result = { ...bounds(points), sourceID: edge.sourceID, targetID: edge.targetID, points,
            length: points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0) }
        curveCache.set(key, result); return result
    }
    const metric = (): StaggeredMetrics | undefined => {
        if (++evaluated > 96) return
        const result: StaggeredMetrics = { width: base.bounds!.right - base.bounds!.left, height: base.bounds!.bottom - base.bounds!.top,
            crossings: 0, overlaps: 0, iconHits: 0, labelHits: 0, groupPasses: 0, groupPassLength: 0, edgeLength: 0 }
        const boxes = nodes.map(node => {
            const p = positions.get(node.id)!, port = node.port || { width: 76, height: 76, offsetY: -26 }
            const owner = parentGroup.get(node.id), dx = owner ? offsets.get(owner)! : 0, frame = base.regions.get(node.id)
            const key = JSON.stringify([node.id, p, dx]), cached = boxCache.get(key)
            if (cached) return cached
            const icon = node.container && node.expanded && frame
                ? { left: frame.left + dx + 18, right: frame.left + dx + 58, top: frame.top + 8, bottom: frame.top + 48 }
                : { left: p.x - port.width / 2, right: p.x + port.width / 2, top: p.y + port.offsetY - port.height / 2, bottom: p.y + port.offsetY + port.height / 2 }
            const label = node.container && node.expanded && frame
                ? { left: frame.left + dx + 65, right: Math.min(frame.right + dx - 12, frame.left + dx + 420), top: frame.top + 6, bottom: frame.top + 50 }
                : { left: p.x - (node.label?.width || node.width - 16) / 2, right: p.x + (node.label?.width || node.width - 16) / 2,
                    top: icon.bottom + 4, bottom: icon.bottom + 4 + (node.label?.height || 60) }
            const box = { id: node.id, icon, label, circle: !node.container }
            boxCache.set(key, box); return box
        })
        const curves = edges.map(curve)
        for (let i = 0; i < curves.length; i++) {
            const line = curves[i]; result.edgeLength += line.length
            let cachedHits = hitCache.get(line)
            if (!cachedHits) { cachedHits = new WeakMap(); hitCache.set(line, cachedHits) }
            for (const box of boxes) {
                if (box.id === line.sourceID || box.id === line.targetID) continue
                if (!overlap(line, box.icon) && !overlap(line, box.label)) continue
                let collision = cachedHits.get(box)
                if (!collision) {
                    if (!tick()) return
                    collision = { icon: box.circle ? circleHit(line, box.icon) : hits(line, box.icon), label: hits(line, box.label) }
                    cachedHits.set(box, collision)
                }
                if (collision.icon) result.iconHits++
                if (collision.label) result.labelHits++
            }
            for (const unit of units) {
                if (!base.regions.has(unit.id) || unit.ids.has(line.sourceID) || unit.ids.has(line.targetID)) continue
                const rect = shifted(unit), inside = { left: rect.left + 12, right: rect.right - 12, top: rect.top + 12, bottom: rect.bottom - 12 }
                if (!overlap(line, inside)) continue
                if (!tick()) return
                if (!hits(line, inside)) continue
                result.groupPasses++
                line.points.slice(1).forEach((p, j) => { const a = line.points[j], x = (p.x + a.x) / 2, y = (p.y + a.y) / 2
                    if (x > inside.left && x < inside.right && y > inside.top && y < inside.bottom) result.groupPassLength += Math.hypot(p.x - a.x, p.y - a.y) })
            }
            for (let j = 0; j < i; j++) {
                const other = curves[j]
                if (line.right + 8 < other.left || other.right + 8 < line.left || line.bottom + 8 < other.top || other.bottom + 8 < line.top) continue
                let pairs = pairCache.get(line)
                if (!pairs) { pairs = new WeakMap(); pairCache.set(line, pairs) }
                const cached = pairs.get(other)
                if (cached) { if (cached.crossed) result.crossings++; if (cached.near) result.overlaps++; continue }
                const shared = [line.sourceID, line.targetID].filter(id => id === other.sourceID || id === other.targetID)
                let crossed = false, nearLength = 0
                for (let a = 1; a < line.points.length; a++) {
                    const p = line.points[a - 1], q = line.points[a], ux = q.x - p.x, uy = q.y - p.y, size = Math.hypot(ux, uy)
                    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
                    // A shared terminal is expected. A sustained coincident
                    // run well beyond that joint is visual overlap, not zero
                    // crossings/a reason to favor the centered arrangement.
                    const joint = shared.some(id => { const n = positions.get(id)!; return Math.hypot(mid.x - n.x, mid.y - n.y) < 96 })
                    if (joint && shared.length) continue
                    let near = false
                    for (let b = 1; b < other.points.length; b++) {
                        if (!tick()) return
                        const r = other.points[b - 1], s = other.points[b], vx = s.x - r.x, vy = s.y - r.y, length = Math.hypot(vx, vy)
                        if (!shared.length && intersect(p, q, r, s)) crossed = true
                        if (joint || !size || !length || Math.abs(ux * vx + uy * vy) / (size * length) < .97) continue
                        const t = Math.max(0, Math.min(1, ((mid.x - r.x) * vx + (mid.y - r.y) * vy) / (length * length)))
                        if (Math.hypot(mid.x - r.x - t * vx, mid.y - r.y - t * vy) < 8) near = true
                    }
                    if (near) nearLength += size
                    if (nearLength >= 64 && (crossed || shared.length)) break
                }
                if (crossed) result.crossings++
                if (nearLength >= 64) result.overlaps++
                pairs.set(other, { crossed, near: nearLength >= 64 })
            }
        }
        return result
    }
    const before = metric()
    if (!before) return { ...base, staggered: { ...skipped, evaluated } }
    let best = before
    const cost = (m: StaggeredMetrics) => m.iconHits * 300 + m.labelHits * 100 + m.crossings * 30 + m.overlaps * 60
        + m.groupPasses * 16 + m.groupPassLength / 128 + m.edgeLength / Math.max(1, before.edgeLength) * 40
    const valid = (unit: Unit, delta: number) => {
        const rect = { left: unit.left + delta, right: unit.right + delta, top: unit.top, bottom: unit.bottom }
        if (delta < unit.min - .001 || delta > unit.max + .001) return false
        // Distinct groups and ungrouped nodes cannot be crossed by an enclosure.
        for (const other of units) if (other.id !== unit.id && overlap(rect, shifted(other))) return false
        for (const node of nodes) {
            if (unit.ids.has(node.id) || parentGroup.has(node.id) || node.id === unit.hostID || node.container) continue
            const p = positions.get(node.id)!, box = { left: p.x - node.width / 2, right: p.x + node.width / 2, top: p.y - node.height / 2, bottom: p.y + node.height / 2 }
            if (overlap(rect, box)) return false
        }
        return true
    }
    const translate = (unit: Unit, value: number) => {
        const dx = value - offsets.get(unit.id)!
        unit.ids.forEach(id => { const p = positions.get(id)!; positions.set(id, { x: p.x + dx, y: p.y }) })
        offsets.set(unit.id, value)
    }
    if (edges.length <= 1024 && nodes.length <= 2000 && eligible.length <= 32) {
        for (const pass of [eligible, [...eligible].reverse()]) for (const unit of pass) {
            if (limited) break
            const current = offsets.get(unit.id)!, anchors: number[] = []
            edges.forEach(edge => {
                const a = unit.ids.has(edge.sourceID), b = unit.ids.has(edge.targetID)
                if (a === b) return
                anchors.push(positions.get(a ? edge.targetID : edge.sourceID)!.x - positions.get(a ? edge.sourceID : edge.targetID)!.x + current)
            })
            anchors.sort((a, b) => a - b)
            const median = anchors.length ? anchors[Math.floor(anchors.length / 2)] : current
            const candidates = [...new Set([current, 0, unit.min, unit.max, unit.min / 2, unit.max / 2, unit.min / 4, unit.max / 4, median,
                (median + current) / 2].map(value => Math.round(Math.max(unit.min, Math.min(unit.max, value)) * 1000) / 1000))]
                .sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b)
            let winner = current, score = best
            for (const delta of candidates) {
                if (Math.abs(delta - current) < .01 || !valid(unit, delta)) continue
                translate(unit, delta)
                const result = metric()
                translate(unit, current)
                if (!result) { limited = true; break }
                // Do not buy a lower combined score by introducing extra icon/
                // name hits, worse combined crossing/overlap congestion, or
                // excessive added edge distance. Both counts remain visible.
                if (result.iconHits > before.iconHits || result.labelHits > before.labelHits || result.overlaps > before.overlaps
                    || result.crossings + result.overlaps * 2 > before.crossings + before.overlaps * 2
                    || result.groupPasses > before.groupPasses || result.edgeLength > before.edgeLength * 1.12) continue
                if (cost(result) < cost(score) - Math.max(2, cost(before) * .005)) { winner = delta; score = result }
            }
            if (winner !== current) { translate(unit, winner); best = score }
        }
    } else limited = true
    const moved = units.filter(unit => Math.abs(offsets.get(unit.id)!) > .01)
    // A measurable visual reduction is required, not simply a different x.
    const improved = moved.length > 0 && (best.iconHits < before.iconHits || best.labelHits < before.labelHits
        || best.crossings < before.crossings || best.overlaps < before.overlaps || best.groupPasses < before.groupPasses
        || best.groupPassLength < before.groupPassLength * .95 && before.groupPassLength - best.groupPassLength >= 48)
    const result: StaggeredGroupResult = { before, after: improved ? best : before, evaluated, limited,
        relationCount: relations.length, pathCount: edges.length,
        moves: improved ? moved.map(unit => ({ id: unit.id, hostID: unit.hostID, dx: offsets.get(unit.id)! })) : [],
        reason: improved ? 'improved' : limited ? 'budget' : !eligible.length ? 'no-space' : 'unchanged' }
    if (!improved) return { ...base, staggered: result }
    const regions = new Map([...base.regions].map(([id, region]) => {
        const unit = parentGroup.get(id), dx = unit ? offsets.get(unit)! : 0
        return [id, { ...region, nodeIDs: [...region.nodeIDs], left: region.left + dx, right: region.right + dx }]
    }))
    return { ...base, positions, regions, staggered: result }
}
