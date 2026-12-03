/** Presentation-only bounds, copied from the already laid-out visible tree. */
export interface TopologyRegionNode {
    id: string
    parentID?: string
    type?: string
    above?: number
    below?: number
    visible: boolean
    expanded: boolean
    x: number
    y: number
    width: number
    height: number
}

export interface TopologyGroupRegion {
    id: string
    nodeIDs: string[]
    path: string
    clipPath?: string
    variant: number
    bounds?: TopologyRegionBand
}

export interface TopologyRegionBand { left: number; right: number; top: number; bottom: number }

export const topologyHostLanePath = ({ left, right, top, bottom }: TopologyRegionBand): string =>
    `M${left},${top} V${bottom} M${right},${top} V${bottom}`

/** Only the collected parent chain and registered group owner imply ownership. */
export const topologyHostLaneOwner = (id: string,
    lookup: (id: string) => Pick<TopologyRegionNode, 'type' | 'parentID'> | undefined): string | undefined => {
    const visited = new Set<string>()
    for (let current: string | undefined = id; current && !visited.has(current);) {
        visited.add(current)
        const resource = lookup(current)
        if (resource?.type?.toLowerCase() === 'host') return current
        current = resource?.parentID
    }
}

// Prefer a stable identity tone; visible neighbors can require more contrast.
const regionVariant = (id: string) => {
    let hash = 2166136261
    for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
    return (hash >>> 0) % 4
}

/** Follow each occupied row instead of filling the subtree's bounding rectangle.
 * Cubic connectors stay within the adjacent row widths; they cannot overshoot
 * into a neighbouring branch. Invisible layout spacers never enlarge a region.
 */
export const topologyGroupRegionBands = (nodes: TopologyRegionNode[], padding = 24, paddingX = Math.min(padding, 16)): TopologyRegionBand[] => {
    const bands: TopologyRegionBand[] = []
    const bounds = nodes.filter(node => node.visible && [node.x, node.y, node.width, node.height].every(Number.isFinite)
        && node.width > 0 && node.height > 0).map(node => ({
            left: node.x - node.width / 2 - paddingX,
            right: node.x + node.width / 2 + paddingX,
            top: node.y - node.height / 2 - padding,
            bottom: node.y + node.height / 2 + padding
        })).sort((a, b) => a.top - b.top)
    bounds.forEach(bound => {
        const previous = bands[bands.length - 1]
        if (previous && bound.top <= previous.bottom) {
            previous.left = Math.min(previous.left, bound.left)
            previous.right = Math.max(previous.right, bound.right)
            previous.bottom = Math.max(previous.bottom, bound.bottom)
        } else bands.push({ ...bound })
    })
    return bands
}

export const topologyGroupRegionPath = (nodes: TopologyRegionNode[], padding = 24): string => {
    return regionPathFromBands(topologyGroupRegionBands(nodes, padding), padding)
}

