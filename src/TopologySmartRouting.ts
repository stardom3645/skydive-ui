import { topologyFieldConnection } from './TopologyFieldLayout'
import { topologyCurveControlPoints, topologyCurveSamples, topologyCurveTextHits, topologyRoundedOrthogonalPath, topologySampledTextHits, topologySegmentHitsBounds, TopologyLabelEndpoint, TopologyLabelTerminal, TopologyTextBounds } from './TopologyLabelConnection'
import { topologyTokens } from './design-system/TopologyTokens'
import { topologyAvoidNodeInk, topologyAvoidObjectInk, topologyFlattenedCurve, topologyRouteInkHits, TopologyRouteIcon } from './TopologyNodeAvoidance'
import { topologyCommonAnchorPaths, TopologyAnchorEdge } from './TopologyCommonAnchors'

import { topologySeparateEdges, TopologySeparationEdge } from './TopologyEdgeSeparation'

export type TopologyPortSide = 'top' | 'bottom' | 'left' | 'right'
type Bounds = { left: number; right: number; top: number; bottom: number }
export interface TopologyRoutingBoundary extends Bounds { id: string }
export interface TopologyRoutingReference { id: string; sourceID: string; targetID: string; path: string }
export interface TopologyRoutingContext {
    nodes: TopologyLabelEndpoint[]; labels: TopologyTextBounds[]; boundaries: TopologyRoutingBoundary[]
    references: TopologyRoutingReference[]
    routeIcons?: TopologyRouteIcon[]
    routeLabels?: TopologyTextBounds[]
    badges?: TopologyTextBounds[]
}
export interface TopologyRoutingOptions {
    id?: string; sourcePorts?: TopologyPortSide[]; targetPorts?: TopologyPortSide[]
    natural?: boolean
    sourceBend?: number; targetBend?: number
    sourceBow?: number; targetBow?: number
    sourceIngressOffset?: number; targetIngressOffset?: number
    /** Collected member IDs verified by the summary renderer. */
    memberIDs?: string[]
}
const directions: Record<TopologyPortSide, { x: number; y: number }> = {
    top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
}
const ink = (node: TopologyLabelEndpoint) => ({ x: node.x, y: node.y + (node.icon ? node.iconOffsetY ?? -28 : 0),
    rx: node.icon ? node.iconRadius ?? 26 : node.width / 2, ry: node.icon ? node.iconRadius ?? 26 : node.height / 2 })

const allSides: TopologyPortSide[] = ['top', 'bottom', 'left', 'right']
const upperFacingPorts: TopologyPortSide[] = ['top', 'left', 'right']

/** An expanded original entering the bottom of a lower icon has to double
 * back. Recover the facing inputs without changing the incumbent router. */
export function topologyExpandedRelationPorts(path: string, source: TopologyLabelEndpoint,
    target: TopologyLabelEndpoint): Pick<TopologyRoutingOptions, 'sourcePorts' | 'targetPorts'> | undefined {
    if (!source.icon || !target.icon) return
    const a = ink(source), b = ink(target)
    if (Math.abs(b.y - a.y) <= a.ry + b.ry) return
    const lowerIsTarget = a.y < b.y
    const lower = lowerIsTarget ? b : a
    const points = topologyCurveSamples(path)
    const port = lowerIsTarget ? points[points.length - 1] : points[0]
    if (!port || Math.abs(port.x - lower.x) > 1 || Math.abs(port.y - lower.y - lower.ry) > 1) return
    return lowerIsTarget ? { targetPorts: upperFacingPorts } : { sourcePorts: upperFacingPorts }
}

/** Reserve the text column in world units. Keep side and upward connections
 * on their existing icon ports, even when that group shows its count. */
export function topologyAggregationBottomAnchor(group: TopologyLabelEndpoint, peer: TopologyLabelEndpoint) {
    const bottom = group.y + topologyTokens.fieldGroup.aggregationAnchorOffset
    const target = ink(peer)
    return target.y - target.ry > bottom && target.y - group.y >= Math.abs(target.x - group.x) ? bottom : undefined
}
export const topologyRepresentativeDirectFirstEnabled = (infrastructure: boolean, development: boolean, search: string) =>
    infrastructure && !(development && new URLSearchParams(search).get('topologyEdgeRouting') === 'legacy')

const lengthOf = (points: ReturnType<typeof topologyCurveSamples>) => {
    return points.slice(1).reduce((length, point, i) => length + Math.hypot(point.x - points[i].x, point.y - points[i].y), 0)
}

