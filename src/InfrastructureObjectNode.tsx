import * as React from 'react'
import type { Node } from './Topology'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TopologyTypeIcon } from './TopologyNodeCard'
import { TopologyNodeStatusIndicator, TopologyNodeCountBadge } from './TopologyNodeIndicators'
import { topologyTokens } from './design-system/TopologyTokens'
import './InfrastructureObjectNode.css'
import { ArrowsAltOutlined, DownOutlined, ShrinkOutlined, UpOutlined } from '@ant-design/icons'
import { TopologyObjectDensity, TopologyStandaloneRole, topologyObjectIconGeometry } from './TopologyObjectField'
import type { TopologyGroupTileFamily } from './TopologyLayerIcons'
import { TopologyAstraIcon, topologyAstraIconKind } from './TopologyAstraIcon'
import type { TopologyAstraIconDesign } from './TopologyAstraIcon'
import { TopologyAstraGlyphV2 } from './TopologyAstraGlyphV2'

export type InfrastructureNodeView = 'cards' | 'objects-pilot' | 'objects'
export type InfrastructureGroupDesign = 'filled-stack' | 'filled-tile'
export const INFRASTRUCTURE_OBJECT_SIZE = { width: topologyTokens.node.width, height: topologyTokens.node.height }
export const INFRASTRUCTURE_OBJECT_GROUP_SIZE = INFRASTRUCTURE_OBJECT_SIZE
export const INFRASTRUCTURE_OBJECT_GROUP_LAYOUT_SIZE = { width: topologyTokens.node.width, height: topologyTokens.layout.groupReservedHeight }
export const infrastructureObjectLayoutSize = (group = false) => group ? INFRASTRUCTURE_OBJECT_GROUP_LAYOUT_SIZE : INFRASTRUCTURE_OBJECT_SIZE
export const infrastructureObjectNodeSize = (group = false, expanded = true) => group && !expanded
    ? { width: topologyTokens.fieldGroup.width, height: topologyTokens.fieldNode.paintHeight }
    : { width: topologyTokens.node.width, height: group ? topologyTokens.fieldGroup.headerHeight : topologyTokens.fieldNode.paintHeight }
const pilotTypes = new Set(['host', 'libvirt', 'device', 'nic', 'interface', 'port', 'bond',
    'bridge', 'ovsbridge', 'openvswitch', 'ovsport', 'vlan', 'tun', 'tap', 'tuntap', 'veth'])