const regionPathFromBands = (bands: TopologyRegionBand[], padding = 32, softenRows = false): string => {
    if (!bands.length) return ''
    const first = bands[0], last = bands[bands.length - 1]
    const radius = Math.min(padding, 32, (first.bottom - first.top) / 3, (last.bottom - last.top) / 3)
    const firstRadius = softenRows && first.right - first.left > 1600 ? Math.min(64, (first.bottom - first.top) / 3) : radius
    const lastRadius = softenRows && last.right - last.left > 1600 ? Math.min(64, (last.bottom - last.top) / 3) : radius
    // Begin each curve inside the halo so adjacent rows form a soft shoulder,
    // even when their vertical gap is small. Large sideways jumps keep the
    // transition outside the cards; the layout profile itself is unchanged.
    const shoulders = bands.slice(1).map((next, index) => {
        const band = bands[index]
        const side = (edge: 'left' | 'right') => {
            const jump = Math.abs(next[edge] - band[edge])
            const expands = edge === 'left' ? next.left < band.left : next.right > band.right
            const depth = Math.max(36, Math.sqrt(jump) * 6)
            // Expanding into free space can start earlier in the narrow row.
            // Contracting can finish later in the narrow row. The opposite end
            // stays in its halo so wide-row cards remain fully enclosed.
            return {
                start: softenRows ? Math.min(expands ? depth : 32, (band.bottom - band.top) / 3) : 0,
                end: softenRows ? Math.min(expands ? 32 : depth, (next.bottom - next.top) / 3) : 0
            }
        }
        return { left: side('left'), right: side('right') }
    })
    // Keep wide-row end rounding local. Stretching one shallow cubic across
    // thousands of pixels creates square-looking ends and can shave card corners.
    const control = 1 - 0.55228475
    let path = firstRadius !== radius
        ? `M ${first.left},${first.top + firstRadius} C ${first.left},${first.top + firstRadius * control} ${first.left + firstRadius * control},${first.top} ${first.left + firstRadius},${first.top}`
            + ` L ${first.right - firstRadius},${first.top} C ${first.right - firstRadius * control},${first.top} ${first.right},${first.top + firstRadius * control} ${first.right},${first.top + firstRadius}`
        : `M ${first.left},${first.top + radius} C ${first.left},${first.top - radius / 3} ${first.right},${first.top - radius / 3} ${first.right},${first.top + radius}`
    bands.forEach((band, index) => {
        path += ` L ${band.right},${band.bottom - (index === bands.length - 1 ? lastRadius : shoulders[index].right.start)}`
        const next = bands[index + 1]
        if (next) {
            const middleY = (band.bottom - shoulders[index].right.start + next.top + shoulders[index].right.end) / 2
            path += ` C ${band.right},${middleY} ${next.right},${middleY} ${next.right},${next.top + shoulders[index].right.end}`
        }
    })
    path += lastRadius !== radius
        ? ` C ${last.right},${last.bottom - lastRadius * control} ${last.right - lastRadius * control},${last.bottom} ${last.right - lastRadius},${last.bottom}`
            + ` L ${last.left + lastRadius},${last.bottom} C ${last.left + lastRadius * control},${last.bottom} ${last.left},${last.bottom - lastRadius * control} ${last.left},${last.bottom - lastRadius}`
        : ` C ${last.right},${last.bottom + radius / 3} ${last.left},${last.bottom + radius / 3} ${last.left},${last.bottom - radius}`
    for (let index = bands.length - 1; index >= 0; index--) {
        const band = bands[index]
        path += ` L ${band.left},${band.top + (index === 0 ? firstRadius : shoulders[index - 1].left.end)}`
        const previous = bands[index - 1]
        if (previous) {
            const middleY = (previous.bottom - shoulders[index - 1].left.start + band.top + shoulders[index - 1].left.end) / 2
            path += ` C ${band.left},${middleY} ${previous.left},${middleY} ${previous.left},${previous.bottom - shoulders[index - 1].left.start}`
        }
    }
    return path + ' Z'
}

/** Broaden a branch into one connected area. A sparse intermediate row keeps
 * the envelope between its neighbors, rather than pinching around one card.
 * Layout spacing still uses the original occupied-row bounds. */
export const topologyGroupRegionEnvelope = (nodes: TopologyRegionNode[]): TopologyRegionBand[] => {
    const occupied = topologyGroupRegionBands(nodes, 24, 0)
    const broad = occupied.map((band, index) => ({
        left: band.left - 48, right: band.right + 48,
        top: band.top - Math.min(12, index ? (band.top - occupied[index - 1].bottom) / 3 : 12),
        bottom: band.bottom + Math.min(12, index < occupied.length - 1 ? (occupied[index + 1].top - band.bottom) / 3 : 12)
    }))
    return broad.map((band, index) => {
        if (!index || index === broad.length - 1) return band
        const previous = broad[index - 1], next = broad[index + 1]
        const center = (band.top + band.bottom) / 2
        const previousCenter = (previous.top + previous.bottom) / 2
        const nextCenter = (next.top + next.bottom) / 2
        const fraction = (center - previousCenter) / (nextCenter - previousCenter)
        // A very wide VM row must not turn a single router/bridge row into a
        // several-thousand-pixel empty slab. This limit affects the background
        // alone; every occupied card and the continuous branch stay covered.
        const spread = 384
        return { ...band,
            left: Math.max(band.left - spread, Math.min(band.left, previous.left + (next.left - previous.left) * fraction)),
            right: Math.min(band.right + spread, Math.max(band.right, previous.right + (next.right - previous.right) * fraction)) }
    })
}