type Point = { x: number; y: number }
const { cornerRadius, clearance: routeClearance } = topologyTokens.fieldEdge
// Keep route admission stable when the corner treatment changes.
const corridorRun = 56
const longRun = corridorRun * 12
const paddedObstacle = (box: TopologyTextBounds): TopologyTextBounds => ({
    ...box, left: box.left - routeClearance, right: box.right + routeClearance,
    top: box.top - routeClearance, bottom: box.bottom + routeClearance
})
/** Prefer facing edges for eligible summaries. All other paths use the
 * existing node-aware surface ports and scoring. */
export class TopologySmartRoutingScene {
    private cache = new Map<string, string>()
    private commonAnchors?: { key: string; paths: Map<string, string> }
    private naturalScores = new Map<string, { path: string; hits: number; cost: number; points: Point[] }>()
    private avoided = new WeakMap<object, { path: string; endpoints: ReadonlySet<string>; result: string }>()
    private separated?: { inputs: TopologySeparationEdge[]; result: ReadonlyMap<string, string> }
    private icons: TopologyTextBounds[]
    private canonicalAvoided = new WeakMap<object, { path: string; endpoints: ReadonlySet<string>; result: string }>()
    private separationPorts = new Map<string, boolean>()
    private iconsByID: Map<string, TopologyTextBounds>
    private labelsByID: Map<string, TopologyTextBounds>
    private labels: TopologyTextBounds[]
    private textInk: TopologyTextBounds[]
    private paddedInk = new Map<TopologyTextBounds, TopologyTextBounds>()
    private routeIcons: TopologyRouteIcon[]
    private boundaries: TopologyRoutingBoundary[]
    private staticCaptions: TopologyTextBounds[]
    private statusBadges: TopologyTextBounds[]
    private paintedCaptions = new WeakMap<ReadonlyMap<string, TopologyLabelTerminal>, TopologyTextBounds[]>()
    private objectAvoided = new WeakMap<object, { path: string; endpoints: ReadonlySet<string>; compact: boolean; captions: TopologyTextBounds[]; result: string }>()
    constructor(context: TopologyRoutingContext, private directFirst = false) {
        this.icons = context.nodes.filter(node => node.icon).map(node => {
            const { x, y, rx, ry } = ink(node)
            return { nodeID: node.id, left: x - rx, right: x + rx, top: y - ry, bottom: y + ry }
        })
        this.iconsByID = new Map(this.icons.map(icon => [icon.nodeID, icon]))
        this.labels = context.labels
        const routeLabels = context.routeLabels ?? this.labels
        this.textInk = context.badges?.length ? [...routeLabels, ...context.badges] : routeLabels
        if (this.directFirst) for (const box of [...this.icons, ...this.textInk]) this.paddedInk.set(box, paddedObstacle(box))
        this.labelsByID = new Map(routeLabels.map(label => [label.nodeID, label]))
        this.routeIcons = context.routeIcons || []
        this.boundaries = context.boundaries
        this.staticCaptions = routeLabels
        this.statusBadges = context.badges ?? []
    }

    avoidNodeInk(path: string, endpoints: ReadonlySet<string>, relationState: object, canonical = false): string {
        // One result per live relation in this laid-out scene. Replaced
        // relations and temporary summaries can be collected independently.
        const cache = canonical ? this.canonicalAvoided : this.avoided
        const prior = cache.get(relationState)
        if (prior?.path === path && prior.endpoints.size === endpoints.size
            && [...endpoints].every(id => prior.endpoints.has(id))) return prior.result
        const result = topologyAvoidNodeInk(path, this.routeIcons, endpoints, this.labels, this.boundaries)
        cache.set(relationState, { path, endpoints, result })
        return result
    }

    avoidObjectInk(path: string, endpoints: ReadonlySet<string>, relationState: object,
        terminals?: ReadonlyMap<string, TopologyLabelTerminal>, compact = false): string {
        let captions = this.textInk
        if (terminals) {
            let painted = this.paintedCaptions.get(terminals)
            if (!painted) {
                painted = []
                for (const box of this.staticCaptions) {
                    const terminal = terminals.get(box.nodeID)
                    if (!terminal) painted.push(box)
                    else if (terminal.labelVisible !== false) painted.push(terminal.label)
                }
                for (const badge of this.statusBadges) {
                    if (!terminals.get(badge.nodeID)?.surroundingInk) painted.push(badge)
                }
                for (const terminal of terminals.values()) {
                    if (terminal.surroundingInk) painted.push(...terminal.surroundingInk)
                }
                this.paintedCaptions.set(terminals, painted)
            }
            captions = painted
        }
        const prior = this.objectAvoided.get(relationState)
        if (prior?.path === path && prior.captions === captions && prior.compact === compact
            && endpoints.size === prior.endpoints.size && [...endpoints].every(id => prior.endpoints.has(id))) return prior.result
        const result = topologyAvoidObjectInk(path, this.routeIcons, endpoints, captions, this.boundaries, compact)
        this.objectAvoided.set(relationState, { path, endpoints, compact, captions, result })
        return result
    }

