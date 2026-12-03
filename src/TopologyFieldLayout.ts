import { topologyCardEdge } from './TopologyEdgePresentation'
import { topologyTokens } from './design-system/TopologyTokens'
import { optimizeTopologyFieldOrder, FieldOrderGroup, FieldOrderPlacement, FieldOrderPort, FieldOrderRelation, FieldOrderResult } from './TopologyFieldOrder'
import { staggerTopologyGroups } from './TopologyStaggeredGroups'
import type { StaggeredGroupResult } from './TopologyStaggeredGroups'
import type { SwitchPortGridColumns } from './TopologyStructureCompare'

/** Presentation geometry only. Canonical parents, membership and links are never
 * modified: a proxy and its sibling members form a local layout tree here. */
export interface FieldLayoutNode {
    id: string
    parentID?: string
    groupID?: string
    type: string
    weight: number
    width: number
    height: number
    container: boolean
    expanded: boolean
    region?: boolean
    port?: FieldOrderPort
    label?: { width: number; height: number }
}
export interface FieldPoint { x: number; y: number }
export interface FieldBounds { left: number; right: number; top: number; bottom: number }
export interface FieldRegion extends FieldBounds { id: string; nodeIDs: string[] }
export type FieldFanoutPadding = ReadonlyMap<string, { top: number; bottom: number; beforeMembers?: ReadonlyMap<string, number> }>
export type FieldMemberGrids = ReadonlyMap<string, { order: string[]; columns: number }>
export interface TopologyFieldPlan {
    positions: Map<string, FieldPoint>
    regions: Map<string, FieldRegion>
    bounds?: FieldBounds
    edgeOrder?: FieldOrderResult[]
    orientation?: 'horizontal'
    staggered?: StaggeredGroupResult
    fanoutPadding?: FieldFanoutPadding
}
interface Box {
    width: number; height: number
    positions: Map<string, FieldPoint>
    regions: Map<string, FieldRegion>
    firstMemberTop?: number
}
type MemberInk = { top: number; bottom: number }
const gapX = 32, gapY = 32, padding = 24, laneGap = 64
const infrastructureTierGap = 136
const foldedReferenceLaneGap = 80, foldedOverviewHostGap = 80
const groupRouteRunway = topologyTokens.canvas.regionHeaderHeight + topologyTokens.fieldEdge.clearance
    + topologyTokens.fieldEdge.cornerRadius + topologyTokens.fieldNode.routeGap
const isPhysicalHost = (node: FieldLayoutNode) => node.type === 'host' && !node.container
const empty = (): Box => ({ width: 0, height: 0, positions: new Map(), regions: new Map() })
const place = (into: Box, box: Box, x: number, y: number) => {
    box.positions.forEach((point, id) => into.positions.set(id, { x: point.x + x, y: point.y + y }))
    box.regions.forEach((region, id) => into.regions.set(id, { ...region,
        left: region.left + x, right: region.right + x, top: region.top + y, bottom: region.bottom + y }))
}

/** Balance member counts and keep full subtree rectangles. Infrastructure
 * member grids can supply their painted footprint for uniform row spacing. */