const framedStackFrontX = -16
export const framedStack = { depths: [4, 3, 2, 1, 0], x: framedStackFrontX, y: 2.5, dx: 10, dy: 1.83, width: 72, height: 61, radius: 11 }
export const harmonyStack = { depths: [2, 1, 0], x: -7, y: 1.5, dx: 7, dy: 1.5, width: 82, height: 76, radius: 14 }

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
export const InfrastructureObjectNode = React.memo(({ model, icon, iconClass, href, domain = 'infrastructure', container = false, headerBox, labelWidth, labelLines = 2, overviewNameRoom, nameSpaceLimited, density = 'regular', resourceType = '', resourceWeight = 0, standaloneRole, keyboardActive = false, selected = false, stackedGroups = false, groupDesign, groupFamily, astraIcons, framedIcons = false, harmonyGroupIcons, collapsedAggregation, onToggle }: {
    model: Identity; icon: string; iconClass?: string; href?: string; domain?: 'infrastructure' | 'kubernetes'
    container?: boolean; headerBox?: { x: number; y: number; width: number }; labelWidth?: number; labelLines?: 1 | 2; density?: TopologyObjectDensity; resourceType?: string
    keyboardActive?: boolean; selected?: boolean; stackedGroups?: boolean; groupDesign?: InfrastructureGroupDesign; onToggle?: () => void
    groupFamily?: TopologyGroupTileFamily
    astraIcons?: TopologyAstraIconDesign; framedIcons?: boolean; harmonyGroupIcons?: 'original' | 'refined'; resourceWeight?: number
    standaloneRole?: TopologyStandaloneRole; overviewNameRoom?: number; nameSpaceLimited?: boolean
    collapsedAggregation?: boolean
}) => {
    const group = !!(model.group || container)
    const primary = !group && ['host', 'switch', 'cluster', 'node'].includes(resourceType.toLowerCase())
    const retainNameSuffix = domain === 'infrastructure' && !group
        && ['vlan', 'ovsbridge', 'openvswitch', 'bridge', 'port'].includes(resourceType.toLowerCase())
    const open = group && !!model.expanded
    const aggregation = group && !open && domain === 'infrastructure' && collapsedAggregation
    const astraKind = (framedIcons || (astraIcons && !open)) && domain === 'infrastructure'
        ? topologyAstraIconKind(resourceType.toLowerCase(), resourceWeight, group) : undefined
    const design = !astraKind && domain === 'infrastructure' && group ? groupDesign : undefined
    const tile = design === 'filled-tile' && !open
    const stacked = !(astraKind && astraIcons) && !tile && (stackedGroups || framedIcons || design === 'filled-stack') && domain === 'infrastructure' && group && !open
    const harmony = stacked && framedIcons && harmonyGroupIcons
    const refinedHarmony = harmony === 'refined'
    const stack = harmony ? harmonyStack : framedStack
    const cornerCount = !aggregation && ((stacked && !framedIcons) || tile || !!(astraIcons && astraKind && group))
    const count = model.children?.total ?? 0
    const size = infrastructureObjectNodeSize(group, open)
    const ink = topologyObjectIconGeometry(resourceType, group, density, !!standaloneRole, domain === 'infrastructure')
    const ownStatus = infrastructureObjectNodeStatus(model)
    const status = container && !model.group && !['warning', 'critical'].includes(ownStatus.tone)
        ? infrastructureObjectNodeStatus({ ...model, group: true }) : ownStatus
    const expansion = model.fullyExpanded || container && model.expanded && !model.group ? '전체 펼침' : model.expanded ? '일부 펼침' : '접힘'
    const accessibleName = `${model.kind}: ${model.name}${model.context ? ` · ${model.context}` : ''} · ${status.label}${group ? ` · 직접 하위 ${count}개 · ${expansion}` : ''}`
    const countDescription = `직접 하위 자원 ${count}개 · ${expansion} · ${status.label}. ${status.description}`
    const toggle = group && <button type="button" className="topology-object-node__toggle"
        tabIndex={keyboardActive ? 0 : -1}
        aria-label={`${model.name} ${model.expanded ? '접기' : '펼치기'}`} aria-expanded={!!model.expanded}
        onClick={event => { event.stopPropagation(); if (event.detail <= 1) onToggle?.() }} onDoubleClick={event => event.stopPropagation()}>
        {domain === 'infrastructure' ? (open ? <ShrinkOutlined /> : <ArrowsAltOutlined />)
            : (open ? <UpOutlined /> : <DownOutlined />)}
    </button>
    return <foreignObject className={`topology-object-foreign${open ? ' is-group-header' : ''}`} {...size}
        x={open && headerBox ? headerBox.x : -size.width / 2} y={open && headerBox ? headerBox.y : -size.height / 2}
        width={open && headerBox ? headerBox.width : size.width}>
    <article className={`topology-object-node is-icon-field ${domain === 'kubernetes' ? 'kubernetes-object-node' : 'infrastructure-object-node'} ${group ? 'is-group' : ''} ${open ? 'is-expanded is-open' : ''} density-${density}${retainNameSuffix ? ' keeps-name-suffix' : ''}${standaloneRole ? ` is-standalone is-standalone-${standaloneRole}` : ''}${primary ? ' is-primary-resource' : ''}${nameSpaceLimited ? ' is-name-space-limited' : ''}${stacked ? ' is-stacked-group' : ''}${tile ? ' is-filled-group-tile' : ''}`}
        data-group-family={design === 'filled-tile' ? groupFamily : undefined}
        data-group-icon={harmony ? 'harmony' : undefined}
        data-group-icon-refined={refinedHarmony ? '' : undefined}
        data-collapsed-aggregation={aggregation ? '' : undefined}
        data-astra-icon={astraIcons ? astraKind : undefined}
        style={{ '--topology-field-icon-size': `${ink.diameter}px`, '--topology-field-glyph-size': `${ink.glyph}px`,
            '--topology-field-label-width': `${labelWidth ?? Math.max(size.width - 16, 0)}px`, '--topology-field-name-lines': labelLines,
            '--topology-framed-stack-overhang': stacked && framedIcons ? `${-framedStackFrontX}px` : undefined,
            '--topology-overview-name-room': overviewNameRoom === undefined ? undefined : `${overviewNameRoom}px` } as React.CSSProperties}>
        <div className="topology-object-node__header">
            {stacked && <svg className="topology-object-node__stack" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
                {framedIcons ? stack.depths.map(depth => <rect key={depth}
                    className={depth === stack.depths[0] ? 'topology-stack-back' : depth ? 'topology-stack-middle' : 'topology-stack-face'}
                    x={stack.x + depth * stack.dx} y={stack.y + depth * stack.dy}
                    width={stack.width} height={stack.height} rx={stack.radius}
                    style={depth && !harmony ? { '--topology-astra-stack-middle-tint': `${5 + depth * 3}%` } as React.CSSProperties : undefined} />)
                    : <>
                        <rect className="topology-stack-back" x="16.5" y="16.5" width="61" height="61" rx="11" />
                        {!design && <rect className="topology-stack-middle" x="9.5" y="9.5" width="61" height="61" rx="11" />}
                        <rect className="topology-stack-face" x="2.5" y="2.5" width="61" height="61" rx="11" />
                    </>}
            </svg>}
            <div className="topology-object-node__type" role="button" tabIndex={keyboardActive ? 0 : -1}
                aria-label={accessibleName} aria-pressed={selected}>
                {astraKind && astraIcons ? <TopologyAstraIcon kind={astraKind} group={group} design={astraIcons} />
                    : astraKind && framedIcons ? <svg className="topology-object-icon topology-object-node__framed-glyph"
                        viewBox="-20 -20 40 40" aria-hidden="true" focusable="false">
                        <TopologyAstraGlyphV2 kind={astraKind} group={group} ink="currentColor"
                            strokeScale={refinedHarmony && astraKind === 'nic-group' ? 1.1 : undefined} />
                    </svg>
                    : <TopologyTypeIcon icon={icon} iconClass={iconClass} href={href} />}
            </div>
            {cornerCount && <span className={`topology-object-node__stack-count${count > 99 ? ' is-wide' : ''}`} aria-hidden="true">{count}</span>}
            <div className="topology-object-node__badge">
                {group && open && <TopologyNodeCountBadge count={count} description={countDescription} />}
                {(!group || ['warning', 'critical'].includes(status.tone)) && <TopologyNodeStatusIndicator status={status} />}
            </div>
            {aggregation && toggle}
        </div>
        <div className="topology-object-node__identity">
        <strong className="topology-object-node__name">
            <span className="topology-object-node__name-text">{model.name}</span>
        </strong>
        {aggregation ? <div className="topology-object-node__count-row" aria-hidden="true"><span className="topology-node-count">{count}개</span></div>
            : group && !open && <div className="topology-object-node__count-row">
            {!cornerCount && <TopologyNodeCountBadge count={count} description={countDescription} suffix="개" />}
            {toggle}
        </div>}
        {open && toggle}
        </div>
    </article>
</foreignObject>
})

/** Shared compact renderer; the legacy export remains supported. */
export const TopologyObjectNode = InfrastructureObjectNode
