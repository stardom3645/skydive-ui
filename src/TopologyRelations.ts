import { infrastructureRelation, infrastructureRelationLabels, InfrastructureRelationType } from './InfrastructureRelations'
import { kubernetesRelation, kubernetesRelationLabels, KubernetesRelationType, kubernetesRelationNode } from './KubernetesRelations'
import type { RelationEdge } from './TopologyRelationTraversal'
export type RelationshipRelationType = InfrastructureRelationType | KubernetesRelationType
export const relationshipLabels = (kubernetes: boolean): Partial<Record<RelationshipRelationType, string>> =>
    kubernetes ? kubernetesRelationLabels : infrastructureRelationLabels
export const relationshipRelation = (edge: RelationEdge) =>
    kubernetesRelationNode(edge.source) || kubernetesRelationNode(edge.target) ? kubernetesRelation(edge) : infrastructureRelation(edge)
