import { VM_DENSE_TILE_SIZE, VM_DENSE_TILE_GAP } from './InfrastructureVMSemanticZoom'
import { INFRASTRUCTURE_TRAFFIC_LANE_GAP } from './TopologyLaneSpacing'
import { RoutingCard, RoutingEdge, CompactRoute, RoutePoint, routeCompactEdges,
    compactRouteFromPoints, routeCardHits, routeCrossings, sampleCardEdge, translateCompactRoute, segmentHitsCard } from './InfrastructureCompactRouting'
import { infrastructureVMBundles, InfrastructureVMBundle } from './InfrastructureVMBundles'
import { topologyBranchOffsets } from './TopologyBranchSpacing'

export type InfrastructureVMLayoutMode = 'linear' | 'compact'
export interface CompactLayoutNode extends RoutingCard {
    parentID?: string; hostID?: string; type: string; weight: number; manager?: string; group?: boolean
    bridgeIDs?: string[]; vmOwnerID?: string
}
export interface CompactLayoutStats {
    width: number; height: number; fitScale: number; crossings: number; cardHits: number; overlaps: number
}
export interface InfrastructureCompactPlan {
    positions: Map<string, RoutePoint>
    routes: Map<string, CompactRoute>
    movedIDs: Set<string>
    vmRows: Map<string, number>
    hostAnchors: Map<string, RoutePoint>
    bundles: InfrastructureVMBundle[]
    wrappedVMs: number
    rowCount: number
    viewportWidth: number
    reason: 'compact' | 'space' | 'connections' | 'obstacles'
    before: CompactLayoutStats
    after: CompactLayoutStats
}

/** Discover the closest real bridges through NIC relations. Host ownership,
 * shared IPs, VLAN numbers and paths through other VMs never join two networks. */
export function infrastructureVMBridgeIDs(nodes: Array<{ id: string; type: string; parentID?: string; manager?: string }>,
    edges: RoutingEdge[]): Map<string, string[]> {
    const byID = new Map(nodes.map(node => [node.id, node])), neighbors = new Map<string, Set<string>>()
    const add = (a: string, b: string) => {
        if (!neighbors.has(a)) neighbors.set(a, new Set())
        neighbors.get(a)!.add(b)
    }
    const relate = (a: string, b: string) => { add(a, b); add(b, a) }
    edges.forEach(edge => relate(edge.sourceID, edge.targetID))
    nodes.forEach(node => { if (node.parentID) relate(node.id, node.parentID) })
    const bridges = new Set(['bridge', 'ovsbridge', 'openvswitch'])
    const interfaces = new Set(['tuntap', 'tun', 'device', 'vlan', 'bond', 'port', 'switchport', 'interface', 'veth'])
    const result = new Map<string, string[]>()
    nodes.filter(node => node.type === 'libvirt' && node.manager !== 'k8s').forEach(vm => {
        const found = new Set<string>(), visited = new Set<string>([vm.id]), queue = [vm.id]
        for (let i = 0; i < queue.length; i++) for (const id of neighbors.get(queue[i]) || []) {
            if (visited.has(id)) continue
            visited.add(id)
            const node = byID.get(id)
            if (!node || node.manager === 'k8s') continue
            if (bridges.has(node.type)) found.add(id)
            else if (interfaces.has(node.type)) queue.push(id)
        }
        result.set(vm.id, Array.from(found).sort())
    })
    return result
}

const visible = (nodes: CompactLayoutNode[]) => nodes.filter(node => node.width > 0 && node.height > 0)
const extent = (nodes: RoutingCard[]) => ({
    left: Math.min(...nodes.map(node => node.x - node.width / 2)), right: Math.max(...nodes.map(node => node.x + node.width / 2)),
    top: Math.min(...nodes.map(node => node.y - node.height / 2 - (node.above || 0))),
    bottom: Math.max(...nodes.map(node => node.y + node.height / 2 + (node.below || 0)))
})
export const compactCardOverlaps = (nodes: RoutingCard[]) => {
    let count = 0
    const boxes = nodes.map(node => ({ left: node.x - node.width / 2, right: node.x + node.width / 2,
        top: node.y - node.height / 2 - (node.above || 0), bottom: node.y + node.height / 2 + (node.below || 0) }))
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = boxes[i], b = boxes[j]
        if (Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.01
            && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.01) count++
    }
    return count
}
const sceneSize = (cards: RoutingCard[], viewport: { width: number; height: number }) => {
    const bounds = cards.length ? extent(cards) : { left: 0, right: 0, top: 0, bottom: 0 }, width = bounds.right - bounds.left, height = bounds.bottom - bounds.top
    return { width, height, fitScale: Math.min(1, 0.65 / Math.max(width / Math.max(320, viewport.width), height / Math.max(240, viewport.height))) }
}