export function topologyFieldGrid(boxes: Array<{ width: number; height: number }>, widthLimit = 4000, columns?: number, columnGap = gapX,
    beforeSlots?: readonly number[], memberInk?: readonly MemberInk[]) {
    if (!boxes.length) return { width: 0, height: 0, columns: 0, rows: 0, positions: [] as FieldPoint[] }
    const widest = Math.max(...boxes.map(box => box.width))
    const balanced = Math.ceil(Math.sqrt(boxes.length))
    const capacity = Math.max(1, Math.floor((Math.max(widthLimit, widest) + columnGap) / (widest + columnGap)))
    const count = Math.min(boxes.length, columns || Math.min(balanced, capacity))
    const colWidths = Array.from({ length: count }, (_, col) =>
        Math.max(...boxes.filter((_, i) => i % count === col).map(box => box.width)))
    const positions: FieldPoint[] = []
    const rows = Math.ceil(boxes.length / count)
    const heightAt = (offset: number) => Math.max(...boxes.slice(offset, offset + count).map(box => box.height))
    const gapBefore = (offset: number) => beforeSlots ? Math.max(...beforeSlots.slice(offset, offset + count)) : 0
    let pitch: number | undefined
    let tail = 0
    if (memberInk?.length) {
        const inkPitch = Math.max(...memberInk.map(ink => ink.bottom)) - Math.min(...memberInk.map(ink => ink.top))
            + topologyTokens.fieldGroup.routeGap
        const last = (rows - 1) * count
        const lastHeight = heightAt(last)
        const gaps = Array.from({ length: rows - 1 }, (_, row) => (row + 1) * count)
        const nominalPitch = Math.max(gapY, ...gaps.map(offset => heightAt(offset - count) + gapY))
        const minimumPitch = Math.max(inkPitch, nominalPitch)
        const scopedReserve = Math.max(0, ...gaps.map(gapBefore))
        // Preserve the tallest subtree and the clearance required by the
        // tightest row. Count baseline optical slack toward the routing budget.
        const limit = nominalPitch + topologyTokens.fieldEdge.memberRowReserveLimit
        pitch = Math.ceil(Math.max(minimumPitch, Math.min(limit, minimumPitch + scopedReserve)) / 4) * 4
        tail = Math.max(0, ...memberInk.slice(last).map(ink => ink.bottom + topologyTokens.fieldNode.routeGap - padding - lastHeight))
    }
    let top = 0
    for (let offset = 0; offset < boxes.length; offset += count) {
        const row = boxes.slice(offset, offset + count)
        if (offset && pitch === undefined) top += gapBefore(offset)
        let left = 0
        row.forEach((box, col) => {
            positions.push({ x: left + (colWidths[col] - box.width) / 2, y: top })
            left += colWidths[col] + columnGap
        })
        top += pitch !== undefined && offset + count < boxes.length ? pitch : heightAt(offset) + gapY
    }
    return { width: colWidths.reduce((sum, value) => sum + value, 0) + columnGap * (count - 1),
        height: top - gapY + tail, columns: count, rows, positions }
}

type FieldLayoutOptions = {
    hostLanes?: boolean
    orientation?: 'vertical' | 'horizontal'
    staggered?: boolean
    spaceMode?: 'adaptive-grid' | 'shared-bands'
    spaceAspectRatio?: number
    switchPortGridColumns?: SwitchPortGridColumns
    fanoutPadding?: (plan: TopologyFieldPlan) => FieldFanoutPadding
    memberGrids?: FieldMemberGrids
}
interface SpaceTrial {
    width: number
    compactBands: boolean
    sharedHeights?: ReadonlyMap<number, number>
}
interface GridPlacement {
    columns: ReadonlyMap<string, number>
    spaceTiers: boolean
    recordColumns?: (laneID: string, columns: number, compactColumns?: number) => void
    fanoutPadding?: FieldFanoutPadding
    replayOrder?: readonly FieldOrderPlacement[]
    orderResults?: FieldOrderResult[]
    recordOrder?: (placements: FieldOrderPlacement[]) => void
    uniformMembers?: boolean
    orderedRegions?: ReadonlyMap<string, FieldRegion>
}

