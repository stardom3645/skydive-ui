import { topologyBundleMembers, topologyBundleBranchPath, BundleBranch, BundleEnd, BundleOriginal } from './TopologyEdgeBundle'
import type { FieldBounds, FieldFanoutPadding, FieldLayoutNode, FieldPoint, TopologyFieldPlan } from './TopologyFieldLayout'
import { topologyCurveControlPoints, topologyCurveSamples, topologyCurveTextHits, topologyRoundedOrthogonalPath,
    topologyOrthogonalCorner, topologySampledTextHits, topologySegmentHitsBounds, TopologyTextBounds } from './TopologyLabelConnection'
import { topologyRouteInkHits, TopologyRouteIcon } from './TopologyNodeAvoidance'
import { topologyTokens } from './design-system/TopologyTokens'

export interface FanoutScope { source: string; target: string; originals: BundleOriginal[]; directed: boolean; corridors?: boolean }
type VerticalFace = 'top' | 'bottom'
type RouteInk = { icons: readonly TopologyRouteIcon[]; labels: readonly TopologyTextBounds[]; branchLabels?: readonly TopologyTextBounds[] }
type JunctionSide = { bounds: FieldBounds; branch: BundleBranch; targets: FieldPoint[] }
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high))
const sides = ['source', 'target'] as const
const { cornerRadius, clearance, laneGap } = topologyTokens.fieldEdge

/** Only scopes with verified, displayed members can reserve layout space. */
export function topologyFanoutPadding(plan: TopologyFieldPlan, nodes: FieldLayoutNode[],
    scopes: readonly FanoutScope[]): FieldFanoutPadding {
    const byID = new Map(nodes.map(node => [node.id, node]))
    const padding = new Map<string, { top: number; bottom: number; beforeMembers?: ReadonlyMap<string, number> }>()
    const end = (id: string): BundleEnd => {
        const frame = byID.get(id)?.container && plan.regions.get(id)
        return { id, region: frame ? { ...frame, nodeIDs: new Set(frame.nodeIDs) } : undefined }
    }
    const ink = (id: string) => {
        const point = plan.positions.get(id), node = byID.get(id)
        if (!point || !node) return
        const frame = node.container && plan.regions.get(id)
        const diameter = node.port?.height ?? topologyTokens.fieldNode.icon
        const center = point.y + (node.port?.offsetY ?? topologyTokens.fieldNode.iconOffsetY)
        return { id, x: point.x, diameter, labelWidth: node.label?.width ?? diameter, top: frame ? frame.top : center - diameter / 2,
            bottom: frame ? frame.bottom : center + diameter / 2
                + (node.label?.height ?? topologyTokens.fieldNode.nameLine) + topologyTokens.fieldNode.nameGap }
    }
    for (const scope of scopes) {
        const ends = { source: end(scope.source), target: end(scope.target) }
        const members = topologyBundleMembers(ends.source, ends.target, scope.originals, scope.directed)
        if (!members) continue
        for (const side of sides) {
            const own = ends[side], peer = ends[side === 'source' ? 'target' : 'source']
            const frame = own.region, peerInk = peer.region ?? ink(peer.id)
            if (!frame || !peerInk) continue
            const face: VerticalFace | undefined = peerInk.bottom < frame.top ? 'top'
                : peerInk.top > frame.bottom ? 'bottom' : undefined
            const positions = [...members[side].keys()].map(ink).filter((point): point is NonNullable<ReturnType<typeof ink>> => !!point)
            if (!face || positions.length < 2) continue
            const diameter = Math.max(...positions.map(point => point.diameter))
            const content = [...frame.nodeIDs].map(ink).filter((point): point is NonNullable<ReturnType<typeof ink>> => !!point)
            if (!content.length) continue
            const rows = new Set(content.map(point => Math.round(point.top / diameter))).size
            const xs = positions.map(point => point.x), span = Math.max(...xs) - Math.min(...xs)
            const reach = span / Math.max(diameter * 3, frame.right - frame.left)
            const density = Math.min(1, (positions.length - 2) / 14)
            const pressure = Math.min(1, reach * .6 + density * .25 + Math.min(1, (rows - 1) / 4) * .2)
            const existing = face === 'top' ? Math.min(...content.map(point => point.top)) - frame.top - topologyTokens.fieldGroup.headerHeight
                : frame.bottom - Math.max(...content.map(point => point.bottom))
            // Give very wide corridor bundles a little more depth on the
            // active face. Member slots and unrelated faces stay in place.
            const wideSpread = scope.corridors ? clamp((span / diameter - 6) * 4, 0, diameter / 2) : 0
            const wanted = diameter * (1 + pressure * .5) + wideSpread
            const value = Math.min(Math.floor((diameter * 1.5 + wideSpread) / 4) * 4,
                Math.ceil(Math.max(0, wanted - Math.max(0, existing)) / 4) * 4)
            const prior = padding.get(own.id) ?? { top: 0, bottom: 0 }
            const beforeMembers = new Map(prior.beforeMembers)
            if (scope.corridors) for (const target of positions) {
                const direct = (id: string) => {
                    const member = byID.get(id)
                    return member && !member.container && (member.groupID === own.id || member.parentID === own.id)
                }
                if (!direct(target.id)) continue
                const blockers = content.filter(item => direct(item.id) && Math.abs(item.x - target.x) < item.labelWidth / 2
                    && item.id !== target.id && (face === 'top' ? item.bottom < target.top : item.top > target.bottom))
                const clearance = (item: typeof target) => face === 'top' ? target.top - item.bottom : item.top - target.bottom
                const nearest = blockers.sort((a, b) => clearance(a) - clearance(b))[0]
                if (!nearest) continue
                const lateral = nearest.labelWidth / 2 - Math.abs(nearest.x - target.x)
                // Reserve only the row entry that cannot accommodate a
                // shallow return from alongside the preceding caption.
                const needed = Math.min(100, lateral * .55 + 30)
                const extra = Math.min(topologyTokens.fieldEdge.memberRowReserveLimit, Math.ceil((needed - clearance(nearest)) / 4) * 4)
                if (extra <= 0 || nearest.labelWidth < diameter * 2.6 || lateral < diameter * .65) continue
                const id = face === 'top' ? target.id : nearest.id
                beforeMembers.set(id, Math.max(beforeMembers.get(id) || 0, extra))
            }
            if (value || beforeMembers.size) padding.set(own.id, { ...prior, [face]: Math.max(prior[face], value),
                ...(beforeMembers.size ? { beforeMembers } : {}) })
        }
    }
    return padding
}