    fanoutInk() {
        return { icons: this.routeIcons, labels: this.labels, branchLabels: this.textInk }
    }
    reservedCaption(id: string): TopologyTextBounds | undefined {
        return this.labelsByID.get(id)
    }
    canSeparatePorts(path: string, sourceID: string, targetID: string): boolean {
        const key = JSON.stringify([path, sourceID, targetID])
        const prior = this.separationPorts.get(key)
        if (prior !== undefined) return prior
        const points = topologyCurveControlPoints(path)
        if (points.length < 4) return false
        const first = points[0], last = points[points.length - 1]
        const stable = ([[first, last, sourceID], [last, first, targetID]] as const).every(([port, other, id]) => {
            const icon = this.iconsByID.get(id)
            if (!icon) return true
            const p = port, q = other
            const centerX = (icon.left + icon.right) / 2, centerY = (icon.top + icon.bottom) / 2
            const caption = this.labelsByID.get(id)
            return p.y < centerY + (centerY - icon.top) / 2
                && !(Math.abs(p.y - centerY) <= 1 && p.x !== centerX && caption
                    && q.y > caption.bottom && topologyCurveTextHits(path, [caption]).length)
        })
        this.separationPorts.set(key, stable)
        return stable
    }

    separateEdges(inputs: TopologySeparationEdge[]): ReadonlyMap<string, string> {
        const prior = this.separated
        if (prior?.inputs.length === inputs.length && inputs.every((edge, index) => {
            const old = prior.inputs[index]
            return edge.id === old.id && edge.path === old.path && edge.eligible === old.eligible
                && edge.curved === old.curved && edge.simplify === old.simplify && edge.ingress === old.ingress
                && edge.badge === old.badge && edge.endpoints.size === old.endpoints.size
                && [...edge.endpoints].every(id => old.endpoints.has(id))
        })) return prior.result
        const result = inputs.some(edge => edge.eligible || edge.simplify)
            ? topologySeparateEdges(inputs, this.routeIcons, this.textInk, this.boundaries) : new Map<string, string>()
        this.separated = { inputs, result }
        return result
    }