/** Folding a VM row must also release the old horizontal spacers in its
 * upper lanes. Translate each occupied lane as a unit; never reorder cards. */
export function alignInfrastructureHostLanes(nodes: CompactLayoutNode[], anchors: Map<string, RoutePoint>) {
    const lanes = new Map<string, CompactLayoutNode[]>(), shifts = new Map<string, number>(), vertical = new Map<string, number>()
    const vmCards = visible(nodes.filter(node => node.weight === 7080 || !!node.vmOwnerID))
    const vmBottom = vmCards.length ? extent(vmCards).bottom : -Infinity
    nodes.forEach(node => {
        const host = node.type === 'host' && !node.group ? node.id : node.hostID
        // VM ownership blocks (including expanded NICs) keep their internal
        // coordinates. Other host lanes, even low-priority collector objects
        // below the VM lane, must release their old one-row spacers as well.
        if (!host || !anchors.has(host) || node.weight === 7080 || node.vmOwnerID) return
        const key = `${host}:${node.weight}`
        lanes.set(key, [...lanes.get(key) || [], node])
    })
    lanes.forEach(lane => {
        const cards = visible(lane)
        if (!cards.length) return
        const host = cards[0].type === 'host' && !cards[0].group ? cards[0].id : cards[0].hostID!
        const bounds = extent(cards), dx = anchors.get(host)!.x - (bounds.left + bounds.right) / 2
        const dy = cards[0].weight > 7080 ? Math.max(0, vmBottom + INFRASTRUCTURE_TRAFFIC_LANE_GAP - bounds.top) : 0
        lane.forEach(node => { shifts.set(node.id, dx); vertical.set(node.id, dy) })
    })
    return { nodes: nodes.map(node => ({ ...node, x: node.x + (shifts.get(node.id) || 0), y: node.y + (vertical.get(node.id) || 0) })), shifts, vertical }
}
const stats = (nodes: CompactLayoutNode[], edges: RoutingEdge[], paths: Map<string, RoutePoint[]>, viewport: { width: number; height: number }): CompactLayoutStats => {
    const cards = visible(nodes)
    return { ...sceneSize(cards, viewport),
        overlaps: compactCardOverlaps(cards), // Infrastructure hierarchy guides are hidden; assess displayed traffic crossings.
        crossings: routeCrossings(edges.filter(edge => !edge.hierarchy), paths),
        cardHits: edges.filter(edge => !edge.hierarchy).reduce((total, edge) => total + routeCardHits(edge, paths.get(edge.id) || [], cards), 0) }
}

/** Keep drilldown cards under their owner. Invisible alignment wrappers do not
 * add a visual row; sibling NICs and their groups reserve their own block. */
const vmBlock = (vm: CompactLayoutNode, children: Map<string, CompactLayoutNode[]>) => {
    const points = new Map<string, RoutePoint>(), members: CompactLayoutNode[] = []
    const collect = (node: CompactLayoutNode) => { members.push(node); (children.get(node.id) || []).forEach(collect) }
    collect(vm)
    const visibleChildren = (node: CompactLayoutNode): CompactLayoutNode[] => (children.get(node.id) || [])
        .reduce((all, child) => all.concat(child.width > 0 ? [child] : visibleChildren(child)), [] as CompactLayoutNode[])
    const measure = (node: CompactLayoutNode): { width: number; bottom: number; points: Map<string, RoutePoint> } => {
        const nested = visibleChildren(node).sort((a, b) => a.x - b.x || a.id.localeCompare(b.id)).map(child => ({ child, block: measure(child) }))
        const width = Math.max(node.width, nested.reduce((sum, item) => sum + item.block.width, 0) + Math.max(0, nested.length - 1) * 32)
        const ownBottom = node.height / 2 + (node.below || 0), layout = new Map<string, RoutePoint>([[node.id, { x: 0, y: 0 }]])
        let cursor = -nested.reduce((sum, item) => sum + item.block.width, 0) / 2 - Math.max(0, nested.length - 1) * 16
        let bottom = ownBottom
        nested.forEach(({ child, block }) => {
            const x = cursor + block.width / 2, y = ownBottom + 48 + child.height / 2 + (child.above || 0)
            block.points.forEach((point, id) => layout.set(id, { x: point.x + x, y: point.y + y }))
            bottom = Math.max(bottom, y + block.bottom); cursor += block.width + 32
        })
        return { width, bottom, points: layout }
    }
    measure(vm).points.forEach((point, id) => points.set(id, point))
    const parents = new Map(members.map(node => [node.id, node]))
    members.filter(node => node.width === 0).forEach(node => {
        let parent = node.parentID && parents.get(node.parentID)
        while (parent && parent.width === 0) parent = parent.parentID && parents.get(parent.parentID)
        const anchor = parent && points.get(parent.id)
        if (parent && anchor) points.set(node.id, { x: anchor.x, y: anchor.y + parent.height / 2 + (parent.below || 0) + 24 })
    })
    return { nodes: members, points, bounds: extent(visible(members).map(node => ({ ...node, ...points.get(node.id)! }))) }
}

