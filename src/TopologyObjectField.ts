import { topologyGroupRegionBands, TopologyRegionNode } from './TopologyGroupRegions'
import { topologyTokens } from './design-system/TopologyTokens'

export type TopologyObjectDensity = 'regular' | 'dense' | 'cells'
export type TopologyStandaloneRole = 'representative' | 'junction' | 'service' | 'object'
export const topologyObjectDensity = (count: number): TopologyObjectDensity => count >= 100 ? 'cells' : count >= 30 ? 'dense' : 'regular'

const junctionTypes = new Set(['bridge', 'ovsbridge', 'openvswitch', 'bond', 'vlan', 'device', 'nic', 'interface'])
export function topologyStandaloneRole(type: string, weight: number, neighbors: ReadonlyMap<string, number> | undefined,
    connectedSystemVM: boolean): TopologyStandaloneRole {
    if (type === 'host' || type === 'switch') return 'representative'
    if (connectedSystemVM) return 'service'
    // Count distinct resources and require evidence at another layer. Many
    // parallel edges or a dense cohort of peers do not make a junction.
    if (junctionTypes.has(type) && neighbors && neighbors.size >= 2 && [...neighbors.values()].some(layer => layer !== weight)) return 'junction'
    return 'object'
}

export const topologyInfrastructureOverviewScale = .30

/** Reserve a short prefix and one line in canvas units. The viewport zoom
 * scales the resulting text along with its available space. */
export function topologyOverviewNameFits(room: number, width: number) {
    return room >= 20 && width >= 48
}

/** Shared by the HTML circle and SVG ports. Optical size changes never alter
 * the packing slot or icon center; dense members retain their existing grid. */
export const topologyObjectIconGeometry = (type: string, group: boolean, density: TopologyObjectDensity = 'regular', standalone = false, infrastructure = false) => {
    const t = topologyTokens.fieldNode
    const representative = ['switch', 'host', 'cluster', 'node'].includes(type.toLowerCase())
    const groupIcon = infrastructure ? topologyTokens.fieldGroup.infrastructureIcon : topologyTokens.fieldGroup.icon
    const diameter = group ? groupIcon : standalone ? representative ? t.standaloneRepresentativeIcon : t.standaloneIcon : representative ? t.representativeIcon
        : density === 'cells' ? t.cellsIcon : density === 'dense' ? t.denseIcon : t.icon
    const glyph = group ? t.glyph : standalone ? representative ? t.standaloneRepresentativeGlyph : t.standaloneGlyph : representative ? t.representativeGlyph
        : density === 'cells' ? t.cellsGlyph : density === 'dense' ? t.denseGlyph : t.glyph
    return { diameter, glyph, iconRadius: diameter / 2, iconOffsetY: t.iconOffsetY,
        iconCornerRadius: group ? topologyTokens.fieldGroup.iconRadius : undefined }
}

export interface TopologyObjectLabelBox {
    id: string; x: number; top: number; height: number; scope: string
    frame?: { left: number; right: number }
}

/** Each label can use its own clear space. Keep the shared peer widths as
 * a stable reference for the existing connection router. */
export function topologyObjectLabelWidths(labels: TopologyObjectLabelBox[]) {
    const paintWidths = new Map<string, number>(), peers = new Map<string, number>()
    labels.forEach(label => {
        let half = topologyTokens.fieldNode.labelWidth / 2
        if (label.frame) half = Math.min(half, label.x - label.frame.left - 12, label.frame.right - label.x - 12)
        labels.forEach(other => {
            if (other.id === label.id || label.top >= other.top + other.height || other.top >= label.top + label.height) return
            const distance = Math.abs(other.x - label.x)
            if (distance > .01) half = Math.min(half, distance / 2 - 8)
        })
        const width = Math.max(8, half * 2)
        paintWidths.set(label.id, width)
        peers.set(label.scope, Math.min(peers.get(label.scope) ?? Infinity, width))
    })
    const widths = new Map(labels.map(label => [label.id, peers.get(label.scope)!]))
    return { widths, paintWidths }
}

/** Intersect only the terminal ray with its painted shape; keep the existing
 * relationship corridor and direction intact. Undefined corners mean circle. */
export const topologyIconPort = (center: { x: number; y: number }, toward: { x: number; y: number }, half: number, corner?: number) => {
    let dx = toward.x - center.x, dy = toward.y - center.y
    if (!dx && !dy) dy = 1
    const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length
    let distance = half
    if (corner !== undefined) {
        const ax = Math.abs(ux), ay = Math.abs(uy), radius = Math.min(half, Math.max(0, corner)), inner = half - radius
        distance = half / Math.max(ax, ay)
        if (Math.min(ax, ay) * distance > inner) {
            const dot = inner * (ax + ay)
            distance = dot + Math.sqrt(Math.max(0, dot * dot - 2 * inner * inner + radius * radius))
        }
    }
    return { x: center.x + ux * distance, y: center.y + uy * distance }
}

export interface TopologyObjectFieldNode extends TopologyRegionNode {
    groupID?: string
    container?: boolean
    memberIDs?: string[]
}

/** Flat horizontal headers and rounded steps follow the occupied layers. A
 * broad VM/Pod row must not become a large arched card or fill skipped lanes. */