    private scoreNaturalPath(path: string, source: TopologyLabelEndpoint, target: TopologyLabelEndpoint) {
        const points = topologyFlattenedCurve(path)
        const ends = new Set([source.id, target.id])
        const bounds = { left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
            top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) }
        const nearby = (box: Bounds) => box.left <= bounds.right && box.right >= bounds.left
            && box.top <= bounds.bottom && box.bottom >= bounds.top
        const icons = this.routeIcons.filter(box => !ends.has(box.nodeID) && nearby(box))
        const captions = this.textInk.filter(box => !ends.has(box.nodeID) && nearby(box))
        return { hits: topologySampledTextHits(points, captions).length + icons.filter(icon => topologyRouteInkHits(points, icon)).length * 2,
            cost: lengthOf(points) + Math.max(0, topologyCurveControlPoints(path).length - 4) * 8 }
    }

    private surfacePort(n: ReturnType<typeof ink>, side: TopologyPortSide, node: TopologyLabelEndpoint,
        toward: ReturnType<typeof ink>, natural?: boolean): Point {
        if (side === 'top' && node.groupIngress) return { ...node.groupIngress }
        if (side === 'bottom' && natural && node.icon) {
            const caption = this.labelsByID.get(node.id)
            return { x: node.x, y: Math.max(node.bottomAnchorY ?? n.y + n.ry, caption ? caption.bottom + 7 : n.y + n.ry) }
        }
        if (side === 'bottom' && node.bottomAnchorY !== undefined) return { x: node.x, y: node.bottomAnchorY }
        const p = { x: n.x + directions[side].x * n.rx, y: n.y + directions[side].y * n.ry }
        if (!node.icon) {
            // Enclosures attach on the face near the peer.
            if (side === 'top' || side === 'bottom') p.x = Math.max(n.x - n.rx + Math.min(20, n.rx / 2), Math.min(n.x + n.rx - Math.min(20, n.rx / 2), toward.x))
            else p.y = Math.max(n.y - n.ry + Math.min(20, n.ry / 2), Math.min(n.y + n.ry - Math.min(20, n.ry / 2), toward.y))
        }
        return p
    }

    private clearAxisPath(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, options: TopologyRoutingOptions) {
        if (!options.natural || !source.icon || !target.icon || source.groupIngress || target.groupIngress) return
        const a = ink(source), b = ink(target)
        const dx = b.x - a.x, dy = b.y - a.y
        const axis = dx === 0 ? 'y' : dy === 0 ? 'x' : undefined
        if (!axis || a[axis] === b[axis]) return
        const forward = b[axis] > a[axis]
        const [from, to]: [TopologyPortSide, TopologyPortSide] = axis === 'y' ? (forward ? ['bottom', 'top'] : ['top', 'bottom'])
            : (forward ? ['right', 'left'] : ['left', 'right'])
        if (options.sourcePorts && !options.sourcePorts.includes(from) || options.targetPorts && !options.targetPorts.includes(to)) return
        const p = this.surfacePort(a, from, source, b, true), q = this.surfacePort(b, to, target, a, true)
        if ((q[axis] - p[axis]) * (forward ? 1 : -1) <= 0) return
        const clearance = 2, points = [p, q]
        const distinct = (box: TopologyTextBounds) => box.nodeID !== source.id && box.nodeID !== target.id
        const withinClearance = (box: TopologyTextBounds) => topologySegmentHitsBounds(p, q, { ...box,
            left: box.left - clearance, right: box.right + clearance, top: box.top - clearance, bottom: box.bottom + clearance })
        if (this.textInk.some(withinClearance) || (this.routeIcons.length
            ? this.routeIcons.some(box => distinct(box) && topologyRouteInkHits(points, box, clearance))
            : this.icons.some(box => distinct(box) && withinClearance(box)))) return
        // Keep the cubic representation used by clipping and stroke hit tests.
        return topologyRoundedOrthogonalPath(points, cornerRadius)
    }

    planCommonAnchors(edges: TopologyAnchorEdge[]): Map<string, string> {
        const ordered = edges.slice().sort((a, b) => a.id.localeCompare(b.id))
        const key = JSON.stringify(ordered.map(({ id, source, target, options }) => [id, source.id, target.id,
            source.bottomAnchorY, target.bottomAnchorY, source.groupIngress, target.groupIngress, options.sourcePorts, options.targetPorts]))
        if (this.commonAnchors?.key !== key) {
            const direct = new Map<string, string>()
            const remaining = ordered.filter(({ id, source, target, options }) => {
                const path = this.clearAxisPath(source, target, options)
                if (!path) return true
                direct.set(id, path)
                return false
            })
            // A clear facing port is already final. Optional cohorts may
            // coordinate the other paths without changing this departure.
            const paths = topologyCommonAnchorPaths(remaining, (edge, options) => {
                const path = this.route(edge.source, edge.target, options)
                const cacheKey = JSON.stringify([edge.source.id, edge.target.id, path])
                let assessment = this.naturalScores.get(cacheKey)
                if (!assessment) {
                    assessment = { path, ...this.scoreNaturalPath(path, edge.source, edge.target), points: topologyCurveSamples(path) }
                    this.naturalScores.set(cacheKey, assessment)
                }
                return assessment
            })
            direct.forEach((path, id) => paths.set(id, path))
            this.commonAnchors = { key, paths }
        }
        return this.commonAnchors.paths
    }

    route(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, options: TopologyRoutingOptions = {}): string {
        const aggregate = this.directFirst && !!options.memberIDs?.length
        const key = JSON.stringify([source, target, options.sourcePorts, options.targetPorts, aggregate, !!options.natural,
            options.sourceBend, options.targetBend, options.sourceBow, options.targetBow, options.sourceIngressOffset, options.targetIngressOffset])
        const cached = this.cache.get(key)
        if (cached !== undefined) return cached
        const straight = this.clearAxisPath(source, target, options)
        if (straight) { this.cache.set(key, straight); return straight }
        const a = ink(source), b = ink(target)
        const sides = (from: typeof a, to: typeof a): TopologyPortSide[] => {
            const dx = to.x - from.x, dy = to.y - from.y
            return Math.abs(dy) >= Math.abs(dx)
                ? [dy >= 0 ? 'bottom' : 'top', dx >= 0 ? 'right' : 'left']
                : [dx >= 0 ? 'right' : 'left', dy >= 0 ? 'bottom' : 'top']
        }
        const port = (n: typeof a, side: TopologyPortSide, node: TopologyLabelEndpoint, toward: typeof a) =>
            this.surfacePort(n, side, node, toward, options.natural)
        const curve = (from: TopologyPortSide, to: TopologyPortSide, handleLimit: number, reach = .32, sharedX?: number) => {
            const p = port(a, from, source, b), q = port(b, to, target, a)
            if (sharedX !== undefined) p.x = q.x = sharedX
            const chord = Math.hypot(q.x - p.x, q.y - p.y)
            const u = directions[from], v = directions[to], handle = Math.max(1, Math.min(handleLimit, chord * reach))
            const begin = options.sourceBend ? Math.max(10, handle + options.sourceBend) : handle
            const end = options.targetBend ? Math.max(10, handle + options.targetBend) : handle
            if (source.groupIngress || target.groupIngress) {
                const reversed = !!source.groupIngress
                const start = reversed ? q : p, join = reversed ? p : q
                const initial = reversed ? v : u, box = reversed ? a : b
                const offset = (reversed ? options.sourceIngressOffset : options.targetIngressOffset) ?? 0
                const drop = join.y - start.y
                const lead = Math.max(1, Math.min(chord * .32, 4 * topologyTokens.fieldEdge.laneGap,
                    drop > 0 ? drop * .55 : Infinity))
                const lane = join.x + offset * Math.min(1, lead / (2 * topologyTokens.fieldEdge.laneGap))
                const gate = { x: lane, y: join.y - lead }
                const reach = reversed ? end : begin
                const points = [start, { x: start.x + initial.x * reach, y: start.y + initial.y * reach }]
                if (drop <= 0) {
                    // A side or upward approach must turn outside the group
                    // before reaching the same top port as downward edges.
                    const side = Math.sign(start.x - box.x) || Math.sign(offset) || 1
                    const outer = box.x + side * (box.rx + routeClearance + Math.abs(offset))
                    const bend = { x: outer, y: gate.y }
                    const elbow = { x: outer, y: join.y + lead }
                    points.push({ x: outer, y: elbow.y + lead }, elbow,
                        { x: outer, y: elbow.y - lead }, { x: outer, y: bend.y + lead / 2 }, bend,
                        { x: outer, y: bend.y - lead / 2 }, gate, join)
                } else if (offset) {
                    const ramp = Math.min(reach, (drop - lead) / 2)
                    points.push({ x: lane, y: gate.y - ramp }, gate,
                        { x: lane, y: gate.y + lead / 3 }, { x: join.x + (lane - join.x) / 3, y: join.y - lead / 3 }, join)
                } else points.push(gate, join)
                if (reversed) points.reverse()
                const point = ({ x, y }: Point) => `${x},${y}`
                let path = `M${point(points[0])}`
                for (let i = 1; i < points.length; i += 3) path += ` C${points.slice(i, i + 3).map(point).join(' ')}`
                return { path, chord }
            }
            return { path: `M${p.x},${p.y} C${p.x + u.x * begin},${p.y + u.y * begin} ${q.x + v.x * end},${q.y + v.y * end} ${q.x},${q.y}`, chord }
        }
        const sideBow = (from: TopologyPortSide, to: TopologyPortSide): string | undefined => {
            if (source.groupIngress || target.groupIngress) return
            const p = port(a, from, source, b), q = port(b, to, target, a)
            const forward = !directions[from].x && !!directions[to].x && options.targetBend !== undefined
            const reverse = !!directions[from].x && !directions[to].x && options.sourceBend !== undefined
            if (!forward && !reverse) return
            const start = forward ? p : q, end = forward ? q : p
            const vertical = directions[forward ? from : to].y, horizontal = directions[forward ? to : from].x
            const height = (end.y - start.y) * vertical
            if (height < 180) return
            const bend = (forward ? options.targetBend : options.sourceBend) ?? 0
            const profile = forward ? options.targetBow : options.sourceBow
            const extent = Math.max(28, 78 + bend)
            const lane = end.x + horizontal * extent
            const y = start.y + vertical * height * (profile ?? .46)
            const reach = Math.min(148, height * .26), midReach = Math.min(160, height * .21)
            const points = [start, { x: start.x, y: start.y + vertical * Math.min(64, height * .14) },
                { x: lane, y: y - vertical * midReach }, { x: lane, y }]
            const exit = profile === undefined ? y : end.y - vertical * Math.min(156, height * .22)
            if (exit !== y) points.push({ x: lane, y: y + (exit - y) / 3 },
                { x: lane, y: y + (exit - y) * 2 / 3 }, { x: lane, y: exit })
            points.push({ x: lane, y: exit + vertical * Math.min(reach, Math.abs(end.y - exit) * .6) },
                { x: end.x + horizontal * extent * .9, y: end.y }, end)
            if (reverse) points.reverse()
            const coordinate = (point: Point) => `${point.x},${point.y}`
            let path = `M${coordinate(points[0])}`
            for (let i = 1; i < points.length; i += 3) path += ` C${points.slice(i, i + 3).map(coordinate).join(' ')}`
            return path
        }
        const near = (box: Bounds) => box.left <= Math.max(a.x + a.rx, b.x + b.rx) + 360
            && box.right >= Math.min(a.x - a.rx, b.x - b.rx) - 360 && box.top <= Math.max(a.y + a.ry, b.y + b.ry) + 360
            && box.bottom >= Math.min(a.y - a.ry, b.y - b.ry) - 360
        if (options.natural) {
            const endpoints = new Set([source.id, target.id])
            const obstacles = this.routeIcons.filter(box => near(box) && !endpoints.has(box.nodeID))
            const captions = this.textInk.filter(box => near(box) && !endpoints.has(box.nodeID))
            const sourcePorts = options.sourcePorts ?? sides(a, b), targetPorts = options.targetPorts ?? sides(b, a)
            let best = '', collisions = Infinity, rank = Infinity
            for (const [i, from] of sourcePorts.entries()) {
                for (const [j, to] of targetPorts.entries()) {
                    const direct = curve(from, to, 200, .4).path
                    let clear = false
                    const bow = sideBow(from, to)
                    const forceBow = bow && (options.sourceBow !== undefined || options.targetBow !== undefined)
                    for (const seed of forceBow ? [bow] : [direct, curve(from, to, 340, .5).path, bow]) {
                        if (!seed) continue
                        const path = topologyAvoidObjectInk(seed, obstacles, endpoints, captions, this.boundaries)
                        const { hits, cost: length } = this.scoreNaturalPath(path, source, target)
                        const cost = length + (i + j) * 34
                        if (hits < collisions || hits === collisions && cost < rank) {
                            best = path; collisions = hits; rank = cost
                        }
                        if (hits === 0 && path === seed) { clear = true; if (!bow) break }
                    }
                    if (i === 0 && j === 0 && clear) break
                }
                // A free departure on the facing side stays shared.
                if (collisions === 0) break
            }
            this.cache.set(key, best)
            return best
        }
        let best = '', distance = Infinity
        for (const from of options.sourcePorts || sides(a, b)) for (const to of options.targetPorts || sides(b, a)) {
            const candidate = curve(from, to, 160)
            if (candidate.chord >= distance) continue
            distance = candidate.chord
            best = candidate.path
        }
        if (!best || source.icon && target.icon && !options.sourcePorts && !options.targetPorts)
            best = topologyFieldConnection(source, target)
        const icons = this.icons.filter(near), labels = this.labels.filter(near)
        const routeLabels = this.textInk === this.labels ? labels : this.textInk.filter(near)
        const isTerminal = (box: TopologyTextBounds) => box.nodeID === source.id || box.nodeID === target.id
        const low = Math.max(a.x - a.rx + Math.min(20, a.rx / 2), b.x - b.rx + Math.min(20, b.rx / 2))
        const high = Math.min(a.x + a.rx - Math.min(20, a.rx / 2), b.x + b.rx - Math.min(20, b.rx / 2))
        const separated = Math.abs(b.y - a.y) - a.ry - b.ry
        // Only aggregated relations between vertically separated, overlapping
        // enclosures have a shared facing edge. Keep the validated node-aware
        // routing for individual resources and mixed endpoints.
        if (aggregate && !source.icon && !target.icon
            && !options.sourcePorts && !options.targetPorts && separated > 0 && low <= high) {
            const from = b.y >= a.y ? 'bottom' : 'top', to = from === 'bottom' ? 'top' : 'bottom'
            const center = Math.max(low, Math.min(high, (a.x + b.x) / 2))
            const direct = curve(from, to, 160, .32, center).path
            const cores = icons.filter(box => !isTerminal(box)).map(box => {
                const dx = (box.right - box.left) * .145, dy = (box.bottom - box.top) * .145
                return { ...box, left: box.left + dx, right: box.right - dx, top: box.top + dy, bottom: box.bottom - dy }
            })
            const obstacles = [...cores, ...routeLabels.filter(box => !isTerminal(box))]
            const blocked = topologyCurveTextHits(direct, obstacles)
            let preferred = blocked.length ? undefined : direct
            if (blocked.length) {
                // Slide by at most two nearby icon widths. Every alternative
                // remains vertical with the same length and endpoint faces.
                const step = Math.min(separated / 4, Math.max(...blocked.map(box => box.right - box.left)) * 1.5)
                for (const offset of [-step, step, -step * 2, step * 2]) {
                    const x = center + offset
                    if (x < low || x > high) continue
                    const candidate = curve(from, to, 160, .32, x).path
                    if (!topologyCurveTextHits(candidate, obstacles).length) {
                        preferred = candidate
                        break
                    }
                }
            }
            if (preferred !== undefined) {
                this.cache.set(key, preferred)
                return preferred
            }
        }
        const iconCost = (crossed: TopologyTextBounds[], checkTerminals = false) => {
            // Cardinal candidates depart outward, so a later hit on a
            // terminal would actually re-enter its body.
            if (checkTerminals && crossed.some(isTerminal)) return Infinity
            return crossed.filter(box => !isTerminal(box)).length * 8
        }
        const basePoints = topologyCurveSamples(best)
        const baseIconCost = iconCost(topologySampledTextHits(basePoints, icons))
        let cost = baseIconCost + topologySampledTextHits(basePoints, labels).length
        if (this.directFirst) {
            const blocked = baseIconCost > 0 || (routeLabels === labels ? cost > 0 : topologySampledTextHits(basePoints, routeLabels).length > 0)
            const obstacles = [...icons.filter(box => !isTerminal(box)), ...routeLabels].map(box => {
                const headerAtPort = box.nodeID === source.id && !source.icon || box.nodeID === target.id && !target.icon
                return headerAtPort ? box : this.paddedInk.get(box)!
            })
            const first = basePoints[0], last = basePoints[basePoints.length - 1]
            const backtracks = basePoints.some(p => p.x < Math.min(first.x, last.x) - cornerRadius
                || p.x > Math.max(first.x, last.x) + cornerRadius || p.y < Math.min(first.y, last.y) - cornerRadius
                || p.y > Math.max(first.y, last.y) + cornerRadius)
            const baseLength = lengthOf(basePoints)
            const lengthLimit = baseLength * (distance >= longRun ? 1.26 : 1.17) + 24
            let corridor: string | undefined, corridorCost = Infinity
            const consider = (points: Point[], length: number, limit = lengthLimit) => {
                const bends = points.length - 2
                const lowerBound = length - bends * cornerRadius * (2 - Math.PI / 2)
                if (lowerBound > limit || lowerBound + 12 * bends >= corridorCost) return
                // Reject blocked lanes quickly, then check the rounded bend
                // as it cuts across the inside corner.
                if (points.slice(1).some((p, i) =>
                    obstacles.some(box => topologySegmentHitsBounds(points[i], p, box)))) return
                const path = topologyRoundedOrthogonalPath(points, cornerRadius)
                const samples = topologyCurveSamples(path)
                const actualLength = lengthOf(samples)
                const rank = actualLength + 12 * bends
                if (actualLength > limit || rank >= corridorCost || topologySampledTextHits(samples, obstacles).length) return
                corridor = path
                corridorCost = rank
            }
            const targetSides = options.targetPorts || sides(b, a)
            const targetDirection = directions[targetSides[1] ?? targetSides[0]]
            // An expanded enclosure needs its original face to fan out to
            // members. The far-side entry is for individual icon ports.
            const farSide = source.icon && target.icon && !options.targetPorts && blocked && distance >= longRun
                ? allSides.find(side => directions[side].x === -targetDirection.x && directions[side].y === -targetDirection.y)
                : undefined
            for (const from of options.sourcePorts || sides(a, b)) for (const to of farSide ? [...targetSides, farSide] : targetSides) {
                const p = port(a, from, source, b), q = port(b, to, target, a)
                const caption = this.labelsByID.get(source.id)
                if (from === 'bottom' && source.icon && caption) p.y = Math.max(p.y, caption.bottom + routeClearance + 1)
                const targetCaption = this.labelsByID.get(target.id)
                if (to === 'bottom' && target.icon && targetCaption) q.y = Math.max(q.y, targetCaption.bottom + routeClearance + 1)
                const dx = q.x - p.x, dy = q.y - p.y
                const vertical = !directions[from].x, sameAxis = vertical === !directions[to].x
                if (directions[from].x * dx + directions[from].y * dy <= 0
                    || (to === farSide ? corridor || sameAxis : directions[to].x * dx + directions[to].y * dy >= 0)) continue
                const length = Math.abs(dx) + Math.abs(dy)
                const along = (point: Point) => vertical ? point.y : point.x
                const across = (point: Point) => vertical ? point.x : point.y
                const point = (along: number, across: number) => vertical ? { x: across, y: along } : { x: along, y: across }
                const start = along(p), end = along(q), mid = (start + end) / 2
                if (!sameAxis) {
                    if (to !== farSide && (blocked || backtracks || distance >= longRun) && Math.min(Math.abs(dx), Math.abs(dy)) >= corridorRun)
                        consider([p, point(end, across(p)), q], length)
                    if (!corridor && blocked && distance >= longRun) {
                        // A side port can be reached along the last row
                        // without moving it to the top of the object.
                        const direction = Math.sign(end - start)
                        const side = vertical ? directions[to].x : directions[to].y
                        const blockers = obstacles.filter(box => topologySegmentHitsBounds(p, point(end, across(p)), box))
                        const before = (box: Bounds) => direction > 0
                            ? vertical ? box.top : box.left : vertical ? box.bottom : box.right
                        const edge = (box: Bounds) => side > 0
                            ? vertical ? box.right : box.bottom : vertical ? box.left : box.top
                        const lastClear = Math.min(Math.abs(end - start) - corridorRun, ...blockers.map(box => (before(box) - start) * direction))
                        if (lastClear >= corridorRun) {
                            const outer = Math.max(across(q) * side, across(p) * side, ...blockers.map(box => edge(box) * side))
                            const entry = start + direction * (lastClear - cornerRadius)
                            const inner = across(q) * side + cornerRadius * 2
                            const lanes = [outer + cornerRadius + 1, outer + corridorRun]
                            if (to === farSide) {
                                // Try the nearest open side of the destination
                                // columns before falling back to a diagonal.
                                const clearance = obstacles.filter(box => (vertical ? box.bottom : box.right) > Math.min(entry, end)
                                    && (vertical ? box.top : box.left) < Math.max(entry, end))
                                    .map(box => edge(box) * side + cornerRadius + 1)
                                    .filter(lane => lane >= inner && lane <= inner + corridorRun * 5)
                                lanes.push(...[...new Set(clearance)].sort((a, b) => a - b).slice(0, 8))
                            }
                            const limit = to === farSide ? length + corridorRun * 8 : baseLength * 1.5 + 60
                            for (const offset of lanes) {
                                const lane = offset * side
                                consider([p, point(entry, across(p)), point(entry, lane), point(end, lane), q],
                                    Math.abs(end - start) + Math.abs(lane - across(p)) + Math.abs(lane - across(q)), limit)
                            }
                        }
                    }
                    continue
                }
                const run = vertical ? Math.abs(dy) : Math.abs(dx)
                const sideways = vertical ? Math.abs(dx) : Math.abs(dy)
                // Short diagonals and centered facing anchors read better
                // with their original curve (or already straight line).
                if (run < corridorRun * 2 || !blocked && !backtracks && distance < longRun && run < sideways * 2) continue
                const turn = (track: number) =>
                    consider([p, point(track, across(p)), point(track, across(q)), q], length)
                if (sideways >= corridorRun) for (const fraction of [.5, .32, .68]) {
                    turn(start + (end - start) * fraction)
                }
                // Fixed fractional tracks miss narrow passages between rows.
                // Try the closest clearances to mid on both sides, including
                // room for the corner to round inside the turn.
                if (!corridor && sideways >= corridorRun && (blocked || distance >= longRun)) {
                    const from = Math.min(across(p), across(q)), to = Math.max(across(p), across(q))
                    const tracks = new Set<number>()
                    for (const box of obstacles) {
                        if ((vertical ? box.right : box.bottom) < from || (vertical ? box.left : box.top) > to) continue
                        tracks.add((vertical ? box.top : box.left) - cornerRadius - 1)
                        tracks.add((vertical ? box.bottom : box.right) + cornerRadius + 1)
                    }
                    const sorted = [...tracks].filter(track => track > Math.min(start, end) + corridorRun
                        && track < Math.max(start, end) - corridorRun).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b)
                    for (const track of sorted.slice(0, 6)) turn(track)
                }
                if (!blocked || corridor) continue
                // If both facing legs are blocked, try the two sides
                // of the occupied span as one short bypass.
                const blockers = obstacles.filter(box => topologySegmentHitsBounds(p, q, box)
                    || topologySegmentHitsBounds(p, point(mid, across(p)), box)
                    || topologySegmentHitsBounds(point(mid, across(q)), q, box))
                if (!blockers.length) continue
                const lo = Math.min(...blockers.map(box => vertical ? box.top : box.left))
                const hi = Math.max(...blockers.map(box => vertical ? box.bottom : box.right))
                const forward = along(p) < along(q), margin = corridorRun / 2
                const entry = forward ? lo - margin : hi + margin, exit = forward ? hi + margin : lo - margin
                if (Math.min(entry, exit) <= Math.min(along(p), along(q)) + margin
                    || Math.max(entry, exit) >= Math.max(along(p), along(q)) - margin) continue
                const lanes = [Math.min(across(p) - margin, across(q) - margin, ...blockers.map(box => vertical ? box.left : box.top)) - 2,
                    Math.max(across(p) + margin, across(q) + margin, ...blockers.map(box => vertical ? box.right : box.bottom)) + 2]
                for (const lane of lanes) {
                    consider([p, point(entry, across(p)), point(entry, lane), point(exit, lane), point(exit, across(q)), q],
                        run + Math.abs(lane - across(p)) + Math.abs(lane - across(q)), baseLength * 1.65 + 60)
                }
            }
            if (corridor) {
                this.cache.set(key, corridor)
                return corridor
            }
        }
        if (cost) {
            let length = lengthOf(basePoints)
            const lengthLimit = length * 1.15 + 48
            for (const from of options.sourcePorts || allSides) for (const to of options.targetPorts || allSides) {
                for (const handle of [160, 360]) {
                    const candidate = curve(from, to, handle, .45).path
                    const points = topologyCurveSamples(candidate)
                    const nextCost = iconCost(topologySampledTextHits(points, icons), true) + topologySampledTextHits(points, labels).length
                    if (nextCost > cost) continue
                    const nextLength = lengthOf(points)
                    if (nextLength > lengthLimit || nextCost === cost && nextLength >= length) continue
                    cost = nextCost; length = nextLength; best = candidate
                }
            }
        }
        this.cache.set(key, best)
        return best
    }
}