/** Reuse the existing scene, preserving every non-VM ancestor. Width-limited
 * rows continue downward, keeping each VM and its drilldown in one unit. */
export function infrastructureCompactLayout(nodes: CompactLayoutNode[], edges: RoutingEdge[],
    viewport: { width: number; height: number }, previous?: InfrastructureCompactPlan): InfrastructureCompactPlan {
    const byID = new Map(nodes.map(node => [node.id, node])), children = new Map<string, CompactLayoutNode[]>()
    nodes.forEach(node => { if (node.parentID) children.set(node.parentID, [...children.get(node.parentID) || [], node]) })
    const originalPaths = new Map(edges.map(edge => [edge.id, sampleCardEdge(byID.get(edge.sourceID)!, byID.get(edge.targetID)!, edge.hierarchy)]))
    const before = stats(nodes, edges, originalPaths, viewport)
    const result: InfrastructureCompactPlan = { positions: new Map(nodes.map(node => [node.id, { x: node.x, y: node.y }])),
        routes: new Map(), movedIDs: new Set(), vmRows: new Map(), hostAnchors: new Map(), bundles: [], wrappedVMs: 0, rowCount: 1, viewportWidth: viewport.width, reason: 'space', before, after: before }
    const hosts = new Map<string, CompactLayoutNode[]>()
    nodes.filter(node => node.width > 0 && !node.group && node.type === 'libvirt' && node.weight === 7080 && node.manager !== 'k8s').forEach(node => {
        const key = node.hostID || node.parentID || '__root__'
        hosts.set(key, [...hosts.get(key) || [], node])
    })
    const subtree = (node: CompactLayoutNode): CompactLayoutNode[] => [node, ...(children.get(node.id) || [])
        .reduce((all, child) => all.concat(subtree(child)), [] as CompactLayoutNode[])]
    let current = nodes.map(node => ({ ...node })), currentPaths = originalPaths
    const hostEntries = Array.from(hosts).sort(([a], [b]) => a.localeCompare(b))
    for (const [hostID, vms] of hostEntries) {
        if (vms.length < 2) continue
        // Dense multi-homing offers no defensible nearest-bridge grouping.
        if (vms.filter(vm => (vm.bridgeIDs || []).length > 1).length > vms.length / 2) { result.reason = 'connections'; continue }
        const originalOrder = new Map(vms.slice().sort((a, b) => a.x - b.x || a.id.localeCompare(b.id)).map((vm, index) => [vm.id, index]))
        const rank = (vm: CompactLayoutNode) => {
            const positions = (vm.bridgeIDs || []).map(id => byID.get(id)?.x).filter((x): x is number => x !== undefined).sort((a, b) => a - b)
            return positions.length ? positions[Math.floor(positions.length / 2)] : vm.x
        }
        const ordered = vms.slice().sort((a, b) => rank(a) - rank(b)
            || (a.bridgeIDs || []).join('|').localeCompare((b.bridgeIDs || []).join('|'))
            || originalOrder.get(a.id)! - originalOrder.get(b.id)!)
        const blocks = new Map(vms.map(vm => [vm.id, vmBlock(vm, children)]))
        const hasVisibleNICs = nodes.some(node => node.width > 0 && vms.some(vm => vm.id === node.vmOwnerID))
        // Other hosts retain their existing coordinates. Their collapsed cards
        // can still define the full-scene width after this VM branch shrinks.
        // Measure the benefit in the affected host, while requiring the whole
        // scene's cards and ownership regions remain clear.
        const owner = byID.get(hostID)
        // Evaluate the ownership blocks being folded. Upper host lanes are
        // aligned only after acceptance; their obsolete one-row spacers must
        // not veto a genuine VM-width improvement. Whole-scene collision and
        // routing checks below still include every ancestor and other host.
        const ownedIDs = new Set(vms.reduce<CompactLayoutNode[]>((all, vm) => all.concat(subtree(vm)), []).map(node => node.id))
        const branchBefore = sceneSize(visible(current.filter(node => ownedIDs.has(node.id))), viewport)
        const blockWidth = (vm: CompactLayoutNode) => blocks.get(vm.id)!.bounds.right - blocks.get(vm.id)!.bounds.left
        // Target readable cards at roughly 40% zoom, reserving the group
        // summary at the left. At most eight VM units share a row, while wide
        // NIC drilldowns can consume several normal card slots.
        const rowBudget = Math.max(Math.max(...vms.map(blockWidth)), viewport.width / 0.4 - 620)
        const packRows = (items: CompactLayoutNode[]) => {
            const rows: CompactLayoutNode[][] = [[]]
            let width = 0
            for (const vm of items) {
                const size = blockWidth(vm), row = rows[rows.length - 1]
                if (row.length && (row.length >= 8 || width + 64 + size > rowBudget)) {
                    rows.push([]); width = 0
                }
                const next = rows[rows.length - 1]
                width += (next.length ? 64 : 0) + size
                next.push(vm)
            }
            return rows
        }
        const continuing = !!previous?.vmRows && previous.viewportWidth === viewport.width && vms.every(vm => previous!.vmRows.has(vm.id))
        const retainedRows = continuing ? Array.from(new Set(vms.map(vm => previous!.vmRows.get(vm.id)!))).sort((a, b) => a - b)
            .map(row => vms.filter(vm => previous!.vmRows.get(vm.id) === row)
                .sort((a, b) => previous!.positions.get(a.id)!.x - previous!.positions.get(b.id)!.x || a.id.localeCompare(b.id))) : []
        const candidates = continuing ? [retainedRows] : [packRows(ordered),
            packRows(vms.slice().sort((a, b) => originalOrder.get(a.id)! - originalOrder.get(b.id)!))]
        const checked = new Set<string>()
        let best: { nodes: CompactLayoutNode[]; paths: Map<string, RoutePoint[]>; routes: Map<string, CompactRoute>; moved: Set<string>; metrics: CompactLayoutStats; rows: CompactLayoutNode[][]; anchor: RoutePoint } | undefined
        for (const rows of candidates) {
            if (rows.length < 2 || rows.some(row => !row.length)) continue
            const partition = rows.map(row => row.map(vm => vm.id).join('|')).join('\n')
            if (checked.has(partition)) continue
            checked.add(partition)
            const positions = new Map(current.map(node => [node.id, { x: node.x, y: node.y }]))
            const bounds = extent(vms.map(vm => ({ ...vm, ...(continuing ? previous!.positions.get(vm.id)! : {}) })))
            const retainedAnchor = continuing ? previous!.hostAnchors?.get(hostID) : undefined
            const previousHost = continuing ? previous!.positions.get(hostID) : undefined
            const center = retainedAnchor ? retainedAnchor.x + (owner && previousHost ? owner.x - previousHost.x : 0)
                : (bounds.left + bounds.right) / 2, moved = new Set<string>()
            let firstY = retainedAnchor?.y ?? (continuing ? Math.min(...rows[0].map(vm => previous!.positions.get(vm.id)!.y)) : Math.min(...vms.map(vm => vm.y)))
            // A retained anchor must respect the deepest router/NIC in any
            // host. Otherwise another host keeps its old user row inside the
            // expanded router lane, leaving no common horizontal boundary.
            const upper = visible(current.filter(node => node.weight < 7080))
            if (upper.length) firstY = Math.max(firstY, extent(upper).bottom + INFRASTRUCTURE_TRAFFIC_LANE_GAP
                - Math.min(...rows[0].map(vm => blocks.get(vm.id)!.bounds.top)))
            const rowBottoms: number[] = []
            let rowY = firstY
            rows.forEach((row, rowIndex) => {
                if (rowIndex) rowY = rowBottoms[rowIndex - 1] + INFRASTRUCTURE_TRAFFIC_LANE_GAP
                    - Math.min(...row.map(vm => blocks.get(vm.id)!.bounds.top))
                const width = row.reduce((sum, vm) => sum + blockWidth(vm), 0) + (row.length - 1) * 64
                let cursor = center - width / 2
                row.forEach(vm => {
                    const block = blocks.get(vm.id)!, dx = cursor - block.bounds.left
                    block.nodes.forEach(node => { const point = block.points.get(node.id)!
                        positions.set(node.id, { x: point.x + dx, y: point.y + rowY }); moved.add(node.id) })
                    cursor += blockWidth(vm) + 64
                })
                rowBottoms.push(rowY + Math.max(...row.map(vm => blocks.get(vm.id)!.bounds.bottom)))
            })
            // The existing VM group card is a summary of this block, not an
            // unrelated object at the old one-row left edge.
            const siblingParents = new Set(vms.map(vm => vm.parentID))
            const summaries = current.filter(node => node.group && node.type === 'libvirt' && node.weight === 7080
                && (node.hostID === hostID || siblingParents.has(node.parentID)))
            const rowLeft = Math.min(...rows[0].map(vm => positions.get(vm.id)!.x + blocks.get(vm.id)!.bounds.left))
            const rowTop = Math.min(...rows[0].map(vm => positions.get(vm.id)!.y + blocks.get(vm.id)!.bounds.top))
            let summaryRight = rowLeft - 64
            summaries.forEach(summary => {
                positions.set(summary.id, { x: summaryRight - summary.width / 2, y: rowTop + summary.height / 2 + (summary.above || 0) })
                moved.add(summary.id); summaryRight -= summary.width + 64
            })
            // Flextree's skipped-level spacers may sit inside a router card.
            // They are routing points, not objects: move only the user-lane
            // spacer chain into the free channel above the first VM row.
            const laneTop = Math.min(...rows[0].map(vm => positions.get(vm.id)!.y - vm.height / 2 - (vm.above || 0))) - (hasVisibleNICs ? 40 : 18)
            vms.forEach(vm => {
                let parent = vm.parentID && byID.get(vm.parentID)
                while (parent && parent.width === 0 && parent.weight >= 7080) {
                    positions.set(parent.id, { x: center, y: laneTop }); moved.add(parent.id)
                    parent = parent.parentID && byID.get(parent.parentID)
                }
            })
            const candidate = current.map(node => ({ ...node, ...positions.get(node.id)! }))
            if (compactCardOverlaps(visible(candidate)) > before.overlaps) { result.reason = 'obstacles'; continue }
            // Structural guides retain their hierarchy and SVG endpoints, but
            // are not painted as Infrastructure traffic. Routing their hidden
            // ports needlessly enlarged the obstacle grid and vetoed rows.
            const incident = edges.filter(edge => !edge.hierarchy && (moved.has(edge.sourceID) || moved.has(edge.targetID)))
            const trackYs: number[] = []
            rowBottoms.slice(0, -1).forEach(bottom => trackYs.push(...Array.from({ length: 4 }, (_, i) => bottom + 28 + i * 32)))
            const upperTop = Math.min(...vms.map(vm => vm.y - vm.height / 2 - (vm.above || 0)))
            trackYs.push(...Array.from({ length: 12 }, (_, i) => upperTop - 28 - i * 9))
            const candidateRows = new Map(result.vmRows)
            rows.forEach((row, index) => row.forEach(vm => candidateRows.set(vm.id, index)))
            const bundles = infrastructureVMBundles(candidate, candidateRows)
            // A VM-only surface already fits inside the card's routing halo.
            // Only expanded ownership units add a new region obstacle.
            const routingBundles = bundles.filter(bundle => candidate.some(node => node.width > 0
                && node.id !== bundle.vmID && bundle.nodeIDs.includes(node.id)))
            // Other hosts can make the obstacle grid much larger although
            // this host's connections never approach them. Try its occupied
            // corridor, then validate against the complete scene before reuse.
            const incidentIDs = new Set<string>()
            incident.forEach(edge => { incidentIDs.add(edge.sourceID); incidentIDs.add(edge.targetID) })
            const corridor = extent(candidate.filter(card => incidentIDs.has(card.id)))
            const local = candidate.filter(card => incidentIDs.has(card.id)
                || (card.x + card.width / 2 >= corridor.left - 112 && card.x - card.width / 2 <= corridor.right + 112
                    && card.y + card.height / 2 + (card.below || 0) >= corridor.top - 112
                    && card.y - card.height / 2 - (card.above || 0) <= corridor.bottom + 112))
            // Adding another host must not rerun the first host's shortest-path
            // searches when its existing endpoints moved as one rigid block.
            // Validate every translated route against the new complete scene.
            let routes: Map<string, CompactRoute> | undefined
            if (continuing && previous) {
                const retained = new Map<string, CompactRoute>(), candidateByID = new Map(candidate.map(card => [card.id, card]))
                const port = (point: RoutePoint, card: RoutingCard) =>
                    (Math.abs(Math.abs(point.y - card.y) - card.height / 2) < .01 && Math.abs(point.x - card.x) <= card.width / 2 + .01)
                    || (Math.abs(Math.abs(point.x - card.x) - card.width / 2) < .01 && Math.abs(point.y - card.y) <= card.height / 2 + .01)
                for (const edge of incident) {
                    const old = previous.routes.get(edge.id), source = candidateByID.get(edge.sourceID)!, target = candidateByID.get(edge.targetID)!
                    const oldSource = previous.positions.get(edge.sourceID), oldTarget = previous.positions.get(edge.targetID)
                    if (!old || !oldSource || !oldTarget) continue
                    const dx = source.x - oldSource.x, dy = source.y - oldSource.y
                    if (Math.abs(target.x - oldTarget.x - dx) > .01 || Math.abs(target.y - oldTarget.y - dy) > .01) continue
                    const route = { ...old, ...compactRouteFromPoints(old.points.map(point => ({ x: point.x + dx, y: point.y + dy }))) }
                    if (!port(route.points[0], source) || !port(route.points[route.points.length - 1], target)
                        || routeCardHits(edge, route.points, candidate)
                        || [source, target].some(card => route.points.slice(1).some((point, i) => segmentHitsCard(route.points[i], point, { ...card, above: 0, below: 0 })))
                        || routingBundles.some(region => !region.nodeIDs.includes(edge.sourceID) && !region.nodeIDs.includes(edge.targetID)
                            && route.points.slice(1).some((point, i) => segmentHitsCard(route.points[i], point, region)))) continue
                    retained.set(edge.id, route)
                }
                if (retained.size) {
                    const pending = incident.filter(edge => !retained.has(edge.id))
                    const added = pending.length ? routeCompactEdges(local, pending, trackYs, routingBundles) : new Map<string, CompactRoute>()
                    if (added) { added.forEach((route, id) => retained.set(id, route)); routes = retained }
                }
            }
            if (!routes) routes = routeCompactEdges(local, incident, trackYs, routingBundles)
            if (local.length < candidate.length && (!routes || incident.some(edge => routeCardHits(edge, routes!.get(edge.id)!.points, candidate))))
                routes = routeCompactEdges(candidate, incident, trackYs, routingBundles)
            if (!routes) { result.reason = 'obstacles'; continue }
            const paths = new Map(currentPaths)
            routes.forEach((route, id) => paths.set(id, route.points))
            const metrics = stats(candidate, edges, paths, viewport)
            const branchAfter = sceneSize(visible(candidate.filter(node => ownedIDs.has(node.id))), viewport)
            // A local improvement need not shrink unrelated, unmoved hosts.
            // Multi-row layouts favor readable width and vertical navigation.
            // Keep the compact Fit guard for short, two-row candidates.
            // Expansion is a drilldown of an already chosen layout, not a new
            // competition against one row. Retain its partition; new cards
            // still pass the overlap and obstacle-routing checks above.
            if (!continuing && (branchAfter.width >= branchBefore.width * 0.9 || (rows.length === 2
                && (branchAfter.fitScale < branchBefore.fitScale * 1.08 || metrics.fitScale < before.fitScale - 1e-9)))) { result.reason = 'space'; continue }
            if (metrics.cardHits > before.cardHits) { result.reason = 'obstacles'; continue }
            // Longer vertical navigation introduces intersections between distinct
            // bridge branches. They must not force a many-row layout back into
            // one enormous row; card and ownership obstacles remain enforced.
            if (!continuing && rows.length === 2 && metrics.crossings > before.crossings + Math.max(2, Math.floor(edges.length * 0.03))) { result.reason = 'connections'; continue }
            if (!best || metrics.crossings < best.metrics.crossings
                || (metrics.crossings === best.metrics.crossings && metrics.fitScale > best.metrics.fitScale)) {
                best = { nodes: candidate, paths, routes, moved, metrics, rows, anchor: { x: center, y: firstY } }
            }
        }
        if (!best) continue
        current = best.nodes; currentPaths = best.paths
        best.routes.forEach((route, id) => result.routes.set(id, route))
        best.moved.forEach(id => result.movedIDs.add(id))
        best.rows.forEach((row, index) => row.forEach(vm => result.vmRows.set(vm.id, index)))
        result.hostAnchors.set(hostID, best.anchor)
        result.rowCount = Math.max(result.rowCount, best.rows.length)
        result.wrappedVMs += vms.length; result.after = best.metrics; result.reason = 'compact'
    }
    if (result.wrappedVMs) {
        const aligned = alignInfrastructureHostLanes(current, result.hostAnchors)
        if (compactCardOverlaps(visible(aligned.nodes)) <= result.after.overlaps) {
            current = aligned.nodes
            // The traffic pass routes against the final card positions. Only
            // retain preferred paths whose two endpoints translated together.
            edges.forEach(edge => {
                const route = result.routes.get(edge.id)
                if (!route) return
                const dx = aligned.shifts.get(edge.sourceID) || 0
                if (dx !== (aligned.shifts.get(edge.targetID) || 0) || aligned.vertical.get(edge.sourceID) || aligned.vertical.get(edge.targetID)) result.routes.delete(edge.id)
                else if (dx) result.routes.set(edge.id, translateCompactRoute(route, dx))
            })
            aligned.shifts.forEach((dx, id) => { if (dx) result.movedIDs.add(id) })
        }
        // The original tree packed hosts using their one-row widths. Pack the
        // final Compact silhouettes instead, translating each complete host
        // branch so its internal rows, upper lanes and ownership stay intact.
        const hostIDs = new Set(current.filter(node => node.type === 'host' && !node.group && node.manager !== 'k8s').map(node => node.id))
        if (hostIDs.size > 1) {
            const owners = new Map<string, string>()
            const currentNodes = new Map(current.map(node => [node.id, node]))
            current.forEach(node => {
                let parent: CompactLayoutNode | undefined = node
                const seen = new Set<string>()
                while (parent && !seen.has(parent.id)) {
                    seen.add(parent.id)
                    const owner = hostIDs.has(parent.id) ? parent.id : parent.hostID
                    if (owner && hostIDs.has(owner)) { owners.set(node.id, owner); break }
                    parent = currentNodes.get(parent.parentID || '')
                }
            })
            const forest = current.filter(node => owners.has(node.id)).map(node => ({
                ...node, parentID: hostIDs.has(node.id) ? undefined : owners.get(node.parentID || '') === owners.get(node.id)
                    ? node.parentID : owners.get(node.id), visible: node.width > 0, expanded: true,
                height: node.height + (node.above || 0) + (node.below || 0), y: node.y + ((node.below || 0) - (node.above || 0)) / 2
            }))
            const offsets = topologyBranchOffsets(forest, 144, true, true)
            const shift = (id: string) => offsets.get(owners.get(id) || '') || 0
            const packed = current.map(node => ({ ...node, x: node.x + shift(node.id) }))
            const bundles = infrastructureVMBundles(packed, result.vmRows)
            const proposed = new Map(Array.from(result.routes, ([id, route]) => {
                const edge = edges.find(edge => edge.id === id)!
                return [id, translateCompactRoute(route, shift(edge.sourceID))]
            }))
            const packedByID = new Map(packed.map(node => [node.id, node])), currentByID = new Map(current.map(node => [node.id, node]))
            const conflicting = edges.filter(edge => {
                // Infrastructure hierarchy guides are not drawn. They must
                // not reject compact placement of the real traffic graph.
                if (edge.hierarchy) return false
                const old = result.routes.get(edge.id)?.points || sampleCardEdge(currentByID.get(edge.sourceID)!, currentByID.get(edge.targetID)!, edge.hierarchy)
                const next = proposed.get(edge.id)?.points || sampleCardEdge(packedByID.get(edge.sourceID)!, packedByID.get(edge.targetID)!, edge.hierarchy)
                return (proposed.has(edge.id) && shift(edge.sourceID) !== shift(edge.targetID))
                    || routeCardHits(edge, next, packed) > routeCardHits(edge, old, current)
                    || bundles.some(bundle => !bundle.nodeIDs.includes(edge.sourceID) && !bundle.nodeIDs.includes(edge.targetID)
                        && next.slice(1).some((point, i) => segmentHitsCard(next[i], point, bundle)))
            })
            const rerouted = conflicting.length ? routeCompactEdges(packed, conflicting, [], bundles.filter(bundle =>
                packed.some(node => node.width > 0 && node.id !== bundle.vmID && bundle.nodeIDs.includes(node.id)))) : new Map<string, CompactRoute>()
            if (rerouted && compactCardOverlaps(visible(packed)) <= result.after.overlaps) {
                current = packed
                proposed.forEach((route, id) => result.routes.set(id, route))
                rerouted.forEach((route, id) => result.routes.set(id, route))
                result.hostAnchors.forEach((point, id) => result.hostAnchors.set(id, { ...point, x: point.x + (offsets.get(id) || 0) }))
                owners.forEach((_, id) => { if (shift(id)) result.movedIDs.add(id) })
                const paths = new Map(edges.map(edge => [edge.id, result.routes.get(edge.id)?.points
                    || sampleCardEdge(current.find(node => node.id === edge.sourceID)!, current.find(node => node.id === edge.targetID)!, edge.hierarchy)]))
                result.after = stats(current, edges, paths, viewport)
            }
        }
    }
    current.forEach(node => result.positions.set(node.id, { x: node.x, y: node.y }))
    result.bundles = infrastructureVMBundles(current, result.vmRows)
    if (result.wrappedVMs) result.reason = 'compact'
    return result
}