/** Horizontal extent of the monotonic cubic sides, shared with branch spacing. */
export const topologyGroupRegionExtentAt = (bands: TopologyRegionBand[], y: number): { left: number; right: number } | undefined => {
    if (!bands.length || y < bands[0].top || y > bands[bands.length - 1].bottom) return undefined
    const index = bands.findIndex(band => y <= band.bottom)
    const band = bands[index]
    if (y >= band.top) return band
    const previous = bands[index - 1]
    const fraction = (y - previous.bottom) / (band.top - previous.bottom)
    let low = 0, high = 1
    for (let i = 0; i < 20; i++) {
        const t = (low + high) / 2
        const curveY = 1.5 * t - 1.5 * t * t + t * t * t
        if (curveY < fraction) low = t
        else high = t
    }
    const t = (low + high) / 2, blend = t * t * (3 - 2 * t)
    return { left: previous.left + (band.left - previous.left) * blend, right: previous.right + (band.right - previous.right) * blend }
}

/** Share free space between neighboring branches without moving their cards.
 * Both masks use the same samples and midpoint, leaving a 16px clear seam.
 * Collapsed neighboring branches also reserve their visible card's space. */
const regionClipPaths = (branches: Array<{ id: string; nodes: TopologyRegionNode[] }>): Map<string, string> => {
    const profiles = branches.map(branch => ({ id: branch.id,
        occupied: topologyGroupRegionBands(branch.nodes, 24, 0),
        envelope: topologyGroupRegionEnvelope(branch.nodes) })).filter(branch => branch.envelope.length)
    if (profiles.length < 2) return new Map()
    const boundaries: number[] = []
    profiles.forEach(branch => branch.envelope.forEach(band => boundaries.push(band.top, band.bottom)))
    const edges = Array.from(new Set(boundaries)).sort((a,b) => a-b)
    const levels = [edges[0]]
    edges.slice(1).forEach(edge => {
        const previous = levels[levels.length - 1], count = Math.max(1, Math.ceil((edge - previous) / 8))
        for (let i = 1; i <= count; i++) levels.push(previous + (edge - previous) * i / count)
    })
    const masks = new Map<string, Array<{ y: number; left: number; right: number }>>()
    levels.forEach(y => {
        const active = profiles.filter(branch => y >= branch.envelope[0].top && y <= branch.envelope[branch.envelope.length - 1].bottom)
            .map(branch => ({ ...branch, extent: topologyGroupRegionExtentAt(branch.occupied,
                Math.max(branch.occupied[0].top, Math.min(branch.occupied[branch.occupied.length - 1].bottom, y)))! }))
            .sort((a,b) => (a.extent.left + a.extent.right) - (b.extent.left + b.extent.right) || a.id.localeCompare(b.id))
        active.forEach((branch, index) => {
            const previous = active[index - 1], next = active[index + 1]
            const row = { y,
                left: previous ? (previous.extent.right + branch.extent.left) / 2 + 8 : Math.min(...branch.envelope.map(band => band.left)),
                right: next ? (branch.extent.right + next.extent.left) / 2 - 8 : Math.max(...branch.envelope.map(band => band.right)) }
            const mask = masks.get(branch.id) || []
            mask.push(row); masks.set(branch.id, mask)
        })
    })
    return new Map(Array.from(masks, ([id, rows]) => [id,
        `M ${rows[0].left},${rows[0].y} ` + rows.slice(1).map(row => `L ${row.left},${row.y}`).join(' ') + ' ' +
        [...rows].reverse().map(row => `L ${row.right},${row.y}`).join(' ') + ' Z']))
}

/** Partition by the first visible ancestor. A collapsed top-level card and an
 * expanded group proxy without visible descendants do not create an empty halo.
 */