const coord = ({ x, y }: FieldPoint) => `${x},${y}`
const cubic = (points: FieldPoint[]) => {
    let path = `M${coord(points[0])}`
    for (let i = 1; i < points.length; i += 3) path += ` C${points.slice(i, i + 3).map(coord).join(' ')}`
    return path
}
const pathBounds = (points: FieldPoint[]) => ({ left: Math.min(...points.map(point => point.x)),
    right: Math.max(...points.map(point => point.x)), top: Math.min(...points.map(point => point.y)),
    bottom: Math.max(...points.map(point => point.y)) })
const touches = (a: FieldBounds, b: FieldBounds, gap: number) =>
    a.left <= b.right + gap && a.right >= b.left - gap && a.top <= b.bottom + gap && a.bottom >= b.top - gap

export interface FanoutMember {
    branch: BundleBranch
    terminal: FieldPoint
    icon: FieldPoint & { radius: number }
}

export interface FanoutStroke {
    key: string
    path: string
    originalIDs: string[]
    member?: FanoutMember
}

/** Build contiguous strokes with one rail per clear pair of adjacent columns.
 * Every segment carries just the original IDs of its downstream leaves. */
export function topologySharedFanout(members: readonly FanoutMember[], frame: FieldBounds,
    ink: readonly TopologyTextBounds[], columns: readonly number[]): FanoutStroke[] | undefined {
    const first = members[0]?.branch
    if (!first || members.length < 2 || first.port !== 'top' && first.port !== 'bottom') return
    const { join, side, port } = first
    if (members.some(({ branch }) => branch.side !== side || branch.port !== port
        || branch.join.x !== join.x || branch.join.y !== join.y || !branch.originalIDs.length)) return
    const down = port === 'top' ? 1 : -1
    const depth = (y: number) => (y - join.y) * down
    const columnMembers = new Map<number, FanoutMember[]>()
    for (const member of members) {
        const rows = columnMembers.get(member.icon.x) ?? []
        rows.push(member)
        columnMembers.set(member.icon.x, rows)
    }
    const groupColumns = [...new Set([...columns, ...columnMembers.keys()])].sort((a, b) => a - b)
    const ids = (rows: readonly FanoutMember[]) => [...new Set(([] as string[]).concat(...rows.map(({ branch }) => branch.originalIDs)))]
    const straight = (a: FieldPoint, b: FieldPoint): FieldPoint[] => [a,
        { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 },
        { x: b.x - (b.x - a.x) / 3, y: b.y - (b.y - a.y) / 3 }, b]
    const path = (controls: FieldPoint[]) => cubic(side === 'source' ? [...controls].reverse() : controls)
    type Rail = { x: number; tap: FieldPoint; originalIDs: string[]; strokes: FanoutStroke[] }
    type Track = { x: number; direct: boolean }
    let best: { pairs: number; strokes: FanoutStroke[] } | undefined

    for (const pairColumns of [true, false]) for (const margin of [clearance, 6]) {
        if (!pairColumns && best) return best.strokes
        const obstacles = ink.map(box => ({ ...box, left: box.left - margin, right: box.right + margin,
            top: box.top - margin, bottom: box.bottom + margin }))
        const trackDepth = Math.min(...members.map(({ terminal }) => depth(terminal.y) - cornerRadius),
            ...obstacles.map(box => depth(down > 0 ? box.top : box.bottom)).filter(distance => distance > 0)) - 1
        const minimum = down > 0 ? topologyTokens.canvas.regionHeaderHeight : cornerRadius
        if (trackDepth < minimum) continue
        const y = join.y + down * Math.max(minimum, trackDepth - cornerRadius)
        const strokes: FanoutStroke[] = []
        const clear = (controls: FieldPoint[], member?: FanoutMember) => {
            const bounds = pathBounds(controls)
            const nearby = obstacles.filter(box => box.nodeID !== member?.branch.nodeID && touches(bounds, box, 0))
            return !nearby.length || !topologyCurveTextHits(cubic(controls), nearby).length
        }
        const add = (key: string, controls: FieldPoint[], originalIDs: string[], member?: FanoutMember) => {
            strokes.push({ key, path: path(controls), originalIDs, member })
        }
        const feed = straight(join, { x: join.x, y })
        if (!clear(feed)) continue
        add('feed', feed, ids(members))
        const rails: Rail[] = []
        const makeRail = (index: number, rows: FanoutMember[], { x, direct }: Track): Rail | undefined => {
            if (rails.some(rail => Math.abs(rail.x - x) < laneGap)) return
            const points = rows.map(member => direct ? member.terminal : {
                x: member.icon.x + Math.sign(x - member.icon.x) * member.icon.radius, y: member.icon.y
            })
            if (points.some(end => depth(end.y) <= depth(y))) return
            const start = { x, y }
            const bend = x === join.x ? undefined
                : topologyOrthogonalCorner({ x: join.x, y }, start, { x, y: points[0].y }, cornerRadius)
            if (bend && !clear(bend)) return
            let rail = bend?.[3] ?? start
            const candidate: FanoutStroke[] = []
            for (let i = 0; i < rows.length;) {
                const endY = points[i].y
                let nextRow = i + 1
                while (nextRow < rows.length && points[nextRow].y === endY) nextRow++
                const rowEnds = points.slice(i, nextRow)
                const travel = depth(endY) - depth(rail.y)
                if (travel <= 0) return
                // Both leaves at the same height leave the same point. Use
                // the smaller radius when one branch has a shorter run.
                const radius = Math.min(cornerRadius, travel / 2, ...rowEnds.map(end => Math.abs(end.x - x) / 2))
                const turns = direct ? [] : rowEnds.map(end => topologyOrthogonalCorner(rail, { x, y: endY }, end, radius))
                const next = turns[0]?.[0] ?? points[i]
                const vertical = straight(rail, next)
                if (!clear(vertical, direct ? rows[i] : undefined)) return
                const segment = i === 0 && bend ? [...bend, ...vertical.slice(1)] : vertical
                const exclusive = i === rows.length - 1
                if (!exclusive) candidate.push({ key: `column-${index}-${i}`, path: path(segment), originalIDs: ids(rows.slice(i)) })
                for (let j = i; j < nextRow; j++) {
                    const member = rows[j], turn = turns[j - i]
                    const leaf = turn ? [...turn, ...straight(turn[3], points[j]).slice(1)] : []
                    if (turn && !clear(leaf, member)) return
                    const controls = exclusive ? [...segment, ...leaf.slice(1)] : leaf
                    candidate.push({ key: member.branch.nodeID, path: path(controls), originalIDs: member.branch.originalIDs, member })
                }
                rail = next
                i = nextRow
            }
            return { x, tap: bend?.[0] ?? start, originalIDs: ids(rows), strokes: candidate }
        }
        const singleTracks = (columnX: number, index: number, rows: FanoutMember[]) => {
            const radius = Math.max(...rows.map(row => row.icon.radius))
            const toward = columnX <= join.x ? 1 : -1
            const interior: Track[] = [], exterior: Track[] = []
            const direct = rows.length === 1 ? [{ x: columnX, direct: true }] : []
            for (const direction of [toward, -toward]) {
                const neighbor = groupColumns[index + direction]
                const boundary = direction > 0 ? frame.right : frame.left
                const edge = boundary - direction * laneGap
                const limit = neighbor === undefined ? edge : direction > 0 ? Math.min(edge, (columnX + neighbor) / 2) : Math.max(edge, (columnX + neighbor) / 2)
                const tracks = neighbor === undefined ? exterior : interior
                for (const x of [limit, limit - direction * laneGap]) {
                    if ((x - columnX) * direction > radius + margin) tracks.push({ x, direct: false })
                }
            }
            return [...direct, ...interior, ...exterior]
        }
        const byDepth = (a: FanoutMember, b: FanoutMember) => depth(a.icon.y) - depth(b.icon.y) || a.icon.x - b.icon.x
        let pairs = 0, placed = 0
        for (let index = 0; index < groupColumns.length; index++) {
            const left = groupColumns[index], right = groupColumns[index + 1]
            const rows = columnMembers.get(left)
            if (!rows) continue
            const other = pairColumns ? columnMembers.get(right) : undefined
            let rail: Rail | undefined
            if (other) {
                const half = (left + right) / 2
                const min = Math.max(frame.left + laneGap, left + Math.max(...rows.map(m => m.icon.radius)) + margin)
                const max = Math.min(frame.right - laneGap, right - Math.max(...other.map(m => m.icon.radius)) - margin)
                const paired = rows.concat(other).sort(byDepth)
                if (min < max) for (const x of new Set([half, half - laneGap, half + laneGap, (min + max) / 2])) {
                    if (x <= min || x >= max) continue
                    rail = makeRail(index, paired, { x, direct: false })
                    if (rail) break
                }
                if (rail) { index++; pairs++; placed++ }
            }
            if (!rail) for (const track of singleTracks(left, index, rows)) {
                rail = makeRail(index, rows.slice().sort(byDepth), track)
                if (rail) break
            }
            if (!rail) break
            rails.push(rail)
            strokes.push(...rail.strokes)
            placed++
        }
        if (placed !== columnMembers.size) continue
        let clearTrunk = true
        for (const direction of [-1, 1]) {
            const outward = rails.filter(rail => (rail.tap.x - join.x) * direction > 0)
                .sort((a, b) => (a.tap.x - b.tap.x) * direction)
            let previous = { x: join.x, y }
            for (const [i, { tap }] of outward.entries()) {
                if (tap.x === previous.x) continue
                const segment = straight(previous, tap)
                if (!clear(segment)) { clearTrunk = false; break }
                add(`horizontal-${direction}-${i}`, segment, [...new Set(([] as string[]).concat(...outward.slice(i).map(rail => rail.originalIDs)))])
                previous = tap
            }
        }
        if (!clearTrunk) continue
        if (pairs === Math.floor(columnMembers.size / 2)) return strokes
        if (!best || pairs > best.pairs) best = { pairs, strokes }
    }
    return best?.strokes
}

