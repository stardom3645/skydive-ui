import { relationshipRelation } from './TopologyRelations'
import { kubernetesRelationNode } from './KubernetesRelations'
import type { RelationEdge } from './TopologyRelationTraversal'
import type { FieldOrderRelation, FieldOrderRelationKind } from './TopologyFieldOrder'

/** Collected, unaggregated evidence only. Ownership is already a hard layout
 * constraint, never a physical connection or a network-distance objective. */
export function topologyFieldRelations(edges: Iterable<RelationEdge>, anchor: (id: string) => string | undefined,
    domain: 'infrastructure' | 'kubernetes', now = Date.now()): FieldOrderRelation[] {
    const result: FieldOrderRelation[] = []
    for (const edge of edges) {
        const expires = edge.data?.LLDP?.ExpiresAt
        if (expires !== undefined && Number(expires) <= now) continue
        if (domain === 'kubernetes' ? ![edge.source, edge.target].every(kubernetesRelationNode)
            : [edge.source, edge.target].some(kubernetesRelationNode)) continue
        const relation = relationshipRelation(edge)
        if (!relation || !['physical', 'virtual', 'scheduling', 'reference', 'storage'].includes(relation.type)) continue
        const sourceID = anchor(edge.source.id), targetID = anchor(edge.target.id)
        if (sourceID && targetID && sourceID !== targetID) result.push({ id: edge.id, sourceID, targetID, kind: relation.type as FieldOrderRelationKind })
    }
    return result.sort((a, b) => a.id.localeCompare(b.id))
}