export const topologyVisibleBranches = (nodes: TopologyRegionNode[], hostRoots = false): Array<{ id: string; nodes: TopologyRegionNode[] }> => {
    const byID = new Map(nodes.map(node => [node.id, node]))
    const owners = new Map<string, TopologyRegionNode>()
    const ownerOf = (node: TopologyRegionNode): TopologyRegionNode => {
        const cached = owners.get(node.id)
        if (cached) return cached
        if (hostRoots && node.visible && ['host', 'cluster'].includes(node.type || '')) { owners.set(node.id, node); return node }
        const parent = node.parentID ? byID.get(node.parentID) : undefined
        const owner = parent ? ownerOf(parent) : node
        const visibleOwner = owner.visible ? owner : node.visible ? node : owner
        owners.set(node.id, visibleOwner)
        return visibleOwner
    }
    const branches = new Map<string, TopologyRegionNode[]>()
    nodes.filter(node => node.visible).forEach(node => {
        const owner = ownerOf(node)
        const branch = branches.get(owner.id) || []
        branch.push(node)
        branches.set(owner.id, branch)
    })
    return Array.from(branches.entries()).map(([id, branch]) => ({ id, nodes: branch }))
}

/** Overall host/cluster envelope, including badges and expanded descendants.
 * Background geometry never changes the cards or their hierarchy. */
export const topologyHostRegionBounds = (nodes: TopologyRegionNode[], padding = 32): TopologyRegionBand | undefined => {
    const cards = nodes.filter(node => node.visible && node.width > 0 && node.height > 0
        && [node.x, node.y, node.width, node.height, node.above || 0, node.below || 0].every(Number.isFinite))
    if (!cards.length) return undefined
    return {
        left: Math.min(...cards.map(node => node.x - node.width / 2)) - padding,
        right: Math.max(...cards.map(node => node.x + node.width / 2)) + padding,
        top: Math.min(...cards.map(node => node.y - node.height / 2 - (node.above || 0))) - padding,
        bottom: Math.max(...cards.map(node => node.y + node.height / 2 + (node.below || 0))) + padding
    }
}

/** Keep the rectangular envelope, with only a shallow response to row width.
 * Insets remain inside that envelope and never clip cards or expanded NICs. */
export const topologyHostRegionBands = (nodes: TopologyRegionNode[]): TopologyRegionBand[] => {
    const bounds = topologyHostRegionBounds(nodes)
    if (!bounds) return []
    const maxInset = (bounds.right - bounds.left) * 0.15
    const painted = nodes.map(node => ({ ...node,
        y: node.y + ((node.below || 0) - (node.above || 0)) / 2,
        height: node.height + (node.above || 0) + (node.below || 0) }))
    const bands: TopologyRegionBand[] = []
    topologyGroupRegionBands(painted, 32, 32).forEach(row => {
        const band = { ...row, left: Math.min(row.left, bounds.left + maxInset),
            right: Math.max(row.right, bounds.right - maxInset) }
        const previous = bands[bands.length - 1]
        if (previous && Math.abs(previous.left - band.left) < 0.01 && Math.abs(previous.right - band.right) < 0.01)
            previous.bottom = band.bottom
        else bands.push(band)
    })
    return bands
}

const roundedHostRegionPath = (nodes: TopologyRegionNode[]): string => {
    const bands = topologyHostRegionBands(nodes)
    if (!bands.length) return ''
    const first = bands[0], last = bands[bands.length - 1]
    const radius = Math.min(96, (first.bottom - first.top) / 2, (last.bottom - last.top) / 2,
        ...bands.map(band => (band.right - band.left) / 2))
    const control = radius * (1 - 0.55228475)
    let path = `M ${first.left + radius},${first.top} L ${first.right - radius},${first.top}`
        + ` C ${first.right - control},${first.top} ${first.right},${first.top + control} ${first.right},${first.top + radius}`
    bands.forEach((band, index) => {
        path += ` L ${band.right},${band.bottom - (index === bands.length - 1 ? radius : 0)}`
        const next = bands[index + 1]
        if (next) {
            const middle = (band.bottom + next.top) / 2
            path += ` C ${band.right},${middle} ${next.right},${middle} ${next.right},${next.top}`
        }
    })
    path += ` C ${last.right},${last.bottom - control} ${last.right - control},${last.bottom} ${last.right - radius},${last.bottom}`
        + ` L ${last.left + radius},${last.bottom} C ${last.left + control},${last.bottom} ${last.left},${last.bottom - control} ${last.left},${last.bottom - radius}`
    for (let index = bands.length - 1; index >= 0; index--) {
        const band = bands[index]
        path += ` L ${band.left},${band.top + (index === 0 ? radius : 0)}`
        const previous = bands[index - 1]
        if (previous) {
            const middle = (previous.bottom + band.top) / 2
            path += ` C ${band.left},${middle} ${previous.left},${middle} ${previous.left},${previous.bottom}`
        }
    }
    return path + ` C ${first.left},${first.top + control} ${first.left + control},${first.top} ${first.left + radius},${first.top} Z`
}