function pathInk(path: string, ink: RouteInk, excluded: ReadonlySet<string>, labels = ink.labels) {
    const points = topologyCurveSamples(path), bounds = pathBounds(points)
    const icons = ink.icons.filter(icon => !excluded.has(icon.nodeID) && touches(icon, bounds, 0)
        && topologyRouteInkHits(points, icon, 0)).length
    const captions = topologySampledTextHits(points, labels.filter(label => !excluded.has(label.nodeID)
        && touches(label, bounds, 0))).length
    return { icons, labels: captions }
}

/** Moving a junction keeps the incumbent tangent and the opposite terminal. */
export function topologyMoveFanoutJunctions(path: string, sourceX: number, targetX: number) {
    const controls = topologyCurveControlPoints(path)
    if (!controls.length) return path
    const last = controls.length - 1
    if (sourceX === controls[0].x && targetX === controls[last].x) return path
    controls[1].x += sourceX - controls[0].x
    controls[last - 1].x += targetX - controls[last].x
    controls[0].x = sourceX
    controls[last].x = targetX
    return cubic(controls)
}

/** Preserve the facing tangents and join coordinates chosen for the bundle. */
export function topologyFanoutTrunk(path: string, ink: RouteInk, excluded: ReadonlySet<string>): string {
    const controls = topologyCurveControlPoints(path)
    if (controls.length < 4) return path
    const axis = (a: FieldPoint, b: FieldPoint) => {
        if (a.x === b.x && a.y !== b.y) return 'y'
        if (a.y === b.y && a.x !== b.x) return 'x'
    }
    const firstAxis = axis(controls[0], controls[1])
    const lastAxis = axis(controls[controls.length - 1], controls[controls.length - 2])
    if (!firstAxis || !lastAxis) return path
    const swap = firstAxis === 'x' && lastAxis === 'x'
    const reverse = !swap && lastAxis === 'x'
    const orient = (p: FieldPoint) => swap ? { x: p.y, y: p.x } : p
    if (reverse) controls.reverse()
    const start = orient(controls[0]), end = orient(controls[controls.length - 1])
    const lead = orient(controls[1]), arrival = orient(controls[controls.length - 2])
    const dy = end.y - start.y, dx = end.x - start.x
    if (Math.abs(dy) < cornerRadius * 4
        || (arrival.y - end.y) * dy >= 0) return path
    const horizontal = firstAxis !== lastAxis
    if (!horizontal && (lead.y - start.y) * dy <= 0) return path
    if (!horizontal && !dx && controls.every(point => orient(point).x === start.x)) return path
    const direction = Math.sign(lead.x - start.x), outward = cornerRadius * 2
    const lane = horizontal && dx * direction < outward ? start.x + direction * outward : end.x
    const candidates: FieldPoint[][] = []
    if (horizontal && lane === end.x) candidates.push([start, { x: end.x, y: start.y }, end])
    else for (const fraction of horizontal ? [.78, .55, .34] : [.5, .35, .65]) {
        const track = start.y + dy * fraction
        candidates.push(horizontal ? [start, { x: lane, y: start.y }, { x: lane, y: track }, { x: end.x, y: track }, end]
            : [start, { x: start.x, y: track }, { x: end.x, y: track }, end])
    }
    if (horizontal) for (const offset of [laneGap, laneGap * 2, laneGap * 4]) {
        const side = lane + direction * offset
        const track = start.y + dy * .68
        candidates.push([start, { x: side, y: start.y }, { x: side, y: track }, { x: end.x, y: track }, end])
    }
    for (const points of candidates) {
        const next = topologyRoundedOrthogonalPath((reverse ? points.reverse() : points).map(orient), cornerRadius)
        const hit = pathInk(next, ink, excluded, ink.branchLabels)
        if (!hit.icons && !hit.labels) return next
    }
    return path
}