export function topologyFieldLayout(nodes: FieldLayoutNode[], domain: 'infrastructure' | 'kubernetes', widthLimit = 4000, aspectRatio = 1.6,
    relations: FieldOrderRelation[] = [], options: FieldLayoutOptions = {}): TopologyFieldPlan {
    if (domain !== 'infrastructure') return buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, relations, options)
    if (options.orientation === 'horizontal') {
        let replayOrder: FieldOrderPlacement[] = []
        const columns = new Map<string, number>()
        const base = buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, relations, options, undefined, undefined,
            { columns, spaceTiers: false, recordColumns: (id, count) => { columns.set(id, count) },
                recordOrder: order => { replayOrder = order } })
        return buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, [], options, undefined, undefined,
            { columns, spaceTiers: false, uniformMembers: true, replayOrder, orderResults: base.edgeOrder, orderedRegions: base.regions })
    }
    const aspect = options.spaceAspectRatio || aspectRatio
    const extent = (plan: TopologyFieldPlan) => plan.bounds ? Math.max(
        (plan.bounds.right - plan.bounds.left) / aspect, plan.bounds.bottom - plan.bounds.top) : 0
    const arrangeTiers = (trial?: SpaceTrial) => {
        // Choose columns at the incumbent density, then apply the same grids
        // to taller tier boxes. Added vertical room cannot repack siblings.
        const columns = new Map<string, number>()
        const compactColumns = new Map<string, number>()
        buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, [], options, trial, undefined, {
            columns, spaceTiers: false,
            recordColumns: (laneID, count, compact) => {
                columns.set(laneID, count)
                if (compact !== undefined) compactColumns.set(laneID, compact)
            }
        })
        const layout = (grid: ReadonlyMap<string, number>, edges: FieldOrderRelation[], extras?: Partial<GridPlacement>) =>
            buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, edges, options, trial, undefined,
                { columns: grid, spaceTiers: true, ...extras })
        let grid = columns
        if (compactColumns.size) {
            const compact = new Map([...columns, ...compactColumns])
            const base = layout(columns, [])
            const candidate = layout(compact, [])
            // Keep the same grids with and without the routing space.
            if (extent(candidate) <= extent(base)) grid = compact
        }
        let replayOrder: FieldOrderPlacement[] = []
        const ordered = relations.length ? layout(grid, relations, { recordOrder: order => { replayOrder = order } }) : undefined
        const placement = { uniformMembers: true, replayOrder, orderResults: ordered?.edgeOrder, orderedRegions: ordered?.regions }
        const plan = layout(grid, [], placement)
        const fanoutPadding = options.fanoutPadding?.(plan)
        if (!fanoutPadding?.size) return plan
        return layout(grid, [], { ...placement, fanoutPadding })
    }
    if (!options.spaceMode) return arrangeTiers()
    // Pick the same adaptive host grids as in Auto. The port experiment
    // changes the switch's footprint without picking a different host trial.
    const trialOptions = options.switchPortGridColumns ? { ...options, switchPortGridColumns: undefined } : options
    let best = extent(buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, [], trialOptions))
    let preferred: SpaceTrial | undefined
    const compactBands = options.spaceMode === 'shared-bands'

    // Score complete scenes, including every host, before reordering any relations.
    for (const factor of [1, 1.25, 1.5, 1.75, 2, 2.5, 3]) {
        const trial: SpaceTrial = { width: widthLimit * factor, compactBands }
        const sharedHeights = new Map<number, number>()
        const measured = buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, [], trialOptions, trial, sharedHeights)
        // A smaller host only needs to fit under the height already set by
        // its neighbors. Reclaim that host width before comparing whole scenes.
        const candidate = compactBands ? { ...trial, sharedHeights } : trial
        const plan = compactBands
            ? buildTopologyFieldLayout(nodes, domain, widthLimit, aspectRatio, [], trialOptions, candidate) : measured
        const score = extent(plan)
        if (score < best) { best = score; preferred = candidate }
    }
    return arrangeTiers(preferred)
}