/** Dense semantic zoom packs real VM ownership units, independently of the
 * optional Compact layout. No connections or measurements are combined. */
export function infrastructureDenseVMLayout(nodes: CompactLayoutNode[]): Map<string, RoutePoint> {
    const positions = new Map(nodes.map(node => [node.id, { x: node.x, y: node.y }]))
    const children = new Map<string, CompactLayoutNode[]>(), hosts = new Map<string, CompactLayoutNode[]>()
    nodes.forEach(node => {
        if (node.parentID) children.set(node.parentID, [...children.get(node.parentID) || [], node])
        if (node.width > 0 && !node.group && node.type === 'libvirt' && node.weight === 7080 && node.manager !== 'k8s') {
            const key = node.hostID || node.parentID || '__root__'
            hosts.set(key, [...hosts.get(key) || [], node])
        }
    })
    hosts.forEach((vms, hostID) => {
        const blocks = vms.map(vm => ({ vm, block: vmBlock(vm, children) }))
        const columns = Math.min(10, Math.max(1, Math.ceil(Math.sqrt(vms.length * 1.6))))
        const budget = Math.max(VM_DENSE_TILE_SIZE * columns + VM_DENSE_TILE_GAP * (columns - 1), ...blocks.map(({ block }) => block.bounds.right - block.bounds.left))
        const rows: typeof blocks[] = [[]]
        let used = 0
        blocks.forEach(item => {
            const width = item.block.bounds.right - item.block.bounds.left
            if (rows[rows.length - 1].length && used + VM_DENSE_TILE_GAP + width > budget) { rows.push([]); used = 0 }
            rows[rows.length - 1].push(item); used += (used ? VM_DENSE_TILE_GAP : 0) + width
        })
        const center = (Math.min(...vms.map(vm => vm.x - vm.width / 2)) + Math.max(...vms.map(vm => vm.x + vm.width / 2))) / 2
        let top = Math.min(...vms.map(vm => vm.y - vm.height / 2 - (vm.above || 0)))
        const firstTop = top
        rows.forEach(row => {
            const width = row.reduce((sum, { block }) => sum + block.bounds.right - block.bounds.left, 0) + (row.length - 1) * VM_DENSE_TILE_GAP
            let left = center - width / 2, bottom = top
            row.forEach(({ block }) => {
                const dx = left - block.bounds.left, dy = top - block.bounds.top
                block.nodes.forEach(node => {
                    const point = block.points.get(node.id)!
                    positions.set(node.id, { x: point.x + dx, y: point.y + dy })
                })
                left += block.bounds.right - block.bounds.left + VM_DENSE_TILE_GAP
                bottom = Math.max(bottom, dy + block.bounds.bottom)
            })
            top = bottom + VM_DENSE_TILE_GAP
        })
        const maxWidth = Math.max(...rows.map(row => row.reduce((sum, { block }) => sum + block.bounds.right - block.bounds.left, 0) + (row.length - 1) * VM_DENSE_TILE_GAP))
        let summaryRight = center - maxWidth / 2 - VM_DENSE_TILE_GAP
        nodes.filter(node => node.group && node.type === 'libvirt' && node.weight === 7080 && node.hostID === hostID).forEach(summary => {
            positions.set(summary.id, { x: summaryRight - summary.width / 2, y: firstTop + summary.height / 2 + (summary.above || 0) })
            summaryRight -= summary.width + VM_DENSE_TILE_GAP
        })
    })
    return positions
}
