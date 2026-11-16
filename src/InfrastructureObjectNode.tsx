import * as React from 'react'
import type { Node } from './Topology'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TopologyTypeIcon } from './TopologyNodeCard'
import { TopologyNodeStatusIndicator, TopologyNodeCountBadge } from './TopologyNodeIndicators'
import { topologyTokens } from './design-system/TopologyTokens'
import './InfrastructureObjectNode.css'

export type InfrastructureNodeView = 'cards' | 'objects-pilot' | 'objects'
export const INFRASTRUCTURE_OBJECT_SIZE = { width: topologyTokens.node.width, height: topologyTokens.node.height }
export const INFRASTRUCTURE_OBJECT_GROUP_SIZE = INFRASTRUCTURE_OBJECT_SIZE
export const INFRASTRUCTURE_OBJECT_GROUP_LAYOUT_SIZE = { width: topologyTokens.node.width, height: topologyTokens.layout.groupReservedHeight }
export const infrastructureObjectLayoutSize = (group = false) => group ? INFRASTRUCTURE_OBJECT_GROUP_LAYOUT_SIZE : INFRASTRUCTURE_OBJECT_SIZE
export const infrastructureObjectNodeSize = (group = false) => group ? INFRASTRUCTURE_OBJECT_GROUP_SIZE : INFRASTRUCTURE_OBJECT_SIZE
const pilotTypes = new Set(['host', 'libvirt', 'device', 'nic', 'interface', 'port', 'bond',
    'bridge', 'ovsbridge', 'openvswitch', 'ovsport', 'vlan', 'tun', 'tap', 'tuntap', 'veth'])

/** Keep the phase-one scope reproducible; the complete view covers all infra types. */
export const infrastructureObjectNodeEnabled = (node: Node, group: boolean, view?: InfrastructureNodeView) =>
    !['k8s', 'kubernetes'].includes(String(node.data?.Manager || '').toLowerCase())
    && (view === 'objects' || (view === 'objects-pilot' && !group && !node.data?.IsTopologyGroup
        && pilotTypes.has(String(node.data?.Type || '').toLowerCase())))

type Identity = Pick<TopologyNodePresentation, 'name' | 'kind' | 'status'> & { context?: string }
    & Partial<Pick<TopologyNodePresentation, 'group' | 'children' | 'expanded' | 'fullyExpanded' | 'lldpDiscoveryCount'>>

/** A group has no independently collected health. Reuse the existing direct-child
 * counts; zero findings must never turn unknown collection into a healthy group. */
export const infrastructureObjectNodeStatus = (model: Identity): TopologyNodePresentation['status'] => {
    if (!model.group) return model.status
    if (model.lldpDiscoveryCount !== undefined) return { tone: 'unknown', label: 'LLDP 발견',
        description: '직전 하위 포트의 LLDP 발견 정보입니다. 현재 Up/Down이나 정상 동작 여부를 뜻하지 않습니다.' }
    const critical = model.children?.critical || 0, warning = model.children?.warning || 0
    return { tone: critical ? 'critical' : warning ? 'warning' : 'unknown', label: `하위 이상 ${critical + warning}`,
        description: `기존 직전 하위 자원 집계: 장애 ${critical}, 주의 ${warning}. 그룹 자체의 운영 상태나 수집 완전성을 뜻하지 않습니다.` }
}

/** Only the canvas identity changes; the full model remains available to the preview. */
export const InfrastructureObjectNode = React.memo(({ model, icon, iconClass, href, domain = 'infrastructure' }: {
    model: Identity; icon: string; iconClass?: string; href?: string; domain?: 'infrastructure' | 'kubernetes'
}) => {
    const size = infrastructureObjectNodeSize(!!model.group), status = infrastructureObjectNodeStatus(model)
    const expansion = model.fullyExpanded ? '전체 펼침' : model.expanded ? '일부 펼침' : '접힘'
    return <foreignObject className="topology-object-foreign" x={-size.width / 2} y={-size.height / 2} {...size}>
    <article className={`topology-object-node ${domain === 'kubernetes' ? 'kubernetes-object-node' : 'infrastructure-object-node'} ${model.group ? 'is-group' : ''}`}
        aria-label={`${model.kind}: ${model.name}${model.context ? ` · ${model.context}` : ''} · ${status.label}${model.group ? ` · 직접 하위 ${model.children?.total || 0}개 · ${expansion}` : ''}`}>
        <div className="topology-object-node__header">
            <div className="topology-object-node__type" title={[model.kind, model.context].filter(Boolean).join(' · ')}>
                <TopologyTypeIcon icon={icon} iconClass={iconClass} href={href} />
                <span>{model.group && !model.kind.endsWith('그룹') ? `${model.kind} 그룹` : model.kind}</span>
            </div>
            <div className="topology-object-node__badge">
                {model.group ? <TopologyNodeCountBadge count={model.children?.total || 0}
                    description={`직접 하위 자원 ${model.children?.total || 0}개 · ${expansion} · ${status.label}. ${status.description}`} />
                    : <TopologyNodeStatusIndicator status={status} />}
            </div>
        </div>
        <strong className="topology-object-node__name" title={model.name}>{model.name}</strong>
    </article>
</foreignObject>
})

/** Shared compact renderer; the legacy export remains supported. */
export const TopologyObjectNode = InfrastructureObjectNode
