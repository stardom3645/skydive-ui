/** A view projection only: collected edges and canonical membership stay intact. */
export interface RelationPresentationEnd {
    id: string
    groupID?: string
    selectedGroupID?: string
    selected: boolean
    hub: boolean
}
export interface RelationPresentationEdge {
    id: string
    source: RelationPresentationEnd
    target: RelationPresentationEnd
    kind: string
    directed: boolean
    selected: boolean
    /** Verified original, eligible to share its current projected endpoints. */
    exactProjection?: boolean
    undirected?: boolean
}
export interface RelationPresentationSummary {
    id: string
    sourceID: string
    targetID: string
    kind: string
    directed: boolean
    memberIDs: string[]
}

export const topologyAsymmetricNICSummaryEnabled = (development: boolean, search: string) =>
    development && new URLSearchParams(search).get('topologyAsymmetricNICSummary') === '1'

export function topologyRelationRevealPlan<T extends { id: string }>(
    originalIDs: readonly string[], resolve: (id: string) => readonly T[] | undefined
): { displayedIDs: Set<string>; addedNodes: T[] } | undefined {
    const displayedIDs = new Set(originalIDs)
    const added = new Map<string, T>()
    if (!displayedIDs.size) return
    for (const id of displayedIDs) {
        const nodes = resolve(id)
        if (!nodes) return
        nodes.forEach(node => added.set(node.id, node))
    }
    return { displayedIDs, addedNodes: [...added.values()] }
}

export function topologyRelationPresentation(edges: RelationPresentationEdge[], minimum = 4) {
    const buckets = new Map<string, { sourceID: string; targetID: string; members: RelationPresentationEdge[] }>()
    for (const edge of edges) {
        const { source, target } = edge
        // Explicit resource/edge focus always restores the real endpoints.
        if (edge.selected || [source, target].some(end => end.selected && !end.hub)) continue
        const sourceContext = source.hub || !!source.selectedGroupID
        const targetContext = target.hub || !!target.selectedGroupID
        const contextual = !!source.selectedGroupID || !!target.selectedGroupID
            || targetContext && !!source.groupID || sourceContext && !!target.groupID
        if (!contextual && !edge.exactProjection) continue
        const sourceID = source.selectedGroupID || (targetContext && !source.hub ? source.groupID : undefined) || source.id
        const targetID = target.selectedGroupID || (sourceContext && !target.hub ? target.groupID : undefined) || target.id
        if (sourceID === targetID) continue
        const endpoints = edge.undirected && sourceID > targetID ? [targetID, sourceID] : [sourceID, targetID]
        const key = JSON.stringify([...endpoints, edge.kind, edge.directed])
        const bucket = buckets.get(key) || { sourceID, targetID, members: [] }
        bucket.members.push(edge); buckets.set(key, bucket)
    }
    const summaries: RelationPresentationSummary[] = []
    const hiddenIDs = new Set<string>()
    for (const [key, bucket] of buckets) {
        const memberIDs = Array.from(new Set(bucket.members.map(edge => edge.id))).sort()
        if (memberIDs.length < minimum) continue
        memberIDs.forEach(id => hiddenIDs.add(id))
        // IDs also become SVG IDs used by existing CSS-selector interactions.
        // UTF-16 hex is stable, collision-free and safe for those selectors.
        const id = 'relation-summary-' + key.split('').map(char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('')
        summaries.push({ id, sourceID: bucket.sourceID, targetID: bucket.targetID,
            kind: bucket.members[0].kind, directed: bucket.members[0].directed, memberIDs })
    }
    return { summaries, hiddenIDs }
}