function buildTopologyFieldLayout(nodes: FieldLayoutNode[], domain: 'infrastructure' | 'kubernetes', widthLimit: number, aspectRatio: number,
    relations: FieldOrderRelation[], options: FieldLayoutOptions, trial?: SpaceTrial, measuredHeights?: Map<number, number>,
    placement?: GridPlacement): TopologyFieldPlan {
    // Experimental Infrastructure presentation only. Default/Kubernetes use
    // exactly the incumbent geometry, including shared horizontal guides.
    const hostLanes = domain === 'infrastructure' && !!options.hostLanes
    const horizontal = domain === 'infrastructure' && options.orientation === 'horizontal'
    const finish = (plan: TopologyFieldPlan) => domain === 'infrastructure' && options.staggered && !horizontal
        ? staggerTopologyGroups(nodes, relations, plan) : plan
    const bandGap = hostLanes || trial?.compactBands ? 48 : laneGap
    const hostColumns = (count: number) => hostLanes && count > 4 ? Math.min(4, Math.ceil(Math.sqrt(count))) : count
    const byID = new Map(nodes.map(node => [node.id, node]))
    const slotMembers = new Map<string, FieldLayoutNode>()
    placement?.replayOrder?.forEach(({ units, order }) => order.forEach((unit, slot) => {
        slotMembers.set(units[slot].id, byID.get(units[unit].id)!)
    }))
    const parents = new Map<string, string | undefined>()
    nodes.forEach(node => {
        const owner = node.groupID ? byID.get(node.groupID) : undefined
        const parent = owner?.expanded && owner.id !== node.id ? owner.id : node.parentID
        parents.set(node.id, parent && parent !== node.id && byID.has(parent) ? parent : undefined)
    })
    // Defensive cycle guard for incomplete/live ownership updates. This changes
    // the local layout forest only; it never repairs or rewrites collected data.
    nodes.forEach(node => {
        const seen = new Set([node.id])
        for (let id = parents.get(node.id); id; id = parents.get(id)) {
            if (seen.has(id)) { parents.set(node.id, undefined); break }
            seen.add(id)
        }
    })
    const children = new Map<string, FieldLayoutNode[]>()
    nodes.forEach(node => {
        const id = parents.get(node.id) || ''
        const list = children.get(id) || []
        list.push(node); children.set(id, list)
    })
    const lockedGrids = new Map<string, { order: string[]; columns: number }>()
    options.memberGrids?.forEach((grid, key) => {
        const [ownerID, weight] = JSON.parse(key) as [string, number]
        const members = (children.get(ownerID) || []).filter(member => member.weight === weight)
        if (members.length !== grid.order.length) return
        const ids = new Set(members.map(member => member.id))
        if (grid.order.every(id => ids.has(id))) lockedGrids.set(key, grid)
    })
    // Expanded hosts can show the entire hierarchy with their groups still
    // folded. Only a container with visible children exits the overview.
    const foldedOverview = domain === 'infrastructure' && options.spaceMode === 'adaptive-grid' && !horizontal
        && !nodes.some(node => node.container && node.expanded && children.get(node.id)?.length)
    const tierGap = placement?.spaceTiers ? infrastructureTierGap : foldedOverview ? foldedReferenceLaneGap : bandGap
    const uniformMembers = new Set<string>()
    if (placement?.uniformMembers) for (const owner of nodes) {
        if (!owner.container || !owner.expanded) continue
        const lanes = new Map<number, FieldLayoutNode[]>()
        for (const member of children.get(owner.id) || []) {
            const lane = lanes.get(member.weight) ?? []
            lane.push(member)
            lanes.set(member.weight, lane)
        }
        for (const lane of lanes.values()) if (lane.every(member => !member.container && !!member.port))
            for (const member of lane) uniformMembers.add(member.id)
    }
    const memberInk = (member: FieldLayoutNode, box: Box): MemberInk => {
        const { height, offsetY } = member.port!
        const center = box.positions.get(member.id)!.y + offsetY
        const { statusOverhang, memberNameMaxHeight } = topologyTokens.fieldNode
        // The selected frame can enlarge the name gap. Reserve the same
        // space and two lines for every member, independent of its text.
        return { top: center - height / 2 - statusOverhang,
            bottom: center + height / 2 + topologyTokens.fieldGroup.routeGap + memberNameMaxHeight }
    }
    const pack = (laneID: string, boxes: Box[], limit = widthLimit, columns?: number, adaptive?: { width: number; height?: number },
        columnGap = gapX, compactRouter = false, packing?: { beforeSlots?: number[]; ink?: MemberInk[] }): Box => {
        const { beforeSlots, ink } = packing ?? {}
        const fixedColumns = placement?.spaceTiers || placement?.uniformMembers ? placement.columns.get(laneID) : undefined
        let grid = topologyFieldGrid(boxes, limit, fixedColumns ?? columns, columnGap, ink ? undefined : beforeSlots)
        // A width cap for individual cells must not force eight complete
        // clusters into a single tall column. Compare whole subtree rectangles
        // against the viewport aspect; their own inner grids remain bounded.
        if (!fixedColumns && !columns && boxes.length > 1 && boxes.some(box => box.regions.size > 0)) {
            const score = (candidate: typeof grid) => Math.max(candidate.width / aspectRatio, candidate.height)
                + Math.sqrt(candidate.width * candidate.height) * .05
            for (let count = 1; count <= Math.min(boxes.length, Math.ceil(Math.sqrt(boxes.length)) * 2); count++) {
                const candidate = topologyFieldGrid(boxes, limit, count)
                if (score(candidate) < score(grid)) grid = candidate
            }
        }
        if (!fixedColumns && adaptive) {
            const height = adaptive.height ?? 0
            const score = (candidate: typeof grid) => Math.max(candidate.height, height)
            // Column widths are measured independently. One wide member does
            // not require every column to reserve that member's full width.
            const maxColumns = Math.min(boxes.length, Math.floor((adaptive.width + gapX)
                / (Math.min(...boxes.map(box => box.width)) + gapX)))
            for (let count = 1; count <= maxColumns; count++) {
                const candidate = topologyFieldGrid(boxes, adaptive.width, count)
                if (candidate.width <= adaptive.width && (score(candidate) < score(grid)
                    || score(candidate) === score(grid) && candidate.width < grid.width)) grid = candidate
            }
        }
        if (placement?.recordColumns) {
            let compactColumns: number | undefined
            if (compactRouter && grid.rows !== 2) {
                const candidate = topologyFieldGrid(boxes, limit, Math.ceil(boxes.length / 2), columnGap)
                if (candidate.width <= (adaptive?.width ?? limit)) compactColumns = candidate.columns
            }
            placement.recordColumns(laneID, grid.columns, compactColumns)
        }
        if (ink) grid = topologyFieldGrid(boxes, limit, grid.columns, columnGap, beforeSlots, ink)
        const result = empty()
        boxes.forEach((box, index) => place(result, box, grid.positions[index].x, grid.positions[index].y))
        result.width = grid.width; result.height = grid.height
        if (ink && boxes.length > 1) result.firstMemberTop = Math.min(...ink.slice(0, grid.columns).map(bounds => bounds.top))
        return result
    }
    const hostColumnGap = (members: FieldLayoutNode[], boxes: Box[], limit: number) => {
        if (!foldedOverview || boxes.length < 2 || !members.every(isPhysicalHost)) return gapX
        const sparePerGap = (limit - boxes.reduce((total, box) => total + box.width, 0)) / (boxes.length - 1)
        return Math.max(gapX, Math.min(foldedOverviewHostGap, sparePerGap))
    }
    const bands = (items: FieldLayoutNode[]) => {
        const result = new Map<number, FieldLayoutNode[]>()
        items.forEach(node => { const list = result.get(node.weight) || []; list.push(node); result.set(node.weight, list) })
        return Array.from(result).sort(([a], [b]) => a - b)
    }
    const measured = new Map<string, Box>()
    const childBands = new Map<string, Array<{ weight: number; box: Box }>>()
    const measure = (node: FieldLayoutNode): Box => {
        const cached = measured.get(node.id)
        if (cached) return cached
        const result = empty()
        measured.set(node.id, result)
        const nodeBands = bands(children.get(node.id) || [])
        const parent = byID.get(parents.get(node.id) || '')
        const host = isPhysicalHost(node)
        const portColumns = domain === 'infrastructure' && !horizontal && node.container && node.expanded && node.type === 'switchport'
            ? options.switchPortGridColumns : undefined
        const adaptiveGroup = trial && node.container && node.expanded && parent?.type === 'host' && !parent.container
        const singleGroupInBand = adaptiveGroup && nodeBands.length === 1
            && children.get(parent!.id)!.filter(sibling => sibling.weight === node.weight).length === 1
        const sharedHeight = singleGroupInBand ? trial?.sharedHeights?.get(node.weight) : undefined
        const lanes = nodeBands.map(([weight, slots]) => {
            // Pack the original winning order before reserving row heights.
            // A padded nested frame must contribute height to its actual slot.
            const members = slotMembers.size ? slots.map(member => slotMembers.get(member.id) ?? member) : slots
            const laneID = JSON.stringify([node.id, weight])
            const grid = lockedGrids.get(laneID)
            const reserve = placement?.fanoutPadding?.get(node.id)?.beforeMembers
            const packingFor = (ordered: FieldLayoutNode[], boxes: Box[]) => ({
                beforeSlots: reserve && ordered.map(member => reserve.get(member.id) || 0),
                ink: uniformMembers.has(ordered[0].id) ? ordered.map((member, index) => memberInk(member, boxes[index])) : undefined
            })
            if (grid) {
                const ordered = grid.order.map(id => byID.get(id)!), boxes = ordered.map(measure)
                return { weight, distinctFromParent: weight !== node.weight,
                    box: pack(laneID, boxes, widthLimit - padding * 2, grid.columns, undefined, gapX, false, packingFor(ordered, boxes)) }
            }
            // Real child resources may share their parent's display weight
            // (VM and its NIC). A group header and its members share a tier.
            const distinctFromParent = weight !== node.weight || !node.container && members.some(member => member.type !== node.type)
            const adaptive = trial && ((adaptiveGroup && members.length >= 4) || (host && trial.compactBands && members.length > 1))
                ? { width: trial.width - padding * 2,
                    height: sharedHeight === undefined ? undefined : sharedHeight - node.height - padding * 2 - 24 } : undefined
            const boxes = members.map(measure), limit = widthLimit - padding * 2
            if (portColumns && members.length >= 4 && members.every(member => member.type === 'switchport' && !member.container)) {
                const widest = Math.max(...boxes.map(box => box.width))
                const capacity = Math.floor((limit + gapX) / (widest + gapX))
                const columns = Math.max(1, Math.min(portColumns, Math.ceil(members.length / 2), capacity))
                return { weight, distinctFromParent, box: pack(laneID, boxes, limit, columns, undefined, gapX, false, packingFor(members, boxes)) }
            }
            // Three like leaves under a real node read as one branch. The
            // square grid would leave the third alone under the first.
            const threeLeafRow = domain === 'infrastructure' && !horizontal
                && !node.container && !node.region && !host && node.type !== 'switch'
                && nodeBands.length === 1 && members.length === 3
                && members.every(member => !member.container && !member.region
                    && !children.has(member.id) && member.type === members[0].type
                    && member.width === members[0].width && member.height === members[0].height)
                && boxes.length * boxes[0].width + (boxes.length - 1) * gapX <= limit
            const compactRouter = !!placement?.recordColumns && node.container && node.expanded
                && node.type === 'libvirt' && node.weight === 7070 && weight === node.weight && nodeBands.length === 1
                && members.length >= 6 && members.length <= 10
                && members.every((member, index) => member.groupID === node.id && member.type === node.type
                    && !member.container && boxes[index].positions.size === 1)
            return { weight, distinctFromParent, box: pack(laneID, boxes, limit,
                domain === 'infrastructure' && members.some(isPhysicalHost)
                    ? horizontal ? 1 : hostColumns(members.length) : threeLeafRow ? members.length : undefined,
                adaptive, hostColumnGap(members, boxes, limit), compactRouter, packingFor(members, boxes)) }
        })
        childBands.set(node.id, lanes)
        const hasChildren = lanes.length > 0
        const inset = hasChildren ? padding : 0
        // The cluster caption belongs inside its ownership frame. Reserve the
        // same fixed band the renderer uses, even at 33%; zoom never repacks it.
        const header = domain === 'kubernetes' && node.region && hasChildren
            ? topologyTokens.canvas.regionHeaderHeight : 0
        // Keep the icon on its row when the member's own children are expanded.
        const keepRowTop = uniformMembers.has(node.id) || parent?.container && !node.container
            && lockedGrids.has(JSON.stringify([parent.id, node.weight]))
        const topInset = keepRowTop ? 0 : inset
        if (horizontal && hasChildren) {
            // Change hierarchy direction, not glyphs or the 2D member grid.
            // An expanded group retains a top header and its children below;
            // distinct hierarchy bands advance to the right inside that area.
            const contentWidth = lanes.reduce((sum, lane) => sum + lane.box.width, 0) + bandGap * (lanes.length - 1)
            result.width = (node.container ? Math.max(node.width, contentWidth) : node.width + bandGap + contentWidth) + inset * 2
            const contentTop = node.container ? Math.max(node.height + 24,
                ...lanes.map(({ box }) => box.firstMemberTop === undefined ? 0 : groupRouteRunway - inset - box.firstMemberTop)) : 0
            result.height = contentTop
                + Math.max(node.container ? 0 : node.height, ...lanes.map(lane => lane.box.height)) + inset * 2
            result.positions.set(node.id, { x: inset + node.width / 2, y: topInset + node.height / 2 })
            let x = inset + (node.container ? 0 : node.width + bandGap)
            lanes.forEach(lane => {
                place(result, lane.box, x, inset + contentTop)
                x += lane.box.width + bandGap
            })
            if (node.container || node.region) result.regions.set(node.id, {
                id: node.id, nodeIDs: Array.from(result.positions.keys()).filter(id => id !== node.id),
                left: 0, right: result.width, top: 0, bottom: result.height })
            return result
        }
        result.width = Math.max(node.width, ...lanes.map(lane => lane.box.width)) + inset * 2
        let y = header + topInset + node.height
        result.positions.set(node.id, { x: node.container && hasChildren ? inset + node.width / 2 : result.width / 2,
            y: header + topInset + node.height / 2 })
        const fanout = node.container && node.expanded && hasChildren ? placement?.fanoutPadding?.get(node.id) : undefined
        y += fanout?.top || 0
        lanes.forEach((lane, index) => {
            const betweenTiers = index > 0 || lane.distinctFromParent
            y += placement?.spaceTiers && betweenTiers ? tierGap : node.container && !index ? 24 : bandGap
            if (!index && lane.box.firstMemberTop !== undefined)
                y = Math.max(y, groupRouteRunway + (fanout?.top || 0) - lane.box.firstMemberTop)
            place(result, lane.box, (result.width - lane.box.width) / 2, y)
            y += lane.box.height
        })
        result.height = y + inset + (fanout?.bottom || 0)
        if (hasChildren && (node.container || node.region)) result.regions.set(node.id, {
            id: node.id, nodeIDs: Array.from(result.positions.keys()).filter(id => id !== node.id),
            left: 0, right: result.width, top: 0, bottom: result.height })
        return result
    }
    nodes.forEach(measure)

    if (domain === 'infrastructure') {
        // Host lanes share vertical boundaries, not flextree's independently
        // drifting centers. Empty lanes retain only the space needed by a real
        // sibling host; historical weights never allocate empty rows.
        const hosts = nodes.filter(isPhysicalHost)
        const heights = new Map<number, number>()
        hosts.forEach(host => childBands.get(host.id)?.forEach(lane =>
            heights.set(lane.weight, Math.max(heights.get(lane.weight) || 0, horizontal ? lane.box.width : lane.box.height))))
        heights.forEach((height, weight) => measuredHeights?.set(weight, height))
        const weights = Array.from(heights.keys()).sort((a, b) => a - b)
        hosts.forEach(host => {
            const lanes = childBands.get(host.id) || []
            // A host without displayed descendants is an ordinary icon node.
            // Do not reserve other hosts' lanes or create an empty Fit envelope.
            if (!lanes.length) return
            const lastWeight = Math.max(...lanes.map(lane => lane.weight))
            const old = measured.get(host.id)!, result = empty()
            if (horizontal) {
                // Parallel host rows share actual hierarchy columns. A folded
                // host above returned early: no empty lane or frame is added.
                result.height = Math.max(host.height, ...lanes.map(lane => lane.box.height)) + padding * 2
                result.positions.set(host.id, { x: padding + host.width / 2, y: padding + host.height / 2 })
                let x = padding + host.width
                weights.filter(weight => weight <= lastWeight).forEach(weight => {
                    x += bandGap
                    const lane = childBands.get(host.id)?.find(lane => lane.weight === weight)
                    if (lane) place(result, lane.box, x, padding)
                    x += heights.get(weight)!
                })
                result.width = x + padding
                result.regions.set(host.id, { id: host.id, nodeIDs: Array.from(result.positions.keys()).filter(id => id !== host.id),
                    left: 0, right: result.width, top: 0, bottom: result.height })
                measured.set(host.id, result)
                return
            }
            result.width = old.width
            // Anchor the host and each layer to a shared left inset. Expanding
            // its own grid no longer recenters the host/earlier layer bands.
            // Other hosts move only when the enlarged lane needs their space.
            result.positions.set(host.id, { x: hostLanes ? padding + host.width / 2 : result.width / 2, y: padding + host.height / 2 })
            let y = padding + host.height
            weights.filter(weight => weight <= lastWeight).forEach(weight => {
                y += tierGap
                const lane = childBands.get(host.id)?.find(lane => lane.weight === weight)
                if (lane) place(result, lane.box, hostLanes ? padding : (result.width - lane.box.width) / 2, y)
                y += heights.get(weight)!
            })
            result.height = y + padding
            result.regions.set(host.id, { id: host.id, nodeIDs: Array.from(result.positions.keys()).filter(id => id !== host.id),
                left: 0, right: result.width, top: 0, bottom: result.height })
            measured.set(host.id, result)
        })
        // Re-measure ancestors after host alignment; their descendants retain
        // the measured boxes, including any enclosing synthetic host group.
        const rebuild = (node: FieldLayoutNode): Box => {
            if (isPhysicalHost(node)) return measured.get(node.id)!
            const nested = children.get(node.id) || []
            nested.forEach(rebuild)
            measured.delete(node.id)
            return measure(node)
        }
        ;(children.get('') || []).forEach(rebuild)
    }
    const result = empty()
    let y = 0
    const roots = children.get('') || []
    const rootBands = bands(roots).map(([weight, members]) => {
        const boxes = members.map(node => measured.get(node.id)!)
        return { weight, members, box: pack(JSON.stringify(['', weight]), boxes, widthLimit,
            domain === 'infrastructure' && members.some(node => node.type === 'host') ? horizontal ? 1 : hostColumns(members.length) : undefined,
            undefined, hostColumnGap(members, boxes, widthLimit)) }
    })
    result.width = Math.max(0, ...rootBands.map(lane => lane.box.width))
    const hostIDs = new Set(nodes.filter(isPhysicalHost).map(node => node.id))
    const hostBand = hostLanes ? rootBands.find(lane => Array.from(lane.box.positions.keys()).some(id => hostIDs.has(id))) : undefined
    const hostCenters = hostBand ? Array.from(hostBand.box.positions).filter(([id]) => hostIDs.has(id)).map(([, point]) => point.x) : []
    const hostCenter = hostCenters.length ? (Math.min(...hostCenters) + Math.max(...hostCenters)) / 2 : undefined
    let columnX = 0
    rootBands.forEach(lane => {
        if (horizontal) {
            place(result, lane.box, columnX, 96)
            columnX += lane.box.width + bandGap
            y = Math.max(y, lane.box.height + 96 + bandGap)
            return
        }
        // Do not center all root bands on the widest newly expanded host.
        // Their left origin stays fixed; no historical empty reservation.
        const left = hostLanes ? hostBand && hostCenter !== undefined && lane.weight < hostBand.weight
            ? Math.max(0, hostCenter - lane.box.width / 2) : 0 : (result.width - lane.box.width) / 2
        place(result, lane.box, left, y)
        result.width = Math.max(result.width, left + lane.box.width)
        y += lane.box.height + tierGap
    })
    result.height = Math.max(0, y - (horizontal ? bandGap : tierGap))
    if (horizontal) result.width = Math.max(0, columnX - bandGap)
    const plan: TopologyFieldPlan = { positions: result.positions, regions: result.regions, bounds: nodes.length
        ? { left: 0, right: result.width, top: 0, bottom: result.height } : undefined }
    placement?.orderedRegions?.forEach(({ nodeIDs }, id) => {
        const region = plan.regions.get(id)
        if (region) region.nodeIDs = nodeIDs
    })
    if (horizontal) plan.orientation = 'horizontal'
    if (placement?.fanoutPadding) plan.fanoutPadding = placement.fanoutPadding
    if (!relations.length) {
        if (placement?.orderResults) plan.edgeOrder = placement.orderResults
        return finish(plan)
    }
    const groups: FieldOrderGroup[] = []
    nodes.filter(node => node.container && node.expanded).forEach(owner => {
        const cohorts = new Map<string, FieldLayoutNode[]>()
        const members = children.get(owner.id) || []
        members.forEach(member => {
            if (lockedGrids.size && lockedGrids.has(JSON.stringify([owner.id, member.weight]))) return
            const box = measured.get(member.id)!
            // Same ownership, layer, kind and complete rectangle only. A VM
            // with an open NIC subtree cannot trade places with a small icon.
            const key = JSON.stringify([member.weight, member.type, member.container, member.width, member.height, box.width, box.height])
            const cohort = cohorts.get(key) || []; cohort.push(member); cohorts.set(key, cohort)
        })
        cohorts.forEach(members => { if (members.length > 1) groups.push({ id: owner.id,
            relationKinds: domain === 'infrastructure' ? ['physical', 'virtual'] : ['scheduling', 'storage', 'reference'], units: members.map(member => {
            const box = measured.get(member.id)!
            return { id: member.id, nodeIDs: Array.from(box.positions.keys()), width: box.width, height: box.height }
        }) }) })
    })
    const ordered = optimizeTopologyFieldOrder(nodes, groups, relations, plan.positions)
    placement?.recordOrder?.(ordered.placements)
    applyFieldOrderPositions(plan, ordered.positions)
    plan.edgeOrder = ordered.results
    return finish(plan)
}

