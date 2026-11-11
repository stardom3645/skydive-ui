import * as React from 'react'
import type { Node } from './Topology'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TopologyObjectStatusBadge, TopologyTypeIcon } from './TopologyNodeCard'
import './InfrastructureObjectNode.css'

export type InfrastructureNodeView = 'cards' | 'objects-pilot'
export const INFRASTRUCTURE_OBJECT_SIZE = { width: 360, height: 112 }
const pilotTypes = new Set(['host', 'libvirt', 'device', 'nic', 'interface', 'port', 'bond',
    'bridge', 'ovsbridge', 'openvswitch', 'ovsport', 'vlan', 'tun', 'tap', 'tuntap', 'veth'])

/** Deliberately excludes groups, physical switches and Kubernetes in phase one. */
export const infrastructureObjectNodeEnabled = (node: Node, group: boolean, view?: InfrastructureNodeView) =>
    view === 'objects-pilot' && !group && !node.data?.IsTopologyGroup
    && String(node.data?.Manager || '').toLowerCase() !== 'k8s'
    && pilotTypes.has(String(node.data?.Type || '').toLowerCase())

/** Only the canvas identity changes; the full model remains available to the preview. */
export const InfrastructureObjectNode = React.memo(({ model, icon, iconClass, href }: {
    model: Pick<TopologyNodePresentation, 'name' | 'kind' | 'status'>; icon: string; iconClass?: string; href?: string
}) => <foreignObject className="topology-object-foreign" x={-INFRASTRUCTURE_OBJECT_SIZE.width / 2}
    y={-INFRASTRUCTURE_OBJECT_SIZE.height / 2} {...INFRASTRUCTURE_OBJECT_SIZE}>
    <article className="infrastructure-object-node" aria-label={`${model.kind}: ${model.name} · ${model.status.label}`}>
        <div className="infrastructure-object-node__identity" title={model.name}>
            <TopologyTypeIcon icon={icon} iconClass={iconClass} href={href} />
            <strong>{model.name}</strong>
        </div>
        <div className="infrastructure-object-node__meta">
            <span className="infrastructure-object-node__kind" title={model.kind}>{model.kind}</span>
            <TopologyObjectStatusBadge status={model.status} />
        </div>
    </article>
</foreignObject>)