const enclosurePath = (nodes: TopologyObjectFieldNode[]) => {
    const bands = topologyGroupRegionBands(nodes, 16)
    if (!bands.length) return ''
    const first = bands[0], last = bands[bands.length - 1]
    const points: Array<{ x: number; y: number }> = [{ x: first.left, y: first.top }, { x: first.right, y: first.top }]
    bands.forEach((band, index) => {
        const next = bands[index + 1]
        if (next) {
            const middle = (band.bottom + next.top) / 2
            points.push({ x: band.right, y: middle }, { x: next.right, y: middle })
        }
    })
    points.push({ x: last.right, y: last.bottom }, { x: last.left, y: last.bottom })
    for (let index = bands.length - 1; index > 0; index--) {
        const band = bands[index], previous = bands[index - 1], middle = (previous.bottom + band.top) / 2
        points.push({ x: band.left, y: middle }, { x: previous.left, y: middle })
    }
    const corners = points.filter((p, i) => { const previous = points[(i + points.length - 1) % points.length]; return p.x !== previous.x || p.y !== previous.y })
    const rounded = corners.map((point, i) => {
        const before = corners[(i + corners.length - 1) % corners.length], after = corners[(i + 1) % corners.length]
        const a = Math.hypot(before.x - point.x, before.y - point.y), b = Math.hypot(after.x - point.x, after.y - point.y)
        const r = Math.min(16, a / 2, b / 2)
        return { point, enter: { x: point.x + (before.x - point.x) * r / a, y: point.y + (before.y - point.y) * r / a },
            exit: { x: point.x + (after.x - point.x) * r / b, y: point.y + (after.y - point.y) * r / b } }
    })
    return `M${rounded[0].enter.x},${rounded[0].enter.y} ` + rounded.map(c =>
        `L${c.enter.x},${c.enter.y} Q${c.point.x},${c.point.y} ${c.exit.x},${c.exit.y}`).join(' ') + ' Z'
}

/** Enclose existing positions only. Proxy membership is explicit because proxy
 * groups and their visible members are siblings in the layout, not ancestors.
 * Never infer ownership from proximity, a shared type, or a similar name. */
export function topologyObjectEnclosures(nodes: TopologyObjectFieldNode[]) {
    const byID = new Map(nodes.map(node => [node.id, node]))
    const regions: Array<{ id: string; nodeIDs: string[]; path: string }> = []
    nodes.filter(node => node.visible && node.container && node.expanded).forEach(owner => {
        const direct = new Set(owner.memberIDs || [])
        const belongs = (node: TopologyObjectFieldNode) => {
            const seen = new Set<string>([owner.id])
            let current: TopologyObjectFieldNode | undefined = node
            while (current && !seen.has(current.id)) {
                seen.add(current.id)
                if (direct.has(current.id) || current.groupID === owner.id || current.parentID === owner.id) return true
                current = current.parentID ? byID.get(current.parentID) : undefined
            }
            return false
        }
        const members = nodes.filter(node => node.visible && node.id !== owner.id && belongs(node))
        if (!members.length) return
        regions.push({ id: owner.id, nodeIDs: members.map(node => node.id),
            path: enclosurePath([owner, ...members]) })
    })
    return regions
}

/** Keep existing traffic corridors, replacing only the terminal connection to
 * a former rectangular card with a short segment to its icon. */
export function topologyObjectConnectionPath(path: string, source?: { x: number; y: number; radius?: number; cornerRadius?: number }, target?: { x: number; y: number; radius?: number; cornerRadius?: number }) {
    if (!path || !source && !target) return path
    const number = '-?(?:\\d*\\.\\d+|\\d+\\.?\\d*)(?:e[-+]?\\d+)?'
    const points = path.match(new RegExp(number, 'gi'))?.map(Number)
    if (!points || points.length < 4 || !points.every(Number.isFinite)) return path
    const start = { x: points[0], y: points[1] }, end = { ...start }
    // Orthogonal routes finish with H/V as well as L/C/Q. Their last two
    // numbers are not necessarily an x,y pair.
    const commands: string[] = path.match(/[MLHVCSQTZ][^MLHVCSQTZ]*/gi) || []
    commands.forEach(command => {
        const kind = command[0].toUpperCase(), relative = command[0] !== kind
        const values = command.slice(1).match(new RegExp(number, 'gi'))?.map(Number) || []
        if (kind === 'H' && values.length) end.x = (relative ? end.x : 0) + values[values.length - 1]
        else if (kind === 'V' && values.length) end.y = (relative ? end.y : 0) + values[values.length - 1]
        else if (values.length >= 2) {
            end.x = (relative ? end.x : 0) + values[values.length - 2]
            end.y = (relative ? end.y : 0) + values[values.length - 1]
        }
    })
    const port = (center: { x: number; y: number; radius?: number; cornerRadius?: number }, toward: { x: number; y: number }) =>
        topologyIconPort(center, toward, center.radius ?? 26, center.cornerRadius)
    if (source) {
        const p = port(source, start)
        path = `M${p.x},${p.y} L${start.x},${start.y} ` + path.replace(new RegExp(`^\\s*M\\s*${number}[ ,]+${number}`, 'i'), '')
    }
    if (target) {
        const p = port(target, end)
        path += ` L${p.x},${p.y}`
    }
    return path
}