/** Evaluate the two boundaries together. Keep incumbent curves that already
 * balance the bundle and reject any candidate crossing unrelated icon ink. */
export function topologyFanoutJunctions(path: string, source: JunctionSide | undefined,
    target: JunctionSide | undefined, ink: RouteInk, excluded: ReadonlySet<string>,
    occupied: { source: number[]; target: number[] }) {
    const controls = topologyCurveControlPoints(path)
    if (!controls.length || !source && !target) return undefined
    const first = controls[0], last = controls[controls.length - 1]
    const ends = { source, target }
    const margin = topologyTokens.fieldGroup.headerIcon + topologyTokens.fieldGroup.routeGap
    const titleEnd = (side: JunctionSide) => Math.min(side.bounds.right - margin, side.bounds.left + 270)
    const range = (side: JunctionSide) => {
        const inset = Math.min((side.bounds.right - side.bounds.left) / 2, margin)
        return [side.bounds.left + inset, side.bounds.right - inset] as const
    }
    const candidates = (side: JunctionSide | undefined, incumbent: number, peer: number) => {
        if (!side) return [incumbent]
        const xs = side.targets.map(point => point.x).sort((a, b) => a - b)
        const middle = (xs[Math.floor((xs.length - 1) / 2)] + xs[Math.floor(xs.length / 2)]) / 2
        const candidates = [incumbent, middle, (xs[0] + xs[xs.length - 1]) / 2,
            (side.bounds.left + side.bounds.right) / 2, peer]
        // Offer a point just beyond the title even when all connected
        // members are in the first column.
        if (side.branch.port === 'top') candidates.push(titleEnd(side) + topologyTokens.fieldGroup.routeGap)
        return [...new Set(candidates.map(x => clamp(x, ...range(side))).concat(incumbent))]
    }
    const from = candidates(source, first.x, last.x), to = candidates(target, last.x, first.x)
    const pairs = from.reduce<Array<[number, number]>>((all, x) => all.concat(to.map(y => [x, y] as [number, number])), [])
    // Shared x is explicitly available wherever both boundaries overlap.
    if (source && target) {
        const a = range(source), b = range(target), low = Math.max(a[0], b[0]), high = Math.min(a[1], b[1])
        if (low <= high) for (const x of [...from, ...to].filter(x => x >= low && x <= high)) pairs.push([x, x])
    }
    const vertical = (end: JunctionSide | undefined) => end?.branch.port === 'top' || end?.branch.port === 'bottom'
    if (source && !vertical(source) || target && !vertical(target)) return undefined
    const score = (a: number, b: number) => {
        const inkHits = pathInk(topologyMoveFanoutJunctions(path, a, b), ink, excluded)
        let run = 0, crossings = 0, titles = 0
        for (const [index, side] of sides.entries()) {
            const end = ends[side], x = index === 0 ? a : b
            if (!end) continue
            const lengths = end.targets.map(point => Math.abs(point.x - x))
            run += lengths.reduce((sum, length) => sum + length, 0) / lengths.length + Math.max(...lengths) * .2
            crossings += occupied[side].reduce((sum, other) => sum + Math.max(0, margin - Math.abs(x - other)), 0)
            // The opening must clear the title and right-hand toggle.
            if (end.branch.port === 'top' && x < titleEnd(end)) titles++
        }
        return { icons: inkHits.icons, titles, value: run + Math.abs(a - b) * .36 + inkHits.labels * margin
            + crossings * 2 + (Math.abs(a - first.x) + Math.abs(b - last.x)) * .03 }
    }
    let winner: [number, number] = [first.x, last.x], best = score(...winner)
    for (const [a, b] of pairs) {
        if (a === first.x && b === last.x) continue
        const next = score(a, b)
        if (next.icons || !best.icons && (next.titles > best.titles
            || next.titles === best.titles && next.value >= best.value - 1)) continue
        winner = [a, b]; best = next
    }
    return { sourceX: winner[0], targetX: winner[1] }
}

