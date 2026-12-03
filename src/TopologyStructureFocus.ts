import type { RelationEdge, RelationNode } from './TopologyRelationTraversal'
import { infrastructureRelation } from './InfrastructureRelations'
import { topologyLinkTraffic } from './TopologyLinkTraffic'
import type { Link } from './Topology'

export interface StructureFocusIdentity { id: string; name: string; kind: string }
export interface StructureFocusRelation {
    id: string; source: StructureFocusIdentity; target: StructureFocusIdentity
    label: string; rawType: string; directed: boolean; evidence: string
    traffic?: { node: StructureFocusIdentity; seconds: number; received?: number; transmitted?: number }
}
export interface StructureFocusTarget extends StructureFocusIdentity {
    visible: boolean; available: boolean; relations: StructureFocusRelation[]
}
export interface StructureFocusBucket {
    id: string; category: 'connection' | 'ownership' | 'other'; label: string
    group?: StructureFocusIdentity; targets: StructureFocusTarget[]; relationCount: number
}
export interface StructureFocusSnapshot {
    anchor: StructureFocusIdentity; scope: 'resource' | 'group'; memberCount: number
    buckets: StructureFocusBucket[]; relationCount: number; targetCount: number
}
export interface TopologyStructureFocusSource {
    structureFocusSnapshot(id: string): StructureFocusSnapshot | undefined
    inspectStructureFocusTarget(id: string): void
    subscribeStructureFocus(listener: () => void): () => void
}

/** Read-only projection of collected edges, before drawing aggregation. No
 * traversal through a network neighbor, display parent or inferred traffic. */
export function topologyStructureFocus(anchor: StructureFocusIdentity, seedIDs: Set<string>, edges: Iterable<RelationEdge>,
    options: { group: boolean; identity: (node: RelationNode) => StructureFocusIdentity
        groupOf: (id: string) => StructureFocusIdentity | undefined; visible: (id: string) => boolean
        available?: (id: string) => boolean; now?: number }): StructureFocusSnapshot {
    const buckets = new Map<string, StructureFocusBucket>(), seen = new Set<string>(), targetIDs = new Set<string>()
    const now = options.now ?? Date.now()
    for (const edge of edges) {
        if (seen.has(edge.id) || edge.data?.DeletedAt) continue
        const expires = edge.data?.LLDP?.ExpiresAt
        if (expires !== undefined && Number(expires) <= now) continue
        if ([edge.source, edge.target].some(node => ['k8s', 'kubernetes'].includes(String(node.data?.Manager || '').toLowerCase()))) continue
        const a = seedIDs.has(edge.source.id), b = seedIDs.has(edge.target.id)
        if (a === b) continue // External direct relations, not intra-group links.
        seen.add(edge.id)
        const peer = a ? edge.target : edge.source, info = infrastructureRelation(edge)
        const category = info?.type === 'membership' || info?.type === 'placement' ? 'ownership' : info ? 'connection' : 'other'
        const identity = options.identity(peer), group = options.groupOf(peer.id)
        // Type-only buckets are explicitly type summaries, never membership.
        const key = JSON.stringify([category, group?.id || identity.kind])
        const bucket = buckets.get(key) || { id: key, category, group,
            label: group?.name || `${identity.kind} 유형`, targets: [], relationCount: 0 }
        let target = bucket.targets.find(target => target.id === peer.id)
        if (!target) { target = { ...identity, visible: options.visible(peer.id), available: options.available?.(peer.id) ?? true, relations: [] }; bucket.targets.push(target) }
        const traffic = category === 'connection' ? topologyLinkTraffic(edge as Link) : undefined
        target.relations.push({ id: edge.id, source: options.identity(edge.source), target: options.identity(edge.target),
            label: info?.label || '유형 미분류', rawType: String(edge.data?.RelationType || ''),
            directed: !!info?.directed, evidence: info?.evidence || '수집된 관계 원본',
            traffic: traffic ? { node: options.identity(traffic.node), seconds: traffic.seconds,
                received: traffic.received, transmitted: traffic.transmitted } : undefined })
        bucket.relationCount++; buckets.set(key, bucket); targetIDs.add(peer.id)
    }
    const order = { connection: 0, ownership: 1, other: 2 }
    const result = Array.from(buckets.values()).sort((a, b) => order[a.category] - order[b.category] || a.id.localeCompare(b.id))
    result.forEach(bucket => {
        bucket.targets.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
        bucket.targets.forEach(target => target.relations.sort((a, b) => a.id.localeCompare(b.id)))
    })
    return { anchor, scope: options.group ? 'group' : 'resource', memberCount: seedIDs.size,
        buckets: result, relationCount: seen.size, targetCount: targetIDs.size }
}
