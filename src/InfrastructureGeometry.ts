import { CompactLayoutNode, InfrastructureCompactPlan, infrastructureCompactLayout } from './InfrastructureCompactLayout'
import { CompactRoute, RoutingCard, RoutingEdge, RoutingRegion } from './InfrastructureCompactRouting'
import { routeInfrastructureTraffic } from './InfrastructureTrafficRouting'

// Only cloneable geometry crosses the worker boundary. Collected resources,
// selection, React cards and the live D3 hierarchy remain on the UI thread.
export type InfrastructureGeometryJob = {
    kind: 'compact'; cards: CompactLayoutNode[]; edges: RoutingEdge[]
    viewport: { width: number; height: number }; previous?: InfrastructureCompactPlan
} | {
    kind: 'traffic'; cards: RoutingCard[]; edges: RoutingEdge[]
    preferred: Map<string, CompactRoute>; regions: RoutingRegion[]
}
export type InfrastructureGeometryResult = InfrastructureCompactPlan | Map<string, CompactRoute>
export interface InfrastructureGeometryRequest { id: number; job: InfrastructureGeometryJob }
export interface InfrastructureGeometryResponse { id: number; result?: InfrastructureGeometryResult; error?: string }

export function computeInfrastructureGeometry(job: InfrastructureGeometryJob): InfrastructureGeometryResult {
    return job.kind === 'compact'
        ? infrastructureCompactLayout(job.cards, job.edges, job.viewport, job.previous)
        : routeInfrastructureTraffic(job.cards, job.edges, job.preferred, job.regions)
}