/** Route a member from the common junction, reversing the cubic controls only
 * for source branches. All coordinates come from this group's laid-out scene. */
export function topologyDirectionalBranch(branch: BundleBranch, terminal: FieldPoint,
    icon: FieldPoint & { radius: number }, frame: FieldBounds, boxes: readonly TopologyTextBounds[],
    columns: readonly number[] = [], branchInk: readonly TopologyTextBounds[] = boxes): string | undefined {
    const { join } = branch
    const down = branch.port === 'top' ? 1 : -1
    const depth = (icon.y - join.y) * down
    if (depth <= icon.radius) return
    const obstacles = boxes.filter(box => box.nodeID !== branch.nodeID)
    const near = (box: FieldBounds) => down === 1 ? box.top : box.bottom
    const far = (box: FieldBounds) => down === 1 ? box.bottom : box.top
    const extent = (y: number) => (y - join.y) * down
    const ahead = boxes.filter(box => extent(far(box)) > 0 && extent(near(box)) < depth)
    const crown = Math.min(depth * .82, ...ahead.map(box => extent(near(box))).filter(d => d > 0)) - 4
    const inward = join.x >= icon.x ? 1 : -1
    const direct = topologyBundleBranchPath(branch, terminal)
    const central = Math.abs(join.x - icon.x) <= icon.radius
    const protectedInk = branchInk.filter(box => box.nodeID !== branch.nodeID)
    const across = columns.filter(x => (x - join.x) * (icon.x - join.x) > 0)
    const rank = across.filter(x => Math.abs(x - join.x) < Math.abs(icon.x - join.x)).length
    let firstInk = Infinity
    for (const box of protectedInk) {
        const distance = extent(near(box))
        if (distance > 0) firstInk = Math.min(firstInk, distance)
    }
    const clear = (points: FieldPoint[], margin: number) => {
        const bounds = pathBounds(points)
        const near = protectedInk.filter(box => touches(bounds, box, margin)).map(box => ({
            ...box, left: box.left - margin, right: box.right + margin, top: box.top - margin, bottom: box.bottom + margin
        }))
        if (points.slice(1).some((p, i) => near.some(box => topologySegmentHitsBounds(points[i], p, box)))) return
        // The straight runs were already checked. A rounded segment can
        // differ only within one corner radius of an interior waypoint.
        const corners = points.slice(1, -1)
        const nearby = near.filter(box => corners.some(point => point.x >= box.left - cornerRadius
            && point.x <= box.right + cornerRadius && point.y >= box.top - cornerRadius && point.y <= box.bottom + cornerRadius))
        const path = topologyRoundedOrthogonalPath(branch.side === 'source' ? points.reverse() : points, cornerRadius)
        if (!topologyCurveTextHits(path, nearby).length) return path
    }
    const orthogonal = (lane: number, end: FieldPoint) => {
        // Keep the first horizontal run out of the title and collapse
        // control. Order tracks from the outside in so branches don't cross.
        const left = Math.min(lane, join.x, ...across), right = Math.max(lane, join.x, ...across)
        const header = down > 0 && (left < frame.left + 270 || right > frame.right - 56)
            ? topologyTokens.canvas.regionHeaderHeight : 0
        const minimum = Math.max(cornerRadius, header)
        const maximum = Math.min(crown, extent(end.y) - cornerRadius)
        if (maximum < minimum) return
        for (const margin of [clearance, 6]) {
            const lastTrack = Math.max(minimum, Math.min(maximum, firstInk - margin - 1))
            const offset = Math.max(minimum, lastTrack - rank * laneGap)
            for (const track of new Set([offset, minimum])) {
                const y = join.y + down * track
                const points = [join, { x: join.x, y }, { x: lane, y }, { x: lane, y: end.y }, end]
                const path = clear(points, margin)
                if (path) return path
            }
        }
    }
    if (join.x === terminal.x) {
        const path = clear([join, terminal], 6)
        if (path) return path
    } else {
        const path = orthogonal(terminal.x, terminal)
        if (path) return path
    }
    if (central && !topologyCurveTextHits(direct, obstacles).length) return direct
    if (crown > 0) for (const direction of [inward, -inward]) {
        // Intersect the free space beside this column across the occupied rows.
        // The nearest column defines the far side of the passage.
        const x = (value: number) => (value - icon.x) * direction
        // A short last row still occupies slots in the same grid. Limit the
        // corridor to the adjoining column even if no peer lies ahead of it.
        const adjacent = columns.reduce((nearest, center) => {
            const distance = x(center)
            return distance > icon.radius * 2 ? Math.min(nearest, distance) : nearest
        }, Infinity)
        let inner = icon.radius + 4
        let outer = Math.min(x(direction === 1 ? frame.right : frame.left) - 4, adjacent - icon.radius - 4)
        for (const box of ahead) {
            if (extent(far(box)) <= crown) continue
            const a = x(direction === 1 ? box.left : box.right)
            const b = x(direction === 1 ? box.right : box.left)
            if (a <= 0 && b > 0) inner = Math.max(inner, b + 3)
            else if (a > 0) outer = Math.min(outer, a - 3)
        }
        if (outer <= inner) continue
        const offset = Number.isFinite(adjacent) ? clamp(adjacent / 2, inner, outer) : (inner + outer) / 2
        const lane = icon.x + direction * offset
        const anchor = { x: icon.x + direction * icon.radius, y: icon.y }
        const orthogonalPath = orthogonal(lane, anchor)
        if (orthogonalPath) return orthogonalPath
        const bend = Math.min(offset - icon.radius, (depth - crown) * .8)
        const entrance = { x: lane, y: join.y + down * crown }
        const turn = { x: lane, y: icon.y - down * bend }
        const run = turn.y - entrance.y
        const control = .552285
        // Ease the lateral motion into and out of the clear boundary band.
        // Three equal-depth cubics keep both the tangent and acceleration
        // continuous. At each vertical end the lateral acceleration is zero.
        const sweep = lane - join.x
        const at = (x: number, y: number) => ({ x: join.x + sweep * x, y: join.y + down * crown * y / 9 })
        const sweepControls = [join, at(0, 1), at(0, 2), at(1 / 6, 3),
            at(1 / 3, 4), at(2 / 3, 5), at(5 / 6, 6), at(1, 7), at(1, 8), entrance]
        const attach = (points: FieldPoint[]) => cubic(branch.side === 'source' ? points.reverse() : points)
        const path = attach([...sweepControls, { x: lane, y: entrance.y + run / 3 }, { x: lane, y: turn.y - run / 3 }, turn,
            { x: lane, y: turn.y + down * bend * control },
            { x: anchor.x + direction * (offset - icon.radius) * control, y: icon.y }, anchor])
        if (!topologyCurveTextHits(path, obstacles).length) return path
        // At a deeper row, the broad entry may start inside the caption
        // above this member. Stay in the same lane until the final turn.
        const radius = Math.min(28, offset - icon.radius, (depth - crown) * .5)
        const elbow = { x: lane, y: icon.y - down * radius }
        const side = { x: lane - direction * radius, y: icon.y }
        const vertical = (elbow.y - entrance.y) / 3, horizontal = (anchor.x - side.x) / 3
        const rounded = attach([...sweepControls,
            { x: lane, y: entrance.y + vertical }, { x: lane, y: elbow.y - vertical }, elbow,
            { x: lane, y: elbow.y + down * radius * control }, { x: side.x + direction * radius * control, y: side.y }, side,
            { x: side.x + horizontal, y: side.y }, { x: anchor.x - horizontal, y: anchor.y }, anchor])
        if (!topologyCurveTextHits(rounded, obstacles).length) return rounded
    }
    // A shallow member can connect straight through the free boundary band.
    if (!topologyCurveTextHits(direct, obstacles).length) return direct
}