function applyFieldOrderPositions(plan: TopologyFieldPlan, positions: Map<string, FieldPoint>) {
    // Translate complete subtree rectangles, including nested frame bounds.
    // The parent frame, row/column slots and overall Fit envelope never grow.
    plan.regions.forEach(region => {
        const before = plan.positions.get(region.id)!, after = positions.get(region.id)!
        const dx = after.x - before.x, dy = after.y - before.y
        region.left += dx; region.right += dx; region.top += dy; region.bottom += dy
    })
    plan.positions = positions
}

/** Reuse the Bézier implementation from 373abf2. Only replace the former
 * rectangular card bounds with the current icon center/diameter or header.
 * Mid-side ports also lie on circles and rounded-square icons. */
export function topologyFieldConnection(source: { x: number; y: number; width: number; height: number; icon: boolean; iconRadius?: number; iconOffsetY?: number; iconCornerRadius?: number },
    target: { x: number; y: number; width: number; height: number; icon: boolean; iconRadius?: number; iconOffsetY?: number; iconCornerRadius?: number }) {
    const bounds = (node: typeof source) => node.icon
        ? { x: node.x, y: node.y + (node.iconOffsetY ?? -28), width: (node.iconRadius ?? 26) * 2, height: (node.iconRadius ?? 26) * 2 }
        : { x: node.x, y: node.y, width: node.width, height: node.height }
    return topologyCardEdge(bounds(source), bounds(target))
}

export const topologyFieldRegionPath = (region: FieldBounds) => {
    const { left: l, right: r, top: t, bottom: b } = region, radius = 20
    return `M${l + radius},${t} H${r - radius} Q${r},${t} ${r},${t + radius} V${b - radius} Q${r},${b} ${r - radius},${b} H${l + radius} Q${l},${b} ${l},${b - radius} V${t + radius} Q${l},${t} ${l + radius},${t} Z`
}