// Approximate lightness of the four near-white pastel surfaces. Preserve a visible
// intensity difference between neighboring branches.
export const TOPOLOGY_GROUP_TONE_LIGHTNESS = [246, 239, 248, 236]

/** Infrastructure already packs disjoint host envelopes. Use those exact bounds
 * for a quiet frame instead of following every sparse row with another bulge.
 * This is presentation only: no spacing, ownership or card position changes. */
export const topologyInfrastructureFramePath = (bounds: TopologyRegionBand): string => {
    const { left: l, right: r, top: t, bottom: b } = bounds
    const radius = Math.min(32, (r - l) / 2, (b - t) / 2), c = radius * (1 - 0.55228475)
    return `M ${l + radius},${t} L ${r - radius},${t} C ${r - c},${t} ${r},${t + c} ${r},${t + radius}`
        + ` L ${r},${b - radius} C ${r},${b - c} ${r - c},${b} ${r - radius},${b}`
        + ` L ${l + radius},${b} C ${l + c},${b} ${l},${b - c} ${l},${b - radius}`
        + ` L ${l},${t + radius} C ${l},${t + c} ${l + c},${t} ${l + radius},${t} Z`
}

export const topologyGroupRegions = (nodes: TopologyRegionNode[], hostRectangles = false, infrastructureFrames = false): TopologyGroupRegion[] => {
    const branches = topologyVisibleBranches(nodes, hostRectangles)
    const clips = regionClipPaths(branches)
    const regions = branches
        .filter(branch => branch.nodes.length > 1 && (branch.nodes.find(node => node.id === branch.id)!.expanded
            || (hostRectangles && branch.nodes.some(node => node.id === branch.id && node.type === 'host'))))
        .sort((a, b) => a.nodes.find(node => node.id === a.id)!.x - b.nodes.find(node => node.id === b.id)!.x || a.id.localeCompare(b.id))
        .map(branch => {
            const rectangular = hostRectangles && ['host', 'cluster'].includes(branch.nodes.find(node => node.id === branch.id)!.type || '')
            const bounds = rectangular ? topologyHostRegionBounds(branch.nodes) : undefined
            return { id: branch.id, nodeIDs: branch.nodes.map(node => node.id), bounds,
                path: rectangular ? infrastructureFrames && bounds && branch.nodes.some(node => node.id === branch.id && ['host', 'cluster'].includes(node.type || ''))
                    ? topologyInfrastructureFramePath(bounds) : roundedHostRegionPath(branch.nodes)
                    : regionPathFromBands(topologyGroupRegionEnvelope(branch.nodes), 32, true),
                clipPath: rectangular ? undefined : clips.get(branch.id), variant: regionVariant(branch.id) }
        })
        .filter(region => !!region.path)
    regions.forEach((region, index) => {
        if (!index) return
        const previous = TOPOLOGY_GROUP_TONE_LIGHTNESS[regions[index - 1].variant]
        if (Math.abs(TOPOLOGY_GROUP_TONE_LIGHTNESS[region.variant] - previous) >= 8) return
        region.variant = TOPOLOGY_GROUP_TONE_LIGHTNESS.reduce((best, tone, variant) =>
            Math.abs(tone - previous) > Math.abs(TOPOLOGY_GROUP_TONE_LIGHTNESS[best] - previous) ? variant : best, 0)
    })
    return regions
}
