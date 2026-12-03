import { topologyCurveControlPoints } from './TopologyLabelConnection'

type Point = { x: number; y: number }
type Side = 'source' | 'target'
type Bounds = { left: number; right: number; top: number; bottom: number }
export type BundlePort = 'top' | 'bottom' | 'left' | 'right'
export interface BundleEnd {
    id: string
    region?: Bounds & { nodeIDs: ReadonlySet<string> }
}
export interface BundleOriginal {
    id: string
    sourceID: string
    targetID: string
}
export interface BundleBranch {
    side: Side
    nodeID: string
    originalIDs: string[]
    join: Point
    port: BundlePort
}

export function topologyEdgePrimaryAction(summary: boolean, role: 'trunk' | 'shared' | 'branch' | undefined,
    originalCount: number): 'summary' | 'original' | 'detail' {
    if (role === 'trunk' || role === 'shared' || role === 'branch' && originalCount > 1) return 'summary'
    if (role === 'branch') return 'original'
    return summary ? 'summary' : 'detail'
}

export function topologyBundleMembers(source: BundleEnd, target: BundleEnd,
    originals: readonly BundleOriginal[], directed: boolean) {
    if ((!source.region && !target.region) || source.id === target.id
        || new Set(originals.map(original => original.id)).size < 2) return
    const members = { source: new Map<string, string[]>(), target: new Map<string, string[]>() }
    const matches = (end: BundleEnd, id: string) => end.region ? end.region.nodeIDs.has(id) : end.id === id
    for (const original of originals) {
        const forward = matches(source, original.sourceID) && matches(target, original.targetID)
        const reverse = !directed && matches(source, original.targetID) && matches(target, original.sourceID)
        if (forward === reverse) return
        const ids = forward ? [original.sourceID, original.targetID] : [original.targetID, original.sourceID]
        for (const [index, side] of (['source', 'target'] as const).entries()) {
            const nodeID = ids[index]
            const relations = members[side].get(nodeID) ?? []
            if (!relations.includes(original.id)) relations.push(original.id)
            members[side].set(nodeID, relations)
        }
    }
    return members
}

/** Assign each collected endpoint to its own boundary. An undirected summary
 * may display those boundaries in either order. */
export function topologyBundleBranches(path: string, source: BundleEnd, target: BundleEnd,
    originals: readonly BundleOriginal[], directed: boolean): BundleBranch[] | undefined {
    const controls = topologyCurveControlPoints(path)
    const members = topologyBundleMembers(source, target, originals, directed)
    if (!controls.length || !members) return
    const ends = [
        { end: source, side: 'source' as const, join: controls[0] },
        { end: target, side: 'target' as const, join: controls[controls.length - 1] }
    ].map(entry => ({ ...entry, port: entry.end.region && boundaryPort(entry.end.region, entry.join) }))
    if (ends.some(({ end, port }) => end.region && !port)) return
    const branches: BundleBranch[] = []
    for (const { side, join, port } of ends) {
        if (!port) continue
        for (const [nodeID, originalIDs] of [...members[side]].sort(([a], [b]) => a.localeCompare(b)))
            branches.push({ side, nodeID, originalIDs, join, port })
    }
    return branches
}

function boundaryPort(bounds: Bounds, point: Point): BundlePort | undefined {
    // The representative router already chose a face. Leave the actual
    // terminal in place, including any lateral choice for staggered groups.
    const tolerance = 0.01
    if (point.x < bounds.left - tolerance || point.x > bounds.right + tolerance
        || point.y < bounds.top - tolerance || point.y > bounds.bottom + tolerance) return
    if (Math.abs(point.y - bounds.top) < tolerance) return 'top'
    if (Math.abs(point.y - bounds.bottom) < tolerance) return 'bottom'
    if (Math.abs(point.x - bounds.left) < tolerance) return 'left'
    if (Math.abs(point.x - bounds.right) < tolerance) return 'right'
}

export function topologyBundleBranchPath(branch: BundleBranch, terminal: Point): string {
    const { join, port, side } = branch
    const vertical = port === 'top' || port === 'bottom'
    const reach = (vertical ? join.y - terminal.y : join.x - terminal.x) * .54
    const first = vertical ? { x: terminal.x, y: terminal.y + reach } : { x: terminal.x + reach, y: terminal.y }
    const second = vertical ? { x: join.x, y: join.y - reach } : { x: join.x - reach, y: join.y }
    const [start, a, b, end] = side === 'source' ? [terminal, first, second, join] : [join, second, first, terminal]
    return `M${start.x},${start.y} C${a.x},${a.y} ${b.x},${b.y} ${end.x},${end.y}`
}
