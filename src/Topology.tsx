import { infrastructurePortLayoutTargets } from './InfrastructurePortMapping'
import { switchPortConnectionPositions, SwitchPortSlot } from './InfrastructureSwitchPortLayout'
import { virtualRouterIconPath } from './VirtualRouterIcon'
import { isExpiredLLDPLink, nextLLDPExpiryDelay } from './LLDPTopologyValidity'
import { getMoldNetworkIndex, matchMoldNIC, moldVMNetworkSummary, moldVMNetworkCount, moldVMNetworks, moldVMUUID, MoldVMNetworkMap } from './MoldTopologyNetworks'
/*
 * Copyright (C) 2019 Sylvain Afchain
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 */

import * as React from "react"
import { topologyBranchOffsets } from './TopologyBranchSpacing'
import { topologyGroupRegions, TopologyGroupRegion } from './TopologyGroupRegions'
import { kubernetesNamespaceOffsets, kubernetesNamespaceRegions, KubernetesNamespaceRegionNode } from './KubernetesNamespaceRegions'
import { topologyLayerGlyph, topologyLayerTitleLines } from './TopologyLayerIcons'
import { topologyLayerGuide, LayerGuideLayout, layerGuideIconPixels, layerGuideCompactHeight } from './TopologyLayerGuide'
import { TopologyReactRoots } from './TopologyReactRoots'
import { TopologyStartup } from './TopologyStartup'
import { groupViewportTranslation } from './TopologyGroupViewport'
import { timerFlush } from 'd3-timer'
import { TopologyCaptureIndicator } from './TopologyCaptureIndicator'
import { TopologyNodeCard } from './TopologyNodeCard'
import { TopologyObjectNode, InfrastructureNodeView, INFRASTRUCTURE_OBJECT_SIZE, infrastructureObjectNodeEnabled, infrastructureObjectNodeSize, infrastructureObjectLayoutSize } from './InfrastructureObjectNode'
import { topologyTokens, topologyComponentVariables, TopologyCanvasPattern } from './design-system/TopologyTokens'
import './design-system/TopologyCanvas.css'
import { TopologyHoverPreview, TopologyHoverPreviewCard } from './TopologyHoverPreview'
import { topologyCardDimensions, topologyNodePresentation, topologyGroupFullyExpanded, topologyNodeStatusPresentation, topologyLayerCardLayouts, TopologyCardLayout } from './TopologyNodePresentation'
import { topologyLaneBounds, topologyLaneOffsets, topologyLaneSeparators, INFRASTRUCTURE_TRAFFIC_LANE_GAP, INFRASTRUCTURE_HOST_CAPTION_GAP } from './TopologyLaneSpacing'
import { TOPOLOGY_STATUS_BADGE_RADIUS } from './TopologyStatusBadge'
import { TopologyResourceData, TopologyResourceRef, TopologyResourceSnapshot, topologyResourcePlan, topologyInventoryData, topologyKubernetesCluster } from './TopologyResourceData'
import { createTopologyResourceMetricsIndex } from './TopologyResourceMetrics'
import { topologyCardEdge, topologyHierarchyEdgeIDs, kubernetesPodOwnershipEdges, mergeKubernetesPodOwnershipLinks, mergeKubernetesRelationLinks } from './TopologyEdgePresentation'
import { kubernetesStorageBindings, kubernetesStorageBindingKey, isKubernetesStorageBindingPair } from './KubernetesStorageBindings'
import { infrastructureCompactLayout, infrastructureVMBridgeIDs, InfrastructureCompactPlan,
    InfrastructureVMLayoutMode, CompactLayoutNode } from './InfrastructureCompactLayout'
import { routeInfrastructureTraffic } from './InfrastructureTrafficRouting'
import { InfrastructureGeometryClient } from './InfrastructureGeometryClient'
import { createInfrastructureGeometryWorker } from './createInfrastructureGeometryWorker'
import { compactTrafficLabel, nearestCompactEdge, RoutingEdge, CompactRoute } from './InfrastructureCompactRouting'
import { separateTrafficLabels } from './InfrastructureTrafficLabels'
import { infrastructureVirtualNICOwners, infrastructureNICGroupOwner } from './InfrastructureVMBundles'
import { Avatar, Button, Card, Input, List, Segmented, Tag, Tooltip, Typography } from 'antd'
import { InfoCircleOutlined, NodeIndexOutlined } from '@ant-design/icons'
import { hierarchy } from 'd3-hierarchy'
import { Selection, select, selectAll, event, mouse } from 'd3-selection'
import { line, linkVertical, curveCatmullRom, curveCardinalClosed } from 'd3-shape'
import { } from 'd3-transition'
import { zoom, zoomIdentity } from 'd3-zoom'
import ResizeObserver from 'react-resize-observer'
import { isCurrentKubernetesPod, isKubernetesPod } from './KubernetesPodLifecycle'
import {
    filterKubernetesInfrastructureEvidenceIDs,
    isKubernetesInfrastructureEvidenceData,
    isKubernetesTopologyData
} from './KubernetesInfrastructureEvidence'
import {
    isKubernetesStorageType,
    isKubernetesThreeLineTopologyType,
    isKubernetesWorkloadType,
    kubernetesTopologyNodeText
} from './KubernetesTopologyNodePresentation'
import {
    kubernetesTopologyAttentionPathIDs
} from './KubernetesTopologyBadgeAggregation'
import {
    topologyRelationPathClosure,
    topologyNetworkRootPathClosure,
    TopologyRankedRelationEdge,
    TopologyRelationPathEdge,
} from './TopologyConnectionFocus'
import { TopologyRelationGraph, connectionEvidenceLabel, ConnectionScope, RelationEdge, RelationshipNeighborhood } from './TopologyRelationTraversal'
import { relationshipRelation, RelationshipRelationType, relationshipLabels } from './TopologyRelations'
import { kubernetesRelationNode, kubernetesObjectIdentity } from './KubernetesRelations'
import { ExternalObjectSelector, resolveExternalObject } from './ExternalObjectNavigation'
import { RelationshipExplorerControls, RelationshipExplorerInfo } from './RelationshipExplorerControls'
import TopologyContextMenu, { TopologyContextMenuAction } from './TopologyContextMenu'
import { currentProblems, ProblemStatus, problemStatusLabels } from './CurrentProblems'
import { problemRelatedResources } from './ProblemAnalysis'
import { topologyResourceDomain } from './TopologyResourceClassification'
import { topologyProblemFocusClosure } from './TopologyProblemFocus'
import TopologyProblemContext from './TopologyProblemContext'
import { lastCollectionTime } from './StatusSummary'
const flextree = require('d3-flextree').flextree;

import './Topology.css'

// 토폴로지 노드/링크 전환 애니메이션 시간(ms)입니다.
const animDuration = 500
// Start zoomed out even when only one card/group is visible. Manual zoom and
// explicit Fit keep their existing limits.
export const topologyInitialScale = 0.55
export const topologyAutoFitMinScale = 0.28
export const topologyAutoFitMaxScale = 0.8
type TopologyZoomFitAnchor = { nodeID: string, x: number, y: number }
// 이 개수 이하는 그룹 노드로 묶지 않고 일반 노드로 펼쳐 표시합니다.
const defaultGroupSize = 6
// 그룹 전체 펼침 시 최대 표시 가능한 하위 노드 수입니다.
const defaultMaxExpandSize = 100

// 기본 트리 레이아웃에서 노드가 차지하는 가로 간격입니다.
const nodeWidth = 320
// 기본 트리 레이아웃에서 계층 간 세로 간격입니다.
const nodeHeight = 440
// 짧은 이름 노드의 기본 카드 너비입니다.
const topologyCardWidth = 280
// 중간 길이 이름 노드의 카드 너비입니다.
const topologyMediumCardWidth = 360
// 같은 계층의 카드 경계 사이에 유지할 최소 가로 여백입니다.
const topologySiblingCardGap = 36
// 일반 토폴로지 노드 카드의 높이입니다.
const topologyCardHeight = 92
// Kubernetes workload and storage cards reserve two name rows and one
// resource-kind/context row.
const topologyWorkloadCardHeight = 108
// 컨테이너형 그룹 UI의 전체 너비입니다.
const groupContainerWidth = 620
// 컨테이너형 그룹 UI의 헤더 높이입니다.
const groupContainerHeaderHeight = 24
// 컨테이너형 그룹 내부 미니 카드 시작 Y 오프셋입니다.
const groupContainerGridOffsetY = -28
// 컨테이너형 그룹 내부 미니 카드 사이 간격입니다.
const groupMiniCardGap = 8
// 컨테이너형 그룹에서 기본 표시하는 미니 카드 최대 개수입니다.
const groupMiniCardLimit = 24
// 컨테이너형 그룹 내부 좌우 패딩입니다.
const groupContainerPaddingX = 16
// 컨테이너형 그룹에서 넓은 미니 카드 한 칸의 너비입니다.
const groupWideMiniCardWidth = (groupContainerWidth - groupContainerPaddingX * 2 - groupMiniCardGap) / 2
// VM 그룹 Navigator 카드의 전체 너비입니다.
const groupListWidth = 620
// 짧은 이름 객체 그룹(NIC, Bridge, Port 등)에 사용하는 Navigator 카드 너비입니다.
const compactGroupListWidth = 550
// VM 그룹 Navigator 카드의 헤더 높이입니다.
const groupListHeaderHeight = 74
// VM 그룹 Navigator 리스트 한 행이 차지하는 높이입니다.
const groupListRowHeight = 70
// VM 그룹 Navigator에서 스크롤 없이 보이는 기준 행 개수입니다.
const groupListVisibleCount = 6
// VM 그룹 Navigator와 선택되어 오른쪽에 펼쳐지는 실제 VM 노드 사이 간격입니다.
const groupListSelectedNodeGap = 26
// 사용자 VM 계층에서 노드 간 가로 간격을 추가로 넓히는 값입니다.
const userVmHorizontalGapBoost = 100
// 사용자 VM 계층에서 노드 간 세로 간격을 추가로 넓히는 값입니다.
const userVmVerticalGapBoost = 35
// 사용자 VM 이름 표시 영역을 추가로 넓히는 값입니다.
const userVmNameWidthBoost = 130
// Kubernetes 클러스터 계층에서 노드 간 가로 간격을 추가로 넓히는 값입니다.
const kubernetesClusterHorizontalGapBoost = 220
// Kubernetes 노드 계층에서 노드 간 가로 간격을 추가로 넓히는 값입니다.
const kubernetesNodeHorizontalGapBoost = 150
// Kubernetes 노드 라벨 표시 영역을 추가로 넓히는 값입니다.
const kubernetesNodeLabelWidthBoost = 95
// Kubernetes 네임스페이스 계층에서 노드 간 가로 간격을 추가로 넓히는 값입니다.
const kubernetesNamespaceHorizontalGapBoost = 160
// 고정된 좌측 계층 라벨과 토폴로지 카드 사이의 화면 안전 영역입니다.
const topologyLevelLabelSafeInset = 128
// VM 계층 compact 레이아웃의 카드 및 부모 그룹 최소 간격입니다.
const compactVmNodeGap = 64
const compactVmGroupGap = 64
// 서로 다른 호스트 서브트리 경계 사이에 유지할 최소 여백입니다.
const compactHostSubtreeGap = 80
// Two visible group backplates; include the outer offset in horizontal spacing.
const topologyGroupStackOffset = 0

const isTopologyInterfaceData = (data?: any): boolean => {
    if (!data) {
        return false
    }
    const type = String(data.Type || '').toLowerCase()
    const driver = String(data.Driver || '').toLowerCase()
    return type === 'tuntap' || driver === 'tuntap'
}

const isCompactGroupListType = (type?: any): boolean => {
    const normalized = String(type || '').toLowerCase()
    return ["device", "nic", "interface", "tun", "tap", "tuntap", "bridge", "ovsbridge", "openvswitch", "port", "switchport"].includes(normalized)
}

export const topologyNodeStatus = (node: any): { label: string, className: string, kind: "ok" | "bad" | "warning" | "unknown" } => {
    const data = node?.data || {}
    const raw = String(data.State || data.Status || data.state || data.status || "").toLowerCase()
    if (/running|up|active|정상/.test(raw)) {
        return { label: "Running", className: "is-ok", kind: "ok" }
    }
    if (/warning|warn|degraded|주의|경고/.test(raw)) {
        return { label: "Warning", className: "is-warning", kind: "warning" }
    }
    if (/down|stopped|error|fail|disabled|비정상|중지/.test(raw)) {
        return { label: raw.includes("stop") || /중지/.test(raw) ? "Stopped" : "Error", className: "is-bad", kind: "bad" }
    }
    return { label: "Unknown", className: "is-unknown", kind: "unknown" }
}

/** Display filters must distinguish an explicit Down state from other
 * problem/inactive states. Error, Failed and Stopped remain visible unless a
 * future option explicitly targets them. */
export const isTopologyDownNode = (node: any): boolean => {
    const data = node?.data || {}
    const raw = String(data.State || data.Status || data.state || data.status || '').trim().toLowerCase()
    return raw === 'down'
}

const groupStatusSummary = (children: any[]): string => {
    let ok = 0
    let warning = 0
    let bad = 0
    children.forEach(child => {
        const status = topologyNodeStatus(child)
        if (status.kind === "ok") ok++
        if (status.kind === "warning") warning++
        if (status.kind === "bad") bad++
    })
    const parts = new Array<string>()
    if (ok) parts.push(`Running ${ok}`)
    if (warning) parts.push(`Warning ${warning}`)
    if (bad) parts.push(`Error ${bad}`)
    return parts.join(" · ")
}

const groupContainerVisibleCount = (count: number): number => Math.min(count, groupMiniCardLimit)

const groupMiniCardSize = (node: any): { width: number, height: number } => {
    const data = node?.data || {}
    const type = String(data.Type || '').toLowerCase()
    const manager = String(data.Manager || '').toLowerCase()
    if (type === 'libvirt' || type === 'host' || (manager === 'k8s' && type === 'node')) {
        return { width: groupWideMiniCardWidth, height: 44 }
    }
    if (type === 'device' || type === 'bridge' || type === 'ovsbridge' || type === 'openvswitch' || type === 'port') {
        return { width: groupWideMiniCardWidth, height: 44 }
    }
    return { width: groupWideMiniCardWidth, height: 44 }
}

const groupContainerLayout = (children: any[]): { items: Array<{ node: any, x: number, y: number, width: number, height: number }>, height: number, more: number } => {
    const visible = children.slice(0, groupMiniCardLimit)
    const maxContentWidth = groupContainerWidth - groupContainerPaddingX * 2
    const items = new Array<{ node: any, x: number, y: number, width: number, height: number }>()
    let x = 0
    let y = 0
    let rowHeight = 0

    visible.forEach(child => {
        const size = groupMiniCardSize(child)
        if (x > 0 && x + size.width > maxContentWidth) {
            x = 0
            y += rowHeight + groupMiniCardGap
            rowHeight = 0
        }
        items.push({ node: child, x, y, width: size.width, height: size.height })
        x += size.width + groupMiniCardGap
        rowHeight = Math.max(rowHeight, size.height)
    })

    const gridHeight = items.length ? y + rowHeight : 0
    const more = Math.max(0, children.length - groupMiniCardLimit)
    return { items, height: gridHeight, more }
}

const groupContainerHeight = (count: number): number => {
    const placeholder = new Array(groupContainerVisibleCount(count)).fill(null).map(() => ({ data: { Type: 'device' } }))
    const layout = groupContainerLayout(placeholder)
    return groupContainerHeaderHeight + layout.height + (count > groupMiniCardLimit ? 24 : 0) + 18
}

const groupContainerHeightForChildren = (children: any[]): number => {
    const layout = groupContainerLayout(children)
    return groupContainerHeaderHeight + layout.height + (layout.more > 0 ? 24 : 0) + 18
}

interface GroupContainerLayoutItem {
    node: any
    x: number
    y: number
    width: number
    height: number
}

interface GroupContainerNetworkItem {
    node: Node
    x: number
    y: number
    width: number
    height: number
}

interface GroupContainerDrilldownLayout {
    items: Array<GroupContainerLayoutItem>
    networkItems: Array<GroupContainerNetworkItem>
    height: number
    more: number
}

export enum LinkTagState {
    Hidden = 1,
    EventBased,
    Visible
}

interface NodeState {
    expanded: boolean
    selected: boolean
    mouseover: boolean
    groupOffset: number
    groupFullSize: boolean
}

export class Node {
    id: string
    tags: Array<string>
    data: any
    weight: number | ((node: Node) => number)
    children: Array<Node>
    state: NodeState
    parent: Node | null
    revision: number
    type: 'node'

    constructor(id: string, tags: Array<string>, data: any, state?: NodeState, weight?: number | ((node: Node) => number)) {
        this.id = id
        this.tags = tags
        this.data = data
        this.weight = weight || 0
        this.children = new Array<Node>()
        this.state = state || Topology.defaultState()
        this.parent = null
        this.revision = 0
        this.type = 'node'
    }

    getWeight(): number {
        var weight = typeof this.weight === "function" ? this.weight(this) : this.weight
        var parentWeight = this.parent ? this.parent.getWeight() : 0

        if (!weight || weight < parentWeight) {
            weight = parentWeight
        }

        return weight
    }
}

interface LinkState {
    selected: boolean
}

export class Link {
    id: string
    tags: Array<string>
    source: Node
    target: Node
    data: any
    state: LinkState
    revision: number
    type: 'link'

    constructor(id: string, tags: Array<string>, source: Node, target: Node, data: any, state: LinkState) {
        this.id = id
        this.tags = tags
        this.source = source
        this.target = target
        this.data = data
        this.type = 'link'
        this.state = state
        this.revision = 0
    }
}

interface VMGroupNavigatorProps {
    title: string
    nodes: Node[]
    selectedIDs: Set<string>
    search: string
    displayName: (node: Node) => string
    status: (node: Node) => { label: string, className: string, kind: "ok" | "bad" | "warning" | "unknown" }
    onSearchChange: (value: string) => void
}

class VMGroupNavigator extends React.PureComponent<VMGroupNavigatorProps> {
    private nodeIP(node: Node): string {
        const data = node.data || {}
        const value = data.IP || data.IPV4 || data.Address || data.MgtAddr || ""
        return Array.isArray(value) ? String(value[0] || "") : String(value || "")
    }

    private filteredNodes() {
        const search = this.props.search.trim().toLowerCase()
        return this.props.nodes.filter((node) => {
            const name = this.props.displayName(node)
            return !search || name.toLowerCase().indexOf(search) >= 0
        })
    }

    private stopTopologyEvent(event: React.SyntheticEvent<HTMLElement>, preventDefault = false) {
        if (preventDefault) {
            event.preventDefault()
        }
        event.stopPropagation()
    }

    render() {
        const filtered = this.filteredNodes()

        return (
            <Card
                className="topology-vm-navigator-card"
                bordered={true}
                onMouseDown={(event) => this.stopTopologyEvent(event)}
                onMouseOver={(event) => this.stopTopologyEvent(event)}
                onMouseOut={(event) => this.stopTopologyEvent(event)}
                onClick={(event) => this.stopTopologyEvent(event)}
                onWheel={(event) => this.stopTopologyEvent(event)}>
                <div className="topology-vm-navigator-header">
                    <div className="topology-vm-navigator-title-area">
                        <span className="topology-vm-navigator-icon">
                            <span className="topology-vm-navigator-icon-glyph">{"\uf108"}</span>
                        </span>
                        <span className="topology-vm-navigator-heading">
                            <Typography.Text className="topology-vm-navigator-title" ellipsis={true}>{this.props.title}</Typography.Text>
                            <span className="topology-vm-navigator-summary">
                                <span>{this.props.nodes.length}개</span>
                            </span>
                        </span>
                    </div>
                    <div className="topology-vm-navigator-tools">
                        <span className="topology-vm-navigator-actions">
                            <Button
                                size="small"
                                title="표시된 노드 전체 펼치기"
                                data-group-action="select-all"
                                icon={<span className="fa fas fa-expand" />} />
                            <Button
                                size="small"
                                title="선택 해제"
                                data-group-action="clear-selection"
                                icon={<span className="fa fas fa-times" />} />
                        </span>
                        <Input
                            prefix={<span className="fa fas fa-search" />}
                            placeholder="VM 검색"
                            value={this.props.search}
                            onChange={(event) => this.props.onSearchChange(event.target.value)} />
                    </div>
                </div>
                <div
                    className="topology-vm-navigator-scroll"
                    onWheel={(event) => this.stopTopologyEvent(event)}>
                    <List
                        className="topology-vm-navigator-list"
                        dataSource={filtered}
                        locale={{ emptyText: "표시할 VM이 없습니다." }}
                        renderItem={(node: Node) => {
                            const name = this.props.displayName(node)
                            const status = this.props.status(node)
                            const selected = this.props.selectedIDs.has(node.id)
                            const ip = this.nodeIP(node)
                            return (
                            <List.Item
                                data-node-id={node.id}
                                className={`topology-vm-navigator-item ${selected ? "is-selected" : ""}`}>
                                    <span className={`topology-vm-navigator-dot ${status.className}`} />
                                    <Avatar
                                        className={`topology-vm-navigator-node-avatar ${status.className}`}
                                        shape="square"
                                        icon={<span className="topology-vm-navigator-icon-glyph">{"\uf108"}</span>} />
                                    <span className="topology-vm-navigator-main">
                                        <Typography.Text className="topology-vm-navigator-name" ellipsis={true}>{name}</Typography.Text>
                                        <span className="topology-vm-navigator-meta">
                                            <Tag className={`topology-vm-navigator-status-tag ${status.className}`}>{status.label}</Tag>
                                            {ip && <Typography.Text className="topology-vm-navigator-ip" ellipsis={true}>· {ip}</Typography.Text>}
                                        </span>
                                    </span>
                                    <span className="topology-vm-navigator-arrow">›</span>
                                </List.Item>
                            )
                        }} />
                </div>
            </Card>
        )
    }
}

interface LevelNodes {
    weight: number
    nodes: Array<D3Node>
}

interface BoundingBox {
    x: number
    y: number
    width: number
    height: number
}

interface LevelRect {
    weight: number
    bb: BoundingBox
}

enum WrapperType {
    Normal = 1,
    Hidden,
    Group
}

class NodeWrapper {
    id: string
    wrapped: Node
    children: Array<NodeWrapper>
    parent: NodeWrapper | null
    type: WrapperType
    size: Array<number>

    constructor(id: string, type: WrapperType, node: Node, parent: NodeWrapper | null) {
        this.id = id
        this.wrapped = node
        this.parent = parent
        this.children = new Array<NodeWrapper>()
        this.type = type

        if (type === WrapperType.Hidden) {
            this.size = [50, nodeHeight]
        } else {
            const isUserVmNode = node?.data?.Type === "libvirt"
            const isVmInterfaceNode = isTopologyInterfaceData(node?.data)
            const isKubernetesCluster = node?.data?.Manager === "k8s" && node?.data?.Type === "cluster"
            const isKubernetesNode = node?.data?.Manager === "k8s" && node?.data?.Type === "node"
            const isKubernetesNamespace = node?.data?.Manager === "k8s" && node?.data?.Type === "namespace"
            const kubernetesType = node?.data?.Manager === "k8s" ? String(node?.data?.Type || "").toLowerCase() : ""
            const isKubernetesWorkload = isKubernetesWorkloadType(kubernetesType)
            const isKubernetesThreeLineCard = isKubernetesThreeLineTopologyType(kubernetesType)
            const isKubernetesDenseLayer = isKubernetesWorkload
                || kubernetesType === "pod"
                || kubernetesType === "persistentvolume"
                || kubernetesType === "persistentvolumeclaim"
                || kubernetesType === "storageclass"
            const kubernetesName = String(node?.data?.Name || "")
            const kubernetesCardWidth = kubernetesName.length <= 14 ? topologyCardWidth : topologyMediumCardWidth
            const kubernetesDenseLayerWidth = Math.max(nodeWidth, kubernetesCardWidth + topologySiblingCardGap)
            this.size = [
                isUserVmNode || isVmInterfaceNode
                    ? nodeWidth + userVmHorizontalGapBoost
                    : isKubernetesCluster
                        ? nodeWidth + kubernetesClusterHorizontalGapBoost
                    : isKubernetesNode
                        ? nodeWidth + kubernetesNodeHorizontalGapBoost
                        : isKubernetesNamespace
                            ? nodeWidth + kubernetesNamespaceHorizontalGapBoost
                        : isKubernetesDenseLayer
                            ? kubernetesDenseLayerWidth
                        : nodeWidth,
                isUserVmNode || isVmInterfaceNode
                    ? nodeHeight + userVmVerticalGapBoost
                    : isKubernetesThreeLineCard
                        // Reserve only the extra physical card height. Adding
                        // another workload-only gap here makes the Workload
                        // Controller -> Pod level visibly taller than every
                        // other Kubernetes boundary.
                        ? nodeHeight + (topologyWorkloadCardHeight - topologyCardHeight)
                        : nodeHeight
            ]
        }
    }
}

interface D3Node {
    data: NodeWrapper
    x: number
    y: number
    children: Array<D3Node>
    parent?: D3Node
}

interface Group {
    id: string
    nodes: Array<D3Node>
}

export interface NodeAttrs {
    name: string
    classes: Array<string>
    icon: string
    iconClass: string
    href: string
    badges: Array<BadgeAttrs>
    weight: number
}

export interface LinkAttrs {
    trafficNote?: string
    classes: Array<string>
    directed: boolean
    label: string
    icon: string
    iconClass: string
    href: string
}

export interface BadgeAttrs {
    text: string
    iconClass?: string
    fill?: string
    stroke?: string
    className?: string
}

interface Props {
    onClick: () => void
    sortNodesFnc: (node1: Node, node2: Node) => number
    onNodeSelected: (node: Node, isSelected: boolean) => void
    className: string
    nodeAttrs: (node: Node) => NodeAttrs
    linkAttrs: (link: Link) => LinkAttrs
    weightTitles?: Map<number, string>
    groupType?: (node: Node) => string
    groupName?: (node: Node, count?: number) => string
    groupSize?: number | ((node: Node) => number)
    groupThreshold?: number | ((node: Node) => number)
    nodeVisible?: (node: Node) => boolean
    displayNodeVisible?: (node: Node) => boolean
    onLinkSelected: (link: Link, isSelected: boolean) => void
    onLinkTagChange: (tags: Map<string, LinkTagState>) => void
    onNodeClicked: (node: Node) => void
    onNodeDblClicked: (node: Node) => void
    defaultNodeTag?: () => string
    defaultLinkTagMode?: (tag: string) => LinkTagState
    vmNameMap?: Record<string, string>
    vmNetworkMap?: MoldVMNetworkMap
    moldNetworkFocusID?: string
    infrastructureVMLayout?: InfrastructureVMLayoutMode
    canvasPattern?: TopologyCanvasPattern
    topologyTheme?: 'light' | 'dark'
    infrastructureNodeView?: InfrastructureNodeView
    kubernetesNodeView?: 'cards' | 'objects'
    onInfrastructureVMLayoutResult?: (result: { wrappedVMs: number; rowCount: number; reason: string }) => void
    onZoomChange?: (zoom: number) => void
    emptyKubernetesContent?: React.ReactNode
    resourceSession?: { endpoint: string; token?: string }
    resourceDataEnabled?: boolean
    kubernetesClusters?: any[]
    moldInventory?: any
    vmDetailMap?: Record<string, any>
    infrastructureHostSummaries?: Record<string, any>
    problemPanelOpen?: boolean
    onReturnToProblems?: () => void
    onProblemResourceNavigate?: (node: Node) => void
    onProblemFocusCleared?: () => void
}

interface GroupNavigatorFilter {
    search: string
}

type TopologyFocusMode = 'connections' | 'problems' | 'problem-navigation'

interface TopologyNodeFocus {
    mode: TopologyFocusMode
    // Keep the selected resource identity outside of the rendered SVG. The
    // rendered node/link sets are derived again after every topology refresh.
    focusedNodeID: string
    focusedNodeName: string
    relatedNodeIDs?: string[]
    connectionScope?: ConnectionScope
    canonicalNodeIDs?: Set<string>
    hiddenNodeCount?: number
    truncated?: boolean
    unknownRelations?: number
    nodeIDs: Set<string>
    relationLinkIDs: Set<string>
    visibleRelationLinkIDs: Set<string>
    hierarchyLinkKeys: Set<string>
    problemStates?: Map<string, ProblemStatus>
    problemContext?: { reason: string; typeLabel: string; scope?: string; clusterName?: string; namespace?: string; status?: ProblemStatus
        related: Array<{ id: string; name: string; typeLabel: string; status: ProblemStatus }> }
}

/**
 * Topology component. Based on a tree enhanced by multiple levels supports.
 */
export class Topology extends React.Component<Props, {}> {

    private tree: any
    private isCtrlPressed: boolean
    private svgDiv: HTMLElement | null
    private svg: Selection<SVGSVGElement, any, null, undefined>
    private g: Selection<SVGGraphicsElement, {}, null, undefined>
    private gGroupRegions: Selection<SVGGraphicsElement, {}, null, undefined>
    private gInfrastructureVMBundles: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLevels: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLevelLabels: Selection<SVGGraphicsElement, {}, null, undefined>
    private gHieraLinks: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLinkOverlays: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLinks: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLinkLabels: Selection<SVGGraphicsElement, {}, null, undefined>
    private gLinkWraps: Selection<SVGGraphicsElement, {}, null, undefined>
    private gGroups: Selection<SVGGraphicsElement, {}, null, undefined>
    private gGroupButtons: Selection<SVGGraphicsElement, {}, null, undefined>
    private gNodes: Selection<SVGGraphicsElement, {}, null, undefined>
    private gRaisedLinkLabels: Selection<SVGGraphicsElement, {}, null, undefined>
    private topologyContextMenuRoot: HTMLDivElement | null
    private reactRoots = new TopologyReactRoots()
    private objectCardRenderKeys = new WeakMap<Element, string>()
    private resourceData?: TopologyResourceData
    private nodeResourceListeners = new Set<() => void>()
    private resourceRefs = new Map<string, TopologyResourceRef>()
    private lldpExpiryTimer?: number
    private resourceRefreshTimer?: number
    private resourceCardRefreshTimer?: number
    private zoom: zoom
    private liner: line
    private raisedLinkLabelID: string
    // SVG selection cleanup can run on the first sync, before renderTree.
    private d3nodes = new Map<string, D3Node>()
    private absTransformX: number
    private absTransformY: number
    private nodeTagActive: string
    private nodeTagCount: Map<string, number>
    private linkTagCount: Map<string, number>
    private invalidated: boolean
    private levelGuideLayout = new Map<number, LayerGuideLayout>()
    private levelGuideMetrics = new Map<number, { key: string; titleY: number; titleHeight: number; iconY: number; iconHeight: number; iconFont: number }>()
    private levelGuidePaintKeys = new WeakMap<Element, string>()
    private levelRects: Array<LevelRect>
    private groups: Map<string, NodeWrapper>
    private groupStates: Map<string, NodeState>
    private groupStateOwners = new Map<string, string>()
    private groupStateMembers = new Map<string, Set<string>>()
    private nodeGroup: Map<string, NodeWrapper>
    private weights: Array<number>
    private visibleLinksCache: Array<Link> | undefined
    private hoverPreview?: TopologyHoverPreview
    private startup?: TopologyStartup
    private hoverPreviewCards = new Map<string, TopologyHoverPreviewCard>()
    private hoverPreviewTransform?: string
    private viewportPaintFrame = 0
    private viewportTransform?: { x: number; y: number; k: number; toString(): string }
    private viewportCaptionScale?: number
    private viewportReportedScale?: number
    private viewportGestureActive = false
    private relationHoverFrame = 0
    private relationHoveredID?: string
    private relationHierarchyIDs = new WeakMap<object, { source: string; targets: string[] }>()
    private infrastructureCompactPlan?: InfrastructureCompactPlan
    private infrastructureGeometry?: InfrastructureGeometryClient
    private infrastructureDeferredRelayout = false
    private infrastructureDeferredFit = false
    private infrastructureInitialPlanCache = new Map<string, InfrastructureCompactPlan>()
    private infrastructureTrafficRouteCache = new Map<string, Map<string, CompactRoute>>()
    private infrastructureTrafficRoutes = new Map<string, CompactRoute>()
    private relocatedSwitchPorts = new Set<string>()
    private infrastructureSceneLayout?: { key: string; positions: Map<string, { x: number; y: number }> }
    private infrastructureTrafficRouteKey = ''
    private infrastructureCompactKey = ''
    private infrastructureCompactVMKey = ''
    private infrastructureCompactResultKey = ''
    private infrastructureResizeTimer?: number
    private infrastructureLayoutTransition = false
    private infrastructurePresentationChangePending = false
    private lastVmNameMapRef: Record<string, string> | undefined
    private lastVmNetworkMapRef: Record<string, Array<{ networkName: string, macAddress: string, ipAddress: string }>> | undefined
    private pinnedContainerMiniNodeID: string
    private expandedContainerMiniNodeIDs: Set<string>
    // Group-list visibility is independent of NodeState.selected (link focus).
    private selectedGroupListNodeIDs: Set<string>
    private groupNavigatorFilters: Map<string, GroupNavigatorFilter>
    private groupNavigatorRenderKeys: Map<string, string>
    private zoomFitTimeoutID: number
    private zoomFitAnimationFrameID: number
    private zoomFitPending = false
    private viewportManuallyAdjusted = false
    private zoomFitAnchor?: TopologyZoomFitAnchor
    private branchViewportAnchor?: TopologyZoomFitAnchor & { originX?: number; originY?: number }
    private branchViewportPreserved = false
    private zoomFitMinScale = topologyAutoFitMinScale
    private zoomFitMaxScale?: number
    private layerCardLayouts = new Map<string, TopologyCardLayout>()
    private kubernetesMetricLayoutKey = ''
    private cardWidthCache = new WeakMap<D3Node, number>()
    private cardHeightCache = new WeakMap<D3Node, number>()
    private kubernetesProblemsOnly: boolean
    private kubernetesAttentionPathIDs: Set<string>
    private kubernetesProblemsExpandedSnapshot: Map<string, boolean> | null
    private kubernetesProblemsGroupSnapshot: Map<string, NodeState> | null
    private collectedRelations = new Map<string, RelationEdge>()
    private relationGraphCache?: TopologyRelationGraph
    private relationshipExplorer?: { anchorID: string; hops: number; types: Set<RelationshipRelationType>; limit: number; relationID?: string }
    private relationshipNeighborhood?: RelationshipNeighborhood
    private relationshipFullView?: { transform: typeof zoomIdentity; expanded: Map<string, boolean>;
        groups: Map<string, NodeState>; displayed: Set<string> }
    private relationshipReturnViewport?: typeof zoomIdentity
    private relationshipLastView?: { anchorID: string; hops: number; types: Set<RelationshipRelationType>; limit: number; transform: typeof zoomIdentity }
    private topologyNodeFocus: TopologyNodeFocus | null
    private problemViewportMoving = false
    private problemViewportRenderPending = false
    private problemViewportRenderFrame = 0
    private topologySyncInProgress: boolean

    root: Node
    nodes: Map<string, Node>
    links: Map<string, Link>
    nodeTagStates: Map<string, boolean>
    linkTagStates: Map<string, LinkTagState>
    weightTitles: Map<number, string>

    constructor(props: Props) {
        super(props)

        if (this.props.weightTitles) {
            this.weightTitles = this.props.weightTitles
        } else {
            this.weightTitles = new Map<number, string>()
        }

        this.tree = flextree();

        this.initTree()

        this.isCtrlPressed = false
        this.raisedLinkLabelID = ""
        this.pinnedContainerMiniNodeID = ""
        this.expandedContainerMiniNodeIDs = new Set<string>()
        this.selectedGroupListNodeIDs = new Set<string>()
        this.groupNavigatorFilters = new Map<string, GroupNavigatorFilter>()
        this.kubernetesProblemsOnly = false
        this.kubernetesAttentionPathIDs = new Set<string>()
        this.kubernetesProblemsExpandedSnapshot = null
        this.kubernetesProblemsGroupSnapshot = null
        this.topologyNodeFocus = null
        this.topologySyncInProgress = false
        this.topologyContextMenuRoot = null
        this.groupNavigatorRenderKeys = new Map<string, string>()
        this.zoomFitTimeoutID = 0
        this.zoomFitAnimationFrameID = 0
    }
    componentDidMount() {
        this.infrastructureGeometry = new InfrastructureGeometryClient(createInfrastructureGeometryWorker, () => {
            if (this.infrastructureDeferredRelayout) this.relayoutInfrastructureVMs()
            else this.renderTree()
        })
        select("body")
            .on("keydown.topology", () => {
                if (event.keyCode === 17) {
                    this.isCtrlPressed = true
                }
                if (event.keyCode === 27) {
                    this.hideNodeContextMenu()
                    this.clearTopologyNodeFocus()
                    this.clearInfrastructureFocus()
                }
            })
            .on("keyup.topology", () => {
                if (event.keyCode === 17) {
                    this.isCtrlPressed = false
                }
            })

        this.createSVG()
        this.startResourceData()
        this.resourceRefreshTimer = window.setInterval(() => this.syncResourceData(), 60000)
    }

    componentDidUpdate(prevProps: Props) {
        this.cardWidthCache = new WeakMap()
        this.cardHeightCache = new WeakMap()
        if (prevProps.kubernetesNodeView !== this.props.kubernetesNodeView && this.nodeTagActive.toLowerCase() === 'kubernetes') {
            this.hoverPreview?.hide(); this.cancelScheduledZoomFit(); this.svg.interrupt()
            const selected = Array.from(this.d3nodes.values()).find(node => node.data.wrapped.state.selected)
            const transform = (this.svg.node() as any).__zoom || zoomIdentity
            if (selected) this.branchViewportAnchor = { nodeID: selected.data.id, x: selected.x * transform.k + transform.x, y: selected.y * transform.k + transform.y }
            this.infrastructurePresentationChangePending = true; this.invalidated = true; this.renderTree()
            if (!selected) this.zoomFitAfterRender()
        }
        if (prevProps.infrastructureVMLayout !== this.props.infrastructureVMLayout
            || prevProps.infrastructureNodeView !== this.props.infrastructureNodeView
            || (this.props.infrastructureVMLayout === 'compact' && prevProps.vmNetworkMap !== this.props.vmNetworkMap)) {
            if (prevProps.infrastructureNodeView !== this.props.infrastructureNodeView) {
                this.hoverPreview?.hide()
                this.infrastructurePresentationChangePending = true
                // Preserve selection/group state and camera anchors, but do not
                // carry large-card VM row positions into a different footprint.
                this.infrastructureCompactPlan = undefined
                this.infrastructureCompactKey = ''
                this.infrastructureCompactVMKey = ''
                this.infrastructureSceneLayout = undefined
            }
            this.relayoutInfrastructureVMs()
        }
        if (prevProps.moldNetworkFocusID !== this.props.moldNetworkFocusID || prevProps.vmNetworkMap !== this.props.vmNetworkMap
            || prevProps.vmDetailMap !== this.props.vmDetailMap) this.applyMoldNetworkFocus()
        if (prevProps.vmNetworkMap !== this.props.vmNetworkMap) this.refreshResourceCards()
        if (prevProps.resourceSession?.endpoint !== this.props.resourceSession?.endpoint
            || prevProps.resourceSession?.token !== this.props.resourceSession?.token
            || prevProps.resourceDataEnabled !== this.props.resourceDataEnabled) this.startResourceData()
        if (prevProps.kubernetesClusters !== this.props.kubernetesClusters || prevProps.moldInventory !== this.props.moldInventory
            || prevProps.vmDetailMap !== this.props.vmDetailMap || prevProps.infrastructureHostSummaries !== this.props.infrastructureHostSummaries) {
            this.syncResourceData()
            this.refreshResourceCards()
        }
    }

    nodeObjectStatus(node: Node, links?: Link[]) {
        const ref = this.resourceRefs.get(node.id)
        return topologyNodeStatusPresentation(node, {
            links: (links || Array.from(this.links.values()).filter(link => link.source.id === node.id || link.target.id === node.id)).filter(link => !isExpiredLLDPLink(link)),
            resourceData: { detail: this.resourceData?.get(ref?.detail), summary: this.resourceData?.get(ref?.summary),
                wall: this.resourceData?.get(ref?.wall), host: this.resourceData?.get(ref?.host),
                inventory: ['host', 'libvirt'].includes(String(node.data?.Type).toLowerCase())
                    ? topologyInventoryData(node, this.props.moldInventory, this.props.vmDetailMap) : undefined }
        })
    }

    nodeResourceSnapshot(node: Node): TopologyResourceSnapshot {
        const ref = this.resourceRefs.get(node.id)
        return { detail: this.resourceData?.get(ref?.detail), wall: this.resourceData?.get(ref?.wall), nodeVM: ref?.nodeVM }
    }

    resolveExternalObject(selector: ExternalObjectSelector) {
        return resolveExternalObject(selector, this.nodes, this.collectedRelations.values())
    }

    subscribeNodeResources(listener: () => void): () => void {
        this.nodeResourceListeners.add(listener)
        return () => { this.nodeResourceListeners.delete(listener) }
    }

    private notifyNodeResources() {
        this.nodeResourceListeners.forEach(listener => listener())
    }

    private startResourceData() {
        this.resourceData?.dispose()
        this.resourceData = undefined
        this.resourceRefs.clear()
        if (this.props.resourceSession && this.props.resourceDataEnabled !== false) {
            // Host responses can resolve a different Wall address. Replan
            // immediately before the request queue pumps; coalesce only paint.
            this.resourceData = new TopologyResourceData(() => { this.syncResourceData(); this.refreshResourceCards() })
            this.syncResourceData()
        }
        this.notifyNodeResources()
        this.refreshResourceCards()
    }

    private syncResourceData() {
        if (!this.resourceData || !this.props.resourceSession) return
        const visible = Array.from(this.d3nodes.values()).filter(node => node.data.type === WrapperType.Normal && node.data.wrapped !== this.root)
            .map(node => node.data.wrapped)
        const plan = topologyResourcePlan(visible, this.props.resourceSession.endpoint, this.props.kubernetesClusters,
            this.props.moldInventory, this.props.vmDetailMap, id => this.resourceData?.get(this.resourceRefs.get(id)?.host))
        this.resourceRefs = plan.refs
        this.resourceData.sync(plan.requests, this.props.resourceSession.token)
        this.notifyNodeResources()
    }

    refreshKubernetesObservations() { this.refreshResourceCards() }

    private refreshResourceCards() {
        if (this.resourceCardRefreshTimer !== undefined) return
        this.resourceCardRefreshTimer = window.setTimeout(() => {
            this.resourceCardRefreshTimer = undefined
            if (this.deferProblemViewportRender()) return
            const root = this.d3nodes.get('root')
            if (root && this.gNodes) {
                const metricsIndex = this.nodeTagActive?.toLowerCase() === 'kubernetes' ? this.createResourceMetricsIndex() : undefined
                if (metricsIndex && this.kubernetesMetricsLayoutSignature(metricsIndex) !== this.kubernetesMetricLayoutKey) {
                    this.invalidated = true
                    this.renderTree()
                    return
                }
                this.renderNodes(root, true, metricsIndex)
                this.refreshTopologyNodeFocus()
                this.applyTopologyNodeFocus()
                this.syncTopologyRelationEmphasis()
            }
        }, 30)
    }

    componentWillUnmount() {
        if (this.viewportPaintFrame) window.cancelAnimationFrame(this.viewportPaintFrame)
        this.infrastructureGeometry?.dispose()
        if (this.relationHoverFrame) window.cancelAnimationFrame(this.relationHoverFrame)
        this.hoverPreview?.hide()
        this.hoverPreviewCards.clear()
        if (this.problemViewportRenderFrame) window.cancelAnimationFrame(this.problemViewportRenderFrame)
        if (this.lldpExpiryTimer !== undefined) window.clearTimeout(this.lldpExpiryTimer)
        this.nodeResourceListeners.clear()
        if (this.infrastructureResizeTimer !== undefined) window.clearTimeout(this.infrastructureResizeTimer)
        this.resourceData?.dispose()
        if (this.resourceRefreshTimer !== undefined) window.clearInterval(this.resourceRefreshTimer)
        if (this.resourceCardRefreshTimer !== undefined) window.clearTimeout(this.resourceCardRefreshTimer)
        select("body")
            .on("keydown.topology", null)
            .on("keyup.topology", null)

        this.cancelScheduledZoomFit()
        this.hideNodeContextMenu()

        if (this.svg) {
            this.svg.on(".zoom", null)
        }
        if (this.svgDiv) {
            select(this.svgDiv).selectAll<SVGGElement, unknown>("g.node")
                .each((_d, index, elements) => this.unmountNodeContent(elements[index]))
            select(this.svgDiv).selectAll('*').interrupt().interrupt('link-geometry')
            select(this.svgDiv).select("svg").remove()
        }
    }

    private onResize(rect: any) {
        if (!this.svg) {
            return
        }
        this.svg
            .attr("width", rect.width)
            .attr("height", rect.height)
        if (this.zoomFitPending) this.zoomFitAfterRender(this.zoomFitMinScale, this.zoomFitMaxScale, this.zoomFitAnchor)
        if (this.props.infrastructureVMLayout === 'compact' && this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            if (this.infrastructureResizeTimer !== undefined) window.clearTimeout(this.infrastructureResizeTimer)
            this.infrastructureResizeTimer = window.setTimeout(() => {
                this.infrastructureResizeTimer = undefined
                this.relayoutInfrastructureVMs()
            }, 150)
        }
    }

    private relayoutInfrastructureVMs() {
        if (!this.svg || !this.g || !this.d3nodes.size) return
        const fitPending = this.zoomFitPending
        if (!fitPending && !this.branchViewportAnchor && !this.startup?.loading) {
            const selected = Array.from(this.d3nodes.values()).find(node =>
                (node.data.type === WrapperType.Group || node.data.type === WrapperType.Normal) && node.data.wrapped.state.selected)
            if (selected) { this.captureGroupViewport(selected.data.id); this.branchViewportPreserved = false }
        }
        const preserveBranch = !!this.branchViewportAnchor
        this.cancelScheduledZoomFit()
        this.svg.interrupt()
        const anchor = Array.from(this.d3nodes.values()).find(node => node.data.wrapped.state.selected && node.data.type === WrapperType.Normal)
        const old = anchor ? { id: anchor.data.id, x: anchor.x, y: anchor.y } : undefined
        const transform = (this.svg.node() as any).__zoom || zoomIdentity
        this.invalidated = true
        this.infrastructureLayoutTransition = true
        try { this.renderTree() } finally { this.infrastructureLayoutTransition = false }
        this.infrastructureDeferredRelayout = !!this.infrastructureGeometry?.waiting
        const next = old && this.d3nodes.get(old.id)
        if (!preserveBranch && next && old && (Math.abs(old.x - next.x) > 0.01 || Math.abs(old.y - next.y) > 0.01)) this.svg.call(this.zoom.transform,
            zoomIdentity.translate(transform.x + (old.x - next.x) * transform.k, transform.y + (old.y - next.y) * transform.k).scale(transform.k))
        if (fitPending) this.zoomFitAfterRender(this.zoomFitMinScale, this.zoomFitMaxScale)
    }

    private nodeDisplayNameForGroupList(node: Node): string {
        const attrsName = this.props.nodeAttrs(node).name || node.data?.Name || node.id
        const vmNameMap = this.props.vmNameMap || {}
        if (String(node.data?.Type || "").toLowerCase() === "libvirt") {
            const candidates = [
                attrsName,
                node.data?.Name,
                node.data?.LibvirtName,
                node.data?.UUID,
                node.data?.ID,
                node.data?.ExtID
            ]
                .map((v) => typeof v === "string" ? v.trim() : "")
                .filter((v, idx, arr) => !!v && arr.indexOf(v) === idx)
            for (const key of candidates) {
                if (vmNameMap[key]) {
                    return vmNameMap[key]
                }
            }
        }
        return vmNameMap[attrsName] || attrsName
    }

    private groupNavigatorFilter(groupID: string): GroupNavigatorFilter {
        return this.groupNavigatorFilters.get(groupID) || { search: "" }
    }

    private setGroupNavigatorFilter(groupID: string, patch: Partial<GroupNavigatorFilter>) {
        const current = this.groupNavigatorFilter(groupID)
        this.groupNavigatorFilters.set(groupID, {
            search: patch.search !== undefined ? patch.search : current.search
        })
        this.renderTree()
    }

    private filteredGroupNavigatorNodes(nodes: Node[], groupID: string): Node[] {
        const filter = this.groupNavigatorFilter(groupID)
        const search = filter.search.trim().toLowerCase()
        return nodes.filter((node) => {
            const name = this.nodeDisplayNameForGroupList(node)
            return !search || name.toLowerCase().indexOf(search) >= 0
        })
    }

    private syncGroupDisplaySize(group: Node) {
        const currentChildren = group.children.filter(child => !isKubernetesPod(child) || isCurrentKubernetesPod(child))
        group.state.groupFullSize = currentChildren.length > 0
            && currentChildren.every(child => this.selectedGroupListNodeIDs.has(child.id))
    }

    private toggleGroupListNode(child: Node) {
        const group = this.nodeGroup.get(child.id)
        if (group) this.captureGroupViewport(group.id || group.wrapped.id)
        this.hideNodeContextMenu()
        if (group) {
            group.wrapped.state.expanded = true
            group.wrapped.state.groupFullSize = false
            group.wrapped.state.groupOffset = 0
        }
        const visible = this.selectedGroupListNodeIDs.has(child.id)
        if (visible) {
            this.selectedGroupListNodeIDs.delete(child.id)
        } else {
            this.selectedGroupListNodeIDs.add(child.id)
        }
        if (group) this.syncGroupDisplaySize(group.wrapped)
        this.renderTree()
        this.hideLinks()
        this.fitAfterBranchChange()
    }

    private setGroupListNodes(children: Node[], visible: boolean) {
        this.hideNodeContextMenu()
        const groups = new Set<Node>()
        children.forEach(child => {
            const group = this.nodeGroup.get(child.id)
            if (group) {
                group.wrapped.state.expanded = true
                group.wrapped.state.groupFullSize = false
                group.wrapped.state.groupOffset = 0
                groups.add(group.wrapped)
            }
            const alreadyVisible = this.selectedGroupListNodeIDs.has(child.id)
            if (visible && !alreadyVisible) {
                this.selectedGroupListNodeIDs.add(child.id)
            }
            if (!visible && alreadyVisible) {
                this.selectedGroupListNodeIDs.delete(child.id)
            }
        })
        groups.forEach(group => this.syncGroupDisplaySize(group))
        if (groups.size === 1) this.captureGroupViewport(Array.from(groups)[0].id)
        this.renderTree()
        this.hideLinks()
        this.fitAfterBranchChange()
    }

    toggleGroupChildDisplay(child: Node) {
        this.toggleGroupListNode(child)
    }

    setGroupChildrenDisplay(children: Node[], visible: boolean) {
        this.setGroupListNodes(children, visible)
    }

    groupVisibleNodeIDs(): Set<string> {
        const ids = new Set(this.selectedGroupListNodeIDs)
        this.groups.forEach((group) => {
            if (!group.wrapped.state.expanded || !group.wrapped.state.groupFullSize) {
                return
            }
            group.wrapped.children
                .filter(child => !isKubernetesPod(child) || isCurrentKubernetesPod(child))
                .forEach((child) => ids.add(child.id))
        })
        return ids
    }

    private createSVG() {
        if (!this.svgDiv) {
            return
        }

        var width = this.svgDiv.clientWidth
        var height = this.svgDiv.clientHeight

        this.svg = select(this.svgDiv).append("svg")
            .attr("width", width)
            .attr("height", height)
            .on("click", () => {
                this.clearRaisedLinkLabel()
                this.hideNodeContextMenu()
                this.props.onClick()
            })

        var defs = this.svg.append("defs")
        const panelGlass = defs.append('linearGradient')
            .attr('id', 'level-label-panel-glass').attr('x1', '0%').attr('y1', '0%')
            .attr('x2', '100%').attr('y2', '100%')
        panelGlass.append('stop').attr('offset', '0%').attr('class', 'level-label-panel-glass-start')
        panelGlass.append('stop').attr('offset', '100%').attr('class', 'level-label-panel-glass-end')
        const activeGlass = defs.append('linearGradient')
            .attr('id', 'level-label-active-glass').attr('x1', '0%').attr('x2', '100%')
        activeGlass.append('stop').attr('offset', '0%').attr('class', 'level-label-active-glass-start')
        activeGlass.append('stop').attr('offset', '100%').attr('class', 'level-label-active-glass-end')
        defs.append('filter').attr('id', 'level-label-panel-shadow')
            .attr('x', '-40%').attr('y', '-20%').attr('width', '180%').attr('height', '140%')
            .append('feDropShadow').attr('class', 'level-label-panel-shadow')
            .attr('dx', 0).attr('dy', 6).attr('stdDeviation', 9)
        defs
            .append("marker")
            .attr("id", "link-marker")
            .attr("viewBox", "-5 -5 10 10")
            .attr("markerWidth", 6)
            .attr("markerHeight", 6)
            .attr("orient", "auto")
            .append("path")
            .attr("class", "link-marker")
            .attr("d", "M 0,0 m -5,-5 L 5,-5 L 5,5 L -5,5 Z")

        defs
            .append("marker")
            .attr("id", "link-directed-marker")
            .attr("viewBox", "-5 -5 10 10")
            .attr("markerWidth", 6)
            .attr("markerHeight", 6)
            .attr("orient", "auto-start-reverse")
            .append("path")
            .attr("class", "link-marker link-directed-marker")
            .attr("d", "M 0,0 m -5,-5 L 5,0 L -5,5 Z")

        // SVG-native dots move and zoom with the topology, without a hit target.
        for (let variant = 0; variant < 4; variant++) {
            const pattern = defs.append("pattern")
                .attr("id", `topology-group-dots-${variant}`)
                .attr("patternUnits", "userSpaceOnUse")
                .attr("width", 12).attr("height", 12)
            pattern.append("circle").attr("cx", 3).attr("cy", 3)
                .attr("r", 1).attr("class", `topology-group-dot topology-group-dot--${variant}`)
            const surface = defs.append('linearGradient')
                .attr('id', `topology-group-surface-${variant}`)
                .attr('x1', '0%').attr('y1', '0%').attr('x2', '0%').attr('y2', '100%')
            ;[['0%', 0.52], ['45%', 0.92], ['100%', 0.76]].forEach(([offset, opacity]) => {
                surface.append('stop').attr('offset', offset)
                    .attr('class', `topology-group-surface-stop topology-group-surface-stop--${variant}`)
                    .attr('stop-opacity', opacity)
            })
        }

        const markerOverlay = (id: string) => {
            defs
                .append("marker")
                .attr("id", id)
                .attr("viewBox", "-5 -5 10 10")
                .attr("markerWidth", 1)
                .attr("markerHeight", 1)
                .attr("orient", "auto")
                .append("path")
                .attr("class", id)
                .attr("d", "M 0,0 m -5,-5 L 5,-5 L 5,5 L -5,5 Z")
        }
        markerOverlay("link-overlay-marker")
        markerOverlay("link-overlay-selected-marker")

        var filter = defs.append("filter")
            .attr("id", "drop-shadow")
            .attr("height", "150%")

        filter.append("feGaussianBlur")
            .attr("in", "SourceGraphic")
            .attr("stdDeviation", 5)
            .attr("result", "blur")

        filter.append("feOffset")
            .attr("in", "blur")
            .attr("dx", 0)
            .attr("dy", 0)
            .attr("result", "offsetBlur")

        var feMerge = filter.append("feMerge")

        feMerge.append("feMergeNode")
            .attr("in", "offsetBlur")
        feMerge.append("feMergeNode")
            .attr("in", "SourceGraphic")

        this.absTransformX = this.absTransformY = 0

        this.zoom = zoom()
            .scaleExtent([0.02, 1.5])
            .on("start", () => {
                this.viewportGestureActive = true
                if (this.relationHoveredID) this.overNode(this.relationHoveredID, false)
                this.g?.classed('is-viewport-moving', true)
                if (event.sourceEvent) this.hoverPreview?.suspend()
                if (event.sourceEvent) this.cancelScheduledZoomFit()
                this.problemViewportMoving = this.topologyNodeFocus?.mode === 'problem-navigation'
            })
            .on("end", () => {
                this.flushViewportPaint()
                this.viewportGestureActive = false
                this.g?.classed('is-viewport-moving', false)
                this.hoverPreview?.resume(); this.finishProblemViewportMove()
            })
            .on("zoom", () => {
                const previewTransform = event.transform.toString()
                if (this.hoverPreviewTransform !== previewTransform) this.hoverPreview?.suspend()
                this.hoverPreviewTransform = previewTransform
                // start also fires for a plain click; only an actual gesture
                // changing the transform should take over the viewport.
                if (['wheel', 'mousemove', 'touchmove'].includes(event.sourceEvent?.type)) {
                    this.branchViewportAnchor = undefined
                    this.viewportManuallyAdjusted = true
                    this.cancelScheduledZoomFit()
                }
                this.hideNodeContextMenu()
                this.absTransformX = event.transform.x * 1 / event.transform.k
                this.absTransformY = event.transform.y * 1 / event.transform.k
                this.scheduleViewportPaint(event.transform)
                // Panning does not change the zoom control or host caption
                // dimensions. Avoid notifying React and rewriting foreignObjects.
                if (this.props.onZoomChange && this.viewportReportedScale !== event.transform.k) {
                    this.viewportReportedScale = event.transform.k
                    this.props.onZoomChange(event.transform.k)
                }
            })


        this.svg.call(this.zoom)
            .on("dblclick.zoom", null)

        this.g = this.svg
            .append("g")
            .attr('class', 'topology-scene')

        // Background regions are independent of layout, selection and links.
        this.gGroupRegions = this.g.append("g")
            .attr("class", "topology-group-regions")
            .attr("aria-hidden", "true")
            .attr("pointer-events", "none")

        // levels group
        this.gLevels = this.g.append("g")
            .attr("class", "levels")

        // groups group, yes read it correctly groups group
        this.gGroups = this.g.append("g")
            .attr("class", "groups")

        // Presentation surfaces only; never intercept card/edge interactions.
        this.gInfrastructureVMBundles = this.g.append('g')
            .attr('class', 'infrastructure-vm-bundles')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')

        // hiera links group
        this.gHieraLinks = this.g.append("g")
            .attr("class", "hiera-links")

        // link overlay group, like highlight
        this.gLinkOverlays = this.g.append("g")
            .attr("class", "link-overlays")

        // non-hiera links group
        this.gLinks = this.g.append("g")
            .attr("class", "links")

        // link labels
        this.gLinkLabels = this.g.append("g")
            .attr("class", "link-labels")

        // link wrapper group, used to catch mouse event
        this.gLinkWraps = this.g.append("g")
            .attr("class", "link-wraps")

        // groups group, yes read it correctly groups group
        this.gGroupButtons = this.g.append("g")
            .attr("class", "group-buttons")

        // nodes group
        this.gNodes = this.g.append("g")
            .attr("class", "nodes")

        // levels group
        this.gLevelLabels = this.g.append("g")
            .attr("class", "level-labels")
        this.gLevelLabels.append('rect')
            .attr('class', 'level-label-backdrop')
            .attr('pointer-events', 'none').attr('aria-hidden', 'true')
        this.gLevelLabels.append('rect')
            .attr('class', 'level-label-panel-surface')
            .attr('pointer-events', 'none').attr('aria-hidden', 'true')

        // clicked link labels are copied here so they can be read above nodes.
        this.gRaisedLinkLabels = this.g.append("g")
            .attr("class", "raised-link-labels")

        this.liner = line()
            .x(d => d.x)
            .y(d => d.y)
            .curve(curveCardinalClosed.tension(0.7))

        this.setZoomLevel(topologyInitialScale, false, false)
        document.fonts?.ready.then(() => {
            if (!this.svgDiv?.isConnected) return
            this.levelGuideMetrics.clear()
            this.showAllLevelLabels()
        })
    }

    static defaultState(): NodeState {
        return { expanded: false, selected: false, mouseover: false, groupOffset: 0, groupFullSize: false }
    }

    resetTree(preserveTopologyFocus = false, deferRender = false) {
        this.startup?.begin()
        this.branchViewportAnchor = undefined
        this.branchViewportPreserved = false
        this.topologySyncInProgress = preserveTopologyFocus
        this.unpinNodes()
        this.unselectAllNodes()
        this.unselectAllLinks()
        this.initTree()
        if (!deferRender) this.renderTree()
    }

    completeTopologySync() {
        this.topologySyncInProgress = false
        this.refreshTopologyNodeFocus()
        this.applyTopologyNodeFocus()
        if (this.startup?.loading) this.renderTree()
    }

    beginTopologyLoad() { this.startup?.begin(); this.hoverPreview?.hide() }

    private initTree() {
        this.relationshipExplorer = undefined; this.relationshipNeighborhood = undefined
        this.relationshipFullView = undefined; this.relationshipReturnViewport = undefined
        this.relationshipLastView = undefined
        if (this.relationHoverFrame) window.cancelAnimationFrame(this.relationHoverFrame)
        this.relationHoverFrame = 0
        this.relationHoveredID = undefined
        this.hoverPreviewCards?.clear()
        this.infrastructureInitialPlanCache.clear()
        this.infrastructureTrafficRouteCache.clear()
        this.infrastructureGeometry?.clear()
        this.collectedRelations?.clear()
        this.relationGraphCache = undefined
        this.infrastructureSceneLayout = undefined
        var state = { expanded: true, selected: false, mouseover: false, groupOffset: 0, groupFullSize: false }

        this.root = new Node("root", ["root"], { Name: "root", Type: "root" }, state, 0)

        this.nodes = new Map<string, Node>()
        this.nodeTagStates = new Map<string, boolean>()
        this.nodeTagCount = new Map<string, number>()
        this.nodeTagActive = this.props.defaultNodeTag ? this.props.defaultNodeTag() : ""

        this.links = new Map<string, Link>()
        this.linkTagStates = new Map<string, LinkTagState>()
        this.linkTagCount = new Map<string, number>()

        this.levelRects = new Array<LevelRect>()

        this.groups = new Map<string, NodeWrapper>()
        this.groupStates = new Map<string, NodeState>()
        this.groupStateOwners.clear()
        this.groupStateMembers.clear()
        this.groupNavigatorFilters?.clear()
        this.groupNavigatorRenderKeys?.clear()
        this.expandedContainerMiniNodeIDs?.clear()
        this.selectedGroupListNodeIDs?.clear()
        this.nodeGroup = new Map<string, NodeWrapper>()

        this.weights = new Array<number>()

        this.invalidated = true
    }

    setLinkTagState(tag: string, state: LinkTagState) {
        this.linkTagStates.set(tag, state)
        this.resetCacheAndRenderTree()
    }

    expandAllNodes() {
        if (this.relationshipExplorer) {
            this.relationshipExplorer.hops = Math.min(6, this.relationshipExplorer.hops + 1)
            this.refreshRelationshipExplorer(); return
        }
        if (this.props.infrastructureNodeView === 'objects' && this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            // Expand is a drilldown at the current reading scale. Explicit Fit
            // remains available for an overview of the entire expanded graph.
            const candidates = Array.from(this.d3nodes.values()).filter(node => node.data.type !== WrapperType.Hidden
                && node.data.wrapped !== this.root && (node.data.wrapped.state.selected || this.isHostSubtreeRoot(node)))
            const transform = (this.svg?.node() as any)?.__zoom || zoomIdentity, view = this.viewSize()
            candidates.sort((a, b) => Number(b.data.wrapped.state.selected) - Number(a.data.wrapped.state.selected)
                || Math.abs(a.x * transform.k + transform.x - view.width / 2) - Math.abs(b.x * transform.k + transform.x - view.width / 2))
            if (candidates[0]) this.captureGroupViewport(candidates[0].data.id)
        }
        // 1. 모든 실제 Node 트리를 전부 expanded 처리
        const expand = (node: Node | null) => {
            if (!node) {
                return
            }

            node.state.expanded = true
            node.children.forEach(child => expand(child))
        }

        // Discover proxy groups without laying out/painting an intermediate
        // tree. Only the final, fully expanded tree needs a DOM update.
        expand(this.root)
        this.invalidated = true
        this.normalizeTree(this.root)

        // 2차: 이제 groupStates 안에 새로 생성된 그룹 상태까지 모두 들어왔으므로
        //      여기에서 "완전 펼침" 설정을 일괄 적용합니다.
        this.groupStates.forEach((state, groupID) => {
            state.expanded = true
            state.groupFullSize = true
            state.groupOffset = 0
            const group = this.groups.get(groupID)
            if (group) this.setFullGroupDisplay(group.wrapped, true)
        })

        // 3차: 그룹 상태 변경을 반영해서 다시 한 번 전체 토폴로지를 렌더링합니다.
        this.invalidated = true
        this.resetCacheAndRenderTree()
        this.fitAfterBranchChange()
    }

    // 전체 토폴로지를 한 번에 접는 기능입니다.
    // - root 아래의 모든 Node.expanded 를 false 로
    // - 그룹 상태(groupStates)도 모두 접힌 상태로 초기화합니다.
    collapseAllNodes() {
        if (this.relationshipExplorer) {
            this.relationshipExplorer.hops = 1; this.refreshRelationshipExplorer(); return
        }
        // 1) 실제 Node 트리 전체를 접기 (root 는 보존)
        const collapse = (node: Node | null, isRoot: boolean) => {
            if (!node) {
                return
            }

            // root 자체는 그대로 두고, 그 아래부터 모두 접습니다.
            if (!isRoot) {
                node.state.expanded = false
            }

            node.children.forEach(child => collapse(child, false))
        }

        collapse(this.root, true)

        // 2) 그룹 상태(NodeWrapper 에 대응되는 groupStates)도 모두 접기
        this.groupStates.forEach(state => {
            state.expanded = false
            state.groupFullSize = false
            state.groupOffset = 0
        })
        this.selectedGroupListNodeIDs.clear()

        // 3) 전체 토폴로지 다시 그리기
        this.invalidated = true
        this.resetCacheAndRenderTree()
        this.fitAfterBranchChange()
    }

    /** Enable or disable the Kubernetes attention-path view. Problem branches
     * are expanded once here; subsequent user collapse/expand is respected. */
    setKubernetesProblemsOnly(enabled: boolean) {
        if (this.kubernetesProblemsOnly === enabled) return

        if (enabled) {
            this.kubernetesProblemsExpandedSnapshot = new Map<string, boolean>()
            this.nodes.forEach(node => this.kubernetesProblemsExpandedSnapshot!.set(node.id, !!node.state.expanded))
            this.kubernetesProblemsGroupSnapshot = new Map<string, NodeState>()
            this.groupStates.forEach((state, id) => this.kubernetesProblemsGroupSnapshot!.set(id, { ...state }))

            this.kubernetesProblemsOnly = true
            this.refreshKubernetesAttentionPaths()
            this.kubernetesAttentionPathIDs.forEach(id => {
                const node = this.nodes.get(id)
                if (node && node.children.some(child => this.kubernetesAttentionPathIDs.has(child.id))) {
                    node.state.expanded = true
                }
            })

            // First render creates the synthetic groups for the retained
            // branches. Expand those groups only on this activation edge.
            this.invalidated = true
            this.resetCacheAndRenderTree()
            this.groups.forEach((_group, groupID) => {
                const state = this.groupStates.get(groupID)
                if (!state) return
                state.expanded = true
                state.groupFullSize = true
                state.groupOffset = 0
            })
        } else {
            this.kubernetesProblemsOnly = false
            this.kubernetesAttentionPathIDs.clear()
            this.kubernetesProblemsExpandedSnapshot?.forEach((expanded, id) => {
                const node = this.nodes.get(id)
                if (node) node.state.expanded = expanded
            })
            this.groupStates.forEach((state, id) => {
                const snapshot = this.kubernetesProblemsGroupSnapshot?.get(id)
                if (snapshot) Object.assign(state, snapshot)
                else {
                    state.expanded = false
                    state.groupFullSize = false
                    state.groupOffset = 0
                }
            })
            this.kubernetesProblemsExpandedSnapshot = null
            this.kubernetesProblemsGroupSnapshot = null
        }

        this.invalidated = true
        this.resetCacheAndRenderTree()
    }

    private refreshKubernetesAttentionPaths() {
        this.kubernetesAttentionPathIDs = this.kubernetesProblemsOnly
            ? kubernetesTopologyAttentionPathIDs(
                this.root.children,
                node => !this.props.nodeVisible || this.props.nodeVisible(node))
            : new Set<string>()
    }

    activeNodeTag(tag: string) {
        if (this.relationshipExplorer && tag !== this.nodeTagActive) this.closeRelationshipExplorer()
        for (const [key, state] of this.nodeTagStates.entries()) {
            this.nodeTagStates.set(key, false)
        }
        // Kubernetes is a permanent product layer, not a data-dependent tag.
        // Allow entering its empty state before any cluster/resource arrives.
        if (this.nodeTagStates.has(tag) || tag.toLowerCase() === 'kubernetes') {
            this.nodeTagStates.set(tag, true)
            this.nodeTagActive = tag
        } else {
            this.nodeTagStates.set(this.nodeTagActive, true)
        }
        this.invalidate()
    }

    refreshDisplayFilters() {
        this.invalidate()
    }

    activateNodeTagForNodes(nodeIDs: string[]): boolean {
        for (const id of nodeIDs) {
            const node = this.nodes.get(id)
            if (!node) {
                continue
            }
            const tag = node.tags.find((candidate) => this.nodeTagStates.has(candidate))
            if (!tag) {
                continue
            }
            if (this.nodeTagStates.get(tag)) {
                return false
            }
            this.activeNodeTag(tag)
            return true
        }
        return false
    }

    private resetCacheAndRenderTree() {
        // invalidate link cache
        this.visibleLinksCache = undefined

        this.renderTree()
    }

    private invalidate() {
        // invalidate the whole topology
        this.invalidated = true

        this.resetCacheAndRenderTree()
    }

    private updateWeighs(node: Node) {
        var weight = node.getWeight()
        if (!this.weights.includes(weight)) {
            this.weights.push(weight)
            this.weights = this.weights.sort((a, b) => a - b)
        }
    }

    addNode(id: string, tags: Array<string>, data: any, weight: number | ((node: Node) => number)): Node {
        const existing = this.nodes.get(id)
        if (existing) {
            // Replayed NodeAdded events must preserve the canonical object,
            // its ownership and links rather than leave an old copy in the tree.
            const previousTags = existing.tags
            previousTags.filter(tag => !tags.includes(tag)).forEach(tag => this.removeNodeTag(tag))
            tags.filter(tag => !previousTags.includes(tag)).forEach(tag => {
                if (!this.nodeTagActive) this.nodeTagActive = tag
                this.nodeTagCount.set(tag, (this.nodeTagCount.get(tag) || 0) + 1)
                if (!this.nodeTagStates.has(tag)) this.nodeTagStates.set(tag, this.nodeTagActive === tag)
            })
            existing.tags = tags
            existing.weight = weight
            this.updateNode(id, data)
            this.updateWeighs(existing)
            this.invalidated = true
            return existing
        }
        var node = new Node(id, tags, data, Topology.defaultState(), weight)
        this.nodes.set(id, node)

        tags.forEach(tag => {
            if (!this.nodeTagActive) {
                this.nodeTagActive = tag
            }

            var count = this.nodeTagCount.get(tag) || 0
            this.nodeTagCount.set(tag, count + 1)

            if (!this.nodeTagStates.has(tag)) {
                this.nodeTagStates.set(tag, this.nodeTagActive == tag)
            }
        })

        this.updateWeighs(node)

        this.invalidated = true

        return node
    }

    updateNode(id: string, data: any): Node | null {
        this.relationGraphCache = undefined
        var node = this.nodes.get(id)
        if (!node) {
            return null
        }
        var prevWeight = node.getWeight()
        node.data = data

        // check whether the new data have change the weight
        // in order to trigger a recalculation
        if (prevWeight !== node.getWeight()) {
            this.updateWeighs(node)

            this.invalidated = true
        }

        // keep it internal for now, don't use real revision number
        node.revision++

        return node
    }

    private removeNodeTag(tag: string) {
        const count = this.nodeTagCount.get(tag) || 0
        if (count > 1) {
            this.nodeTagCount.set(tag, count - 1)
            return
        }
        this.nodeTagCount.delete(tag)
        this.nodeTagStates.delete(tag)
        if (this.nodeTagActive === tag) {
            this.nodeTagActive = this.nodeTagStates.keys().next().value || ''
            if (this.nodeTagActive) this.nodeTagStates.set(this.nodeTagActive, true)
        }
    }

    delNode(id: string) {
        var node = this.nodes.get(id)
        if (!node) {
            return
        }

        this.collectedRelations?.forEach(edge => { if (edge.source.id === id || edge.target.id === id) this.forgetConnectionRelation(edge.id) })
        if (node.parent) {
            node.parent.children = node.parent.children.filter(c => node && c.id !== node.id)
        }
        // Children may outlive their parent in the live event stream. Detach
        // them immediately so they cannot retain deleted ancestors/siblings.
        node.parent = null
        node.children.slice().forEach(child => this.setParent(child, this.root))
        node.children = []

        for (const [id, link] of this.links.entries()) {
            if (link.source === node || link.target === node) {
                this.delLink(id)
            }
        }

        // remove tags if needed
        node.tags.forEach(tag => this.removeNodeTag(tag))

        this.nodes.delete(node.id)
        this.selectedGroupListNodeIDs.delete(id)
        this.expandedContainerMiniNodeIDs.delete(id)
        this.kubernetesProblemsExpandedSnapshot?.delete(id)
        if (this.pinnedContainerMiniNodeID === id) this.pinnedContainerMiniNodeID = ''
        this.visibleLinksCache = undefined
        this.pruneGroupState()

        this.invalidated = true
    }

    setParent(child: Node, parent: Node) {
        if (child.parent === parent) return
        // A reversed/replayed ownership edge must not make recursive layout
        // and weight calculations loop forever.
        const visited = new Set<Node>()
        for (let ancestor: Node | null = parent; ancestor; ancestor = ancestor.parent) {
            if (ancestor === child || visited.has(ancestor)) return
            visited.add(ancestor)
        }
        // remove from previous parent if needed
        if (child.parent) {
            child.parent.children = child.parent.children.filter(c => c.id !== child.id)
        }

        parent.children.push(child)
        child.parent = parent

        this.invalidated = true
    }

    addLink(id: string, node1: Node, node2: Node, tags: Array<string>, data: any) {
        this.recordConnectionRelation?.(id, node1, node2, data)
        const existing = this.links.get(id)
        if (existing) existing.tags.filter(tag => !tags.includes(tag)).forEach(tag => this.removeLinkTag(tag))

        tags.forEach(tag => {
            if (!existing || !existing.tags.includes(tag)) {
                var count = this.linkTagCount.get(tag) || 0
                this.linkTagCount.set(tag, count + 1)
            }

            if (!this.linkTagStates.has(tag)) {
                let mode = this.props.defaultLinkTagMode ? this.props.defaultLinkTagMode(tag) : LinkTagState.EventBased
                this.linkTagStates.set(tag, mode)
            }
        })
        if (existing) {
            existing.source = node1
            existing.target = node2
            existing.tags = tags
            existing.data = data
            existing.revision++
        } else {
            this.links.set(id, new Link(id, tags, node1, node2, data, { selected: false }))
        }

        // invalidate link cache
        this.visibleLinksCache = undefined
    }

    updateLink(id: string, data: any): boolean {
        var link = this.links.get(id)
        if (link) {
            link.data = link.data?.KubernetesPlacementLink
                ? { ...data, KubernetesPlacementLink: true }
                : data

            // just increase for now, do not use real revision number
            link.revision++

            // invalidate link cache
            this.visibleLinksCache = undefined

            return true
        }
        return false
    }

    private removeLinkTag(tag: string) {
        const count = this.linkTagCount.get(tag) || 0
        if (count <= 1) {
            this.linkTagCount.delete(tag)
            this.linkTagStates.delete(tag)
        } else {
            this.linkTagCount.set(tag, count - 1)
        }
    }

    delLink(id: string) {
        this.forgetConnectionRelation?.(id)
        var link = this.links.get(id)
        if (link) {
            this.links.delete(id)

            // remove tags if needed
            link.tags.forEach(tag => this.removeLinkTag(tag))
            this.visibleLinksCache = undefined
        }
    }

    // group nodes
    private groupify(node: NodeWrapper): Map<string, NodeWrapper> {
        var groups = new Map<string, NodeWrapper>()

        const primitiveScopeValue = (value: any): string => typeof value === "string" ? value.trim() : ""
        const kubernetesGroupScope = (child: Node, groupParent?: Node): { label: string, clusterName: string, namespaceName: string, workloadName: string } => {
            const collectedClusterName = primitiveScopeValue(child.data?.ClusterName || child.data?.clusterName || child.data?.K8s?.ClusterName || child.data?.Cluster)
            const collectedNamespaceName = primitiveScopeValue(child.data?.Namespace || child.data?.K8s?.Namespace || child.data?.K8s?.Extra?.ObjectMeta?.Namespace)
            let clusterName = ""
            let namespaceName = ""
            let workloadName = ""
            // A topology group is created under `groupParent`. Prefer that
            // rendered hierarchy over the source node's parent, which can point
            // to an intermediate or stale object after the tree is cloned.
            let parent: Node | null | undefined = groupParent || child.parent
            while (parent) {
                const parentType = String(parent.data?.Type || "").toLowerCase()
                const parentName = primitiveScopeValue(parent.data?.Name)
                if (!clusterName && parentType === "cluster") clusterName = parentName
                if (!namespaceName && parentType === "namespace") namespaceName = parentName
                if (!workloadName && ["deployment", "statefulset", "daemonset", "job", "cronjob"].indexOf(parentType) >= 0) {
                    workloadName = parentName
                }
                parent = parent.parent
            }

            clusterName = clusterName || collectedClusterName
            namespaceName = namespaceName || collectedNamespaceName

            const childType = String(child.data?.Type || "").toLowerCase()
            let label = ""
            if (childType === "cluster") {
                label = ""
            } else if (childType === "node" || childType === "namespace") {
                label = clusterName
            } else if (childType === "pod") {
                label = workloadName || namespaceName || clusterName
            } else {
                label = namespaceName || clusterName
            }
            return { label, clusterName, namespaceName, workloadName }
        }
        var nodeTypeGID = (node: Node, child: Node): [string, string] | undefined => {
            var nodeType = this.props.groupType ? this.props.groupType(child) : child.data.Type
            if (!nodeType) {
                return
            }
            var gid = node.id + "_" + nodeType + "_" + child.getWeight()

            return [nodeType, gid]
        }
        const canonicalGroupMembers = (parent: Node, sample: Node, nodeType: string): Node[] =>
            (parent.children || []).filter(candidate => {
                const candidateType = this.props.groupType ? this.props.groupType(candidate) : candidate.data.Type
                const canonicalVisible = !this.props.nodeVisible || this.props.nodeVisible(candidate)
                const activeLayer = candidate.tags.some(tag => this.nodeTagStates.get(tag))
                return canonicalVisible
                    && activeLayer
                    && String(candidateType) === String(nodeType)
                    && candidate.getWeight() === sample.getWeight()
            })
        const bypassTopologyGroup = (child: Node): boolean =>
            String(child.data?.Manager || '').toLowerCase() === 'k8s'
            && String(child.data?.Type || '').toLowerCase() === 'pod'

        // dispatch node per groups
        node.children.forEach(child => {
            // Kubernetes Pods preserve the real
            // Namespace -> Workload Controller -> Pod hierarchy. They must
            // never be wrapped in an intermediate Pod Group, regardless of
            // current count or terminated history.
            if (bypassTopologyGroup(child.wrapped)) {
                return
            }
            var ntg = nodeTypeGID(node.wrapped, child.wrapped)
            if (!ntg) {
                return
            }
            var [nodeType, gid] = ntg

            var wrapper = groups.get(gid)
            if (!wrapper) {
                var state = this.groupStates.get(gid) || { expanded: false, selected: false, mouseover: false, groupOffset: 0, groupFullSize: false }
                this.groupStates.set(gid, state)
                this.groupStateOwners.set(gid, node.wrapped.id)

                var name = this.props.groupName ? this.props.groupName(child.wrapped) : nodeType + '(s)'

                const groupData: any = { Name: name, Type: nodeType, IsTopologyGroup: true }
                if (child.wrapped.data.Manager === "k8s") {
                    groupData.Manager = child.wrapped.data.Manager
                    groupData.Type = child.wrapped.data.Type || nodeType
                    groupData.GroupType = nodeType
                    const scope = kubernetesGroupScope(child.wrapped, node.wrapped)
                    groupData.GroupScopeLabel = scope.label
                    groupData.GroupClusterName = scope.clusterName
                    groupData.GroupNamespaceName = scope.namespaceName
                    groupData.GroupWorkloadName = scope.workloadName
                }

                var wrapped = new Node(gid, [], groupData, state, () => { return child.wrapped.getWeight() })
                wrapper = new NodeWrapper(gid, WrapperType.Group, wrapped, node)
                // Display-only filtering must not alter group identity, title
                // count, detail rows, or status Badge totals. Keep the full
                // canonical membership while wrapper.children contains only
                // cards that are currently rendered.
                wrapper.wrapped.children = canonicalGroupMembers(node.wrapped, child.wrapped, nodeType)
            }

            child.wrapped.tags.forEach(tag => {
                if (wrapper && !wrapper.wrapped.tags.includes(tag)) {
                    wrapper.wrapped.tags.push(tag)
                }
            })

            if (!wrapper.wrapped.children.some(member => member.id === child.wrapped.id)) {
                wrapper.wrapped.children.push(child.wrapped)
            }
            wrapper.children.push(child)

            groups.set(gid, wrapper)
        })

        groups.forEach(wrapper => {
            this.groupStateMembers.set(wrapper.id, new Set(wrapper.wrapped.children.map(child => child.id)))
            const firstChild = wrapper.wrapped.children[0]
            if (firstChild && this.props.groupName) {
                wrapper.wrapped.data.Name = this.props.groupName(firstChild, wrapper.wrapped.children.length)
            }
        })

        var pushed = new Set<string>()

        // iterate one mode time children in order to
        // if a group doesn't reach the groupSize, then remove the group
        // and let the node as it is. If the group reach the groupSize
        // set the children according to the offset and the groupSize or
        // the expand parameter.
        var children = new Array<NodeWrapper>()
        node.children.forEach(child => {
            if (bypassTopologyGroup(child.wrapped)) {
                children.push(child)
                return
            }
            var ntg = nodeTypeGID(node.wrapped, child.wrapped)
            if (!ntg) {
                return
            }
            var [_, gid] = ntg

            if (pushed.has(gid)) {
                return
            }

            var wrapper = groups.get(gid)
            const configuredGroupSize = this.props.groupThreshold === undefined ? this.props.groupSize : this.props.groupThreshold
            var groupSize = typeof configuredGroupSize === 'function' ? configuredGroupSize(child.wrapped) : configuredGroupSize || defaultGroupSize
            const hasTerminatedPodHistory = !!wrapper && wrapper.wrapped.children.some(groupChild =>
                isKubernetesPod(groupChild) && !isCurrentKubernetesPod(groupChild))
            if (wrapper && (wrapper.wrapped.children.length > groupSize || hasTerminatedPodHistory)) {
                children.push(wrapper)
                if (wrapper.wrapped.state.expanded) {
                    const currentChildren = wrapper.children.filter(groupChild =>
                        !isKubernetesPod(groupChild.wrapped) || isCurrentKubernetesPod(groupChild.wrapped))
                    const visibleChildren = wrapper.wrapped.state.groupFullSize
                        ? currentChildren
                        : wrapper.children.filter(child => this.selectedGroupListNodeIDs.has(child.wrapped.id))
                    children = children.concat(visibleChildren)
                    wrapper.wrapped.state.groupOffset = 0
                }
                wrapper.size = [nodeWidth, nodeHeight]
                wrapper.wrapped.children.forEach(child => {
                    if (wrapper) {
                        this.nodeGroup.set(child.id, wrapper)
                    }
                })

                wrapper.children = []

                pushed.add(gid)
            } else {
                groups.delete(gid)
                children.push(child)
            }
        })
        node.children = children

        return groups
    }

    // clone using wrapped node
    private cloneTree(node: Node, parent: NodeWrapper | null): [NodeWrapper | null, Array<NodeWrapper> | null] {
        var cloned = new NodeWrapper(node.id, WrapperType.Normal, node, parent)

        var matchTags = node.tags.some(tag => this.nodeTagStates.get(tag))
        const canonicalNodeVisible = node.id === "root" || !this.props.nodeVisible || this.props.nodeVisible(node)
        const displayNodeVisible = node.id === "root" || !this.props.displayNodeVisible || this.props.displayNodeVisible(node)
        const baseNodeVisible = canonicalNodeVisible && displayNodeVisible
        const attentionPathVisible = !this.kubernetesProblemsOnly
            || node.id === "root"
            || !isKubernetesTopologyData(node.data, node.tags)
            || this.kubernetesAttentionPathIDs.has(node.id)
        const nodeIsVisible = baseNodeVisible && attentionPathVisible
        // A filtered node must not bypass `nodeVisible` merely because it is
        // collapsed. This is especially important for ownerless/terminated
        // Kubernetes Pods kept under the internal root for detail lookup.
        if (nodeIsVisible && matchTags && !node.state.expanded) {
            return [cloned, null]
        }

        const filteredDisplayBranch = node.id !== "root" && !displayNodeVisible
        if (filteredDisplayBranch) {
            // Display options prune the complete branch. Promoting children of
            // a hidden intermediate node would leave orphan resources behind.
            return [null, []]
        }
        const filteredKubernetesNode = node.id !== "root"
            && isKubernetesTopologyData(node.data, node.tags)
            && !nodeIsVisible
        // Relationship-only Kubernetes resources must not promote their
        // descendants into an execution layer when the resource itself is
        // filtered out.
        if (filteredKubernetesNode) {
            return [null, []]
        }
        if (nodeIsVisible
            && isKubernetesTopologyData(node.data, node.tags)
            && String(node.data?.Type || '').toLowerCase() === 'pod') {
            return [cloned, null]
        }
        node.children.forEach(child => {
            let [subCloned, subChildren] = this.cloneTree(child, cloned)
            if (subCloned) {
                cloned.children.push(subCloned)
            } else if (subChildren) {
                subChildren.forEach(subChild => {
                    subChild.parent = cloned
                    cloned.children.push(subChild)
                })
            }
        })
        if (this.props.sortNodesFnc) {
            cloned.children.sort((a, b) => this.props.sortNodesFnc(a.wrapped, b.wrapped))
        }

        if (!nodeIsVisible) {
            return [null, cloned.children]
        }

        if (node.id === "root" || matchTags) {
            for (const [gid, group] of this.groupify(cloned).entries()) {
                this.groups.set(gid, group)
            }

            return [cloned, null]
        }

        return [null, cloned.children]
    }

    private normalizeTree(node: Node): NodeWrapper | null {
        // return depth of the given layer
        let layerHeight = (node: NodeWrapper, weight: number, currDepth: number): number => {
            if (node.wrapped.getWeight() > weight) {
                return 0
            }

            var maxDepth = currDepth
            node.children.forEach(child => {
                let depth = layerHeight(child, weight, currDepth + 1)
                if (depth > maxDepth) {
                    maxDepth = depth
                }
            })

            return maxDepth
        }

        // re-order tree to add wrapper node in order to separate levels
        let normalizeTreeHeight = (root: NodeWrapper, node: NodeWrapper, weight: number, currDepth: number, cache: { chains: Map<string, { first: NodeWrapper, last: NodeWrapper }> }) => {
            var nodeWeight = node.wrapped.getWeight()
            if (nodeWeight > weight) {
                return
            }

            if (nodeWeight === weight && node.parent && node.parent.wrapped.getWeight() !== weight) {
                let parentDepth = layerHeight(root, node.wrapped.getWeight() - 1, 0)
                if (currDepth > parentDepth) {
                    return
                }
                let path = node.parent.wrapped.id + "/" + nodeWeight

                let first: NodeWrapper, last: NodeWrapper
                let chain = cache.chains.get(path)
                if (chain) {
                    first = chain.first

                    node.parent.children = node.parent.children.filter(d => d !== node)

                    last = chain.last
                } else {
                    first = new NodeWrapper(node.id + "_" + currDepth, WrapperType.Hidden, node.wrapped, node.parent)

                    let children = node.parent.children
                    let index = children.indexOf(node)
                    children[index] = first

                    last = first

                    while (currDepth++ < parentDepth) {
                        let next = new NodeWrapper(node.id + "_" + currDepth, WrapperType.Hidden, node.wrapped, node.parent)

                        last.children = [next]
                        last = next
                    }

                    cache.chains.set(path, { first: first, last: last })
                }
                last.children.push(node)

                return
            }

            node.children.forEach(child => {
                normalizeTreeHeight(root, child, weight, currDepth + 1, cache)
            })
        }

        this.groups.clear()
        this.nodeGroup.clear()

        // Status updates may change which branch needs attention. Refresh the
        // path set without forcing expanded state after initial activation.
        this.refreshKubernetesAttentionPaths()

        var tree = this.relationshipExplorer ? this.relationshipTree() : this.cloneTree(node, null)[0]
        if (!tree) {
            return null
        }

        for (let weight of this.weights) {
            let cache = { chains: new Map<string, { first: NodeWrapper, last: NodeWrapper }>() }
            normalizeTreeHeight(tree, tree, weight, 0, cache)
        }

        return tree
    }

    private collapse(node: Node) {
        if (node.state) {
            node.state.expanded = false
        }
        node.children.forEach((child: Node) => this.collapse(child))
    }

    private setFullGroupDisplay(groupNode: Node, visible: boolean) {
        groupNode.children.forEach(child => {
            if (visible && isKubernetesPod(child) && !isCurrentKubernetesPod(child)) {
                this.selectedGroupListNodeIDs.delete(child.id)
                return
            }
            if (visible) {
                this.selectedGroupListNodeIDs.add(child.id)
            } else {
                this.selectedGroupListNodeIDs.delete(child.id)
            }
        })
    }

    expand(node: Node) {
        if (this.relationshipExplorer) { this.openRelationshipExplorer(node.id); return }
        const isGroup = this.groupStates.has(node.id)
        // Every Infrastructure branch can move when sibling hosts are packed,
        // not just summary groups. Capture before changing the tree so the
        // final async layout keeps the clicked host/group and zoom in place.
        this.captureGroupViewport(node.id)
        // Kubernetes clusters retain their existing automatic Fit behavior.
        let anchor: TopologyZoomFitAnchor | undefined
        if (!isGroup && node.data?.Manager === 'k8s' && node.data?.Type === 'cluster') {
            const current = this.d3nodes.get(node.id)
            const transform = (this.svg.node() as any).__zoom || zoomIdentity
            if (current) anchor = { nodeID: node.id, x: transform.x + current.x * transform.k, y: transform.y + current.y * transform.k }
        }
        if (node.state.expanded && (!isGroup || node.state.groupFullSize)) {
            this.setFullGroupDisplay(node, false)
            this.collapse(node)
            node.state.groupFullSize = false
            node.state.groupOffset = 0
        } else {
            node.state.expanded = true
            if (isGroup) {
                node.state.groupFullSize = true
                node.state.groupOffset = 0
                this.setFullGroupDisplay(node, true)
            }
        }

        // invalidate the whole topology rendering
        this.invalidated = true

        this.resetCacheAndRenderTree()
        this.fitAfterBranchChange(anchor)
    }

    private hexagon(d: D3Node, size: number) {
        var s32 = (Math.sqrt(3) / 2)

        if (!size) {
            size = 20
        }

        return [
            { "x": size, "y": 0 },
            { "x": size / 2, "y": size * s32 },
            { "x": -size / 2, "y": size * s32 },
            { "x": -size, "y": 0 },
            { "x": -size / 2, "y": -size * s32 },
            { "x": size / 2, "y": -size * s32 }
        ]
    }

    private visibleLinks(): Array<Link> {
        if (this.relationshipExplorer && this.relationshipNeighborhood) {
            return Array.from(this.relationshipNeighborhood.linkIDs, id => {
                const edge = this.collectedRelations.get(id)!
                const original = this.links.get(id)
                return new Link(id, original?.tags || [], edge.source as Node, edge.target as Node,
                    edge.data, original?.state || { selected: this.relationshipExplorer?.relationID === id })
            })
        }
        if (this.visibleLinksCache) {
            return this.visibleLinksCache
        }

        var links = new Array<Link>()
        const storageBindings = this.nodeTagActive.toLowerCase() === 'kubernetes'
            ? kubernetesStorageBindings(Array.from(this.nodes.values())) : []
        const storagePairs = new Set(storageBindings.map(pair => kubernetesStorageBindingKey(pair.source, pair.target)))

        var findVisible = (node: Node | null) => {
            while (node) {
                if (this.d3nodes.get(node.id)) {
                    return node
                }

                // check within groups
                var group = this.nodeGroup.get(node.id)
                if (group) {
                    for (let child of group.wrapped.children) {
                        if (child.id === node.id && this.d3nodes.get(group.id)) {
                            return group.wrapped
                        }
                    }
                }

                node = node.parent
            }
        }

        // clear present tags map
        var tagPresent = new Map<string, boolean>()

        this.links.forEach((link: Link) => {
            if (isExpiredLLDPLink(link)) return
            // A stale collected storage edge cannot override the current API
            // binding, including Released references to deleted/recreated PVCs.
            if (this.nodeTagActive.toLowerCase() === 'kubernetes' && isKubernetesStorageBindingPair(link.source, link.target)
                && !storagePairs.has(kubernetesStorageBindingKey(link.source, link.target))) return
            if (link.data?.KubernetesPlacementLink) {
                // Node-Pod scheduling is a relationship shown in details, not a
                // topology edge in the OwnerReference execution hierarchy.
                return
            }
            const sourceKubernetesRelationship = String(link.source.data?.Manager || '').toLowerCase() === 'k8s'
                && this.props.nodeVisible
                && !this.props.nodeVisible(link.source)
            const targetKubernetesRelationship = String(link.target.data?.Manager || '').toLowerCase() === 'k8s'
                && this.props.nodeVisible
                && !this.props.nodeVisible(link.target)
            const sourceDisplayFiltered = !this.displayBranchVisible(link.source)
            const targetDisplayFiltered = !this.displayBranchVisible(link.target)
            if (sourceKubernetesRelationship || targetKubernetesRelationship || sourceDisplayFiltered || targetDisplayFiltered) {
                return
            }

            var source = findVisible(link.source)
            var target = findVisible(link.target)

            if (source && target && source.id !== "root" && target.id !== "root" && source !== target) {
                for (let tag of link.tags) {
                    tagPresent.set(tag, true)
                }

                // at least one tag is present
                if (link.tags.some(tag => this.linkTagStates.get(tag) !== LinkTagState.Hidden)) {
                    links.push(new Link(link.id, link.tags, source, target, {
                        ...link.data,
                        __sourceNodeID: link.source.id,
                        __targetNodeID: link.target.id
                    }, link.state))
                }
            }
        })

        // build link tag present on the current topology view
        var tags = new Map<string, LinkTagState>()
        this.linkTagStates.forEach((v, k) => {
            if (tagPresent.get(k)) {
                tags.set(k, v)
            }
        })

        this.props.onLinkTagChange(tags)

        if (this.nodeTagActive.toLowerCase() === 'kubernetes') {
            links = mergeKubernetesPodOwnershipLinks(this.renderedKubernetesPodOwnershipEdges(), links, {
                nodeID: node => node.data.wrapped.id, sourceID: link => link.source.id, targetID: link => link.target.id,
                reuse: link => new Link(link.id, link.tags, link.source, link.target,
                    { ...link.data, KubernetesPodOwnershipGuide: true }, link.state),
                create: edge => new Link(`kubernetes-pod-owner-${edge.source.data.id}-${edge.target.data.id}`, [],
                    edge.source.data.wrapped, edge.target.data.wrapped,
                    { RelationType: 'ownership', KubernetesPodOwnershipGuide: true }, { selected: false })
            })
            const visible = (node: Node) => {
                const rendered = this.d3nodes.get(node.id)
                return rendered?.data.type === WrapperType.Normal && this.displayBranchVisible(node)
                    && (!this.props.nodeVisible || this.props.nodeVisible(node))
            }
            // Storage binding is not Pod ownership. Reuse the same solid-link
            // renderer once, without enabling other Kubernetes hierarchy lines.
            links = mergeKubernetesRelationLinks(storageBindings.filter(pair => visible(pair.source) && visible(pair.target)), links, {
                nodeID: node => node.id, sourceID: link => link.source.id, targetID: link => link.target.id,
                reuse: link => new Link(link.id, link.tags, link.source, link.target,
                    { ...link.data, KubernetesStorageBindingLink: true }, link.state),
                create: pair => new Link(`kubernetes-storage-binding-${pair.source.id}-${pair.target.id}`, [], pair.source, pair.target,
                    { RelationType: 'persistentvolumeclaim', KubernetesStorageBindingLink: true }, { selected: false })
            })
        }

        // set the cache
        this.visibleLinksCache = links

        return links
    }

    private displayBranchVisible(node: Node): boolean {
        let current: Node | null = node
        while (current && current !== this.root) {
            if (this.props.displayNodeVisible && !this.props.displayNodeVisible(current)) return false
            current = current.parent
        }
        return true
    }

    private sceneSizeX() {
        var bb = Array<number>()
        var first = true

        Array.from(this.d3nodes.values()).forEach(node => {
            if (first == true || bb[0] > node.x) {
                bb[0] = node.x
            }
            if (first == true || bb[1] < node.x) {
                bb[1] = node.x
            }

            first = false
        })

        return bb
    }

    private nodesBB(d3nodes: Array<D3Node>): BoundingBox | null {
        if (d3nodes.length === 0) {
            return null
        }

        var node0 = d3nodes[0]
        const node0Width = node0.data.size ? node0.data.size[0] : nodeWidth
        const node0Height = node0.data.size ? node0.data.size[1] : nodeHeight
        var minX = node0.x - node0Width / 2
        var maxX = node0.x + node0Width / 2
        var minY = node0.y - node0Height / 2
        var maxY = node0.y + node0Height / 2

        for (let node of d3nodes) {
            const width = node.data.size ? node.data.size[0] : nodeWidth
            const height = node.data.size ? node.data.size[1] : nodeHeight
            const left = node.x - width / 2
            const right = node.x + width / 2
            const top = node.y - height / 2
            const bottom = node.y + height / 2

            if (minX > left) {
                minX = left
            }
            if (maxX < right) {
                maxX = right
            }
            if (minY > top) {
                minY = top
            }
            if (maxY < bottom) {
                maxY = bottom
            }
        }

        return {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY
        }
    }

    private levelRect(levelNodes: LevelNodes): LevelRect | null {
        if (!this.svgDiv) {
            return null
        }

        const bounds = topologyLaneBounds(levelNodes.nodes.map(node => this.topologyLaneItem(node)))

        var gBB = this.sceneSizeX()

        var width = this.svgDiv.clientWidth * 10

        return {
            weight: levelNodes.weight,
            bb: {
                x: gBB[0] - width,
                y: bounds.top,
                width: (gBB[1] - gBB[0]) + width * 2,
                height: bounds.bottom - bounds.top
            }
        }
    }

    private updateLevelRects(levels: Array<LevelNodes>) {
        this.levelRects = new Array<LevelRect>()

        var prevY = 0
        levels.reverse().forEach(levelNodes => {
            var rect = this.levelRect(levelNodes)
            if (rect) {
                // ensure there is no overlap between two zones
                if (prevY && rect.bb.y + rect.bb.height > prevY) {
                    rect.bb.height = prevY - rect.bb.y
                }
                this.levelRects.push(rect)

                prevY = rect.bb.y
            }
        })
    }

    private levelNodes(): Array<LevelNodes> {
        var levelNodes = new Map<number, LevelNodes>()
        Array.from(this.d3nodes.values()).forEach(node => {
            if (node.data.wrapped !== this.root && node.data.type !== WrapperType.Hidden) {
                var arr = levelNodes.get(node.data.wrapped.getWeight())
                if (!arr) {
                    arr = { weight: node.data.wrapped.getWeight(), nodes: [node] }
                    levelNodes.set(node.data.wrapped.getWeight(), arr)
                } else {
                    arr.nodes.push(node)
                }
            }
        })

        var levels = Array.from(levelNodes.values())
        levels.sort(function (a: LevelNodes, b: LevelNodes) {
            return a.weight - b.weight
        })

        return levels
    }

    private compactVmLayerKind(node: D3Node): 'system' | 'router' | 'user' | undefined {
        // A vNIC may inherit its VM's weight through getWeight(). That does
        // not make it a VM row: treating it as one repositions the owning VM.
        const data = node.data.wrapped.data || {}
        const type = node.data.type === WrapperType.Group ? data.GroupType || data.Type : data.Type
        if (String(type || '').toLowerCase() !== 'libvirt') return undefined
        const weight = node.data.wrapped.getWeight()
        if (weight === 7060) return 'system'
        if (weight === 7070) return 'router'
        if (weight === 7080) return 'user'
        const title = this.weightTitles.get(node.data.wrapped.getWeight()) || ''
        if (/system vm|시스템 가상머신/i.test(title)) return 'system'
        if (/virtual router|가상 라우터/i.test(title)) return 'router'
        if (/user vm|virtual machine|사용자 가상머신/i.test(title)) return 'user'
        return undefined
    }

    private topologyGroupCardScope(d: D3Node) {
        const data = d.data.wrapped.data || {}
        const storedScope = String(data.GroupScopeLabel || '').trim()
        if (storedScope) return storedScope
        if (String(data.Manager || '').toLowerCase() !== 'k8s') return ''

        const parentData = d.parent?.data?.wrapped?.data || {}
        const parentType = String(parentData.Type || '').toLowerCase()
        if (["cluster", "namespace", "deployment", "statefulset", "daemonset", "job", "cronjob", "storageclass", "persistentvolumeclaim"].indexOf(parentType) < 0) {
            return ''
        }
        return String(parentData.Name || '').trim()
    }

    private topologyKubernetesNamespace(nodeData: any) {
        return String(
            nodeData.Namespace
            || nodeData.namespace
            || nodeData.K8s?.Namespace
            || nodeData.K8s?.namespace
            || nodeData.K8s?.Extra?.ObjectMeta?.Namespace
            || nodeData.K8s?.Extra?.ObjectMeta?.namespace
            || nodeData.K8s?.Extra?.metadata?.namespace
            || ''
        ).trim()
    }

    private topologyNodeDisplayName(d: D3Node) {
        const attrsName = this.props.nodeAttrs(d.data.wrapped).name
        if (d.data.type === WrapperType.Group) {
            const scope = this.topologyGroupCardScope(d)
            if (scope) return `${attrsName}\n${scope}`
        }
        return this.topologyResourceDisplayName(d.data.wrapped)
    }

    private topologyResourceDisplayName(resource: Node) {
        const self = this
        const attrsName = self.props.nodeAttrs(resource).name
        const nodeData = resource.data || {}
        const vmNameMap = self.props.vmNameMap || {}
        if (!nodeData.IsTopologyGroup && String(nodeData.Manager || '').toLowerCase() === 'k8s') {
            const storageType = String(nodeData.Type || '').toLowerCase()
            if (isKubernetesStorageType(storageType)) {
                return kubernetesTopologyNodeText(attrsName, storageType, self.topologyKubernetesNamespace(nodeData)).accessibleName
            }
        }

        // For VM child NIC nodes, prefer operator-facing label:
        // IP > Mold network name > existing interface name.
        const nodeType = typeof nodeData.Type === "string" ? nodeData.Type.toLowerCase() : ""
        const nodeDriver = typeof nodeData.Driver === "string" ? nodeData.Driver.toLowerCase() : ""
        if (nodeType === 'tuntap' || nodeType === 'tun' || nodeDriver === 'tun' || nodeDriver === 'tuntap') {
            const network = matchMoldNIC(resource, getMoldNetworkIndex(this.props.vmNetworkMap, this.props.vmDetailMap))
            if (network) return network.ipAddress ? network.ipAddress + '\n' + (network.networkName || nodeData.Name || '') : network.networkName || attrsName
            return attrsName
        }

        return vmNameMap[attrsName] || attrsName
    }

    private usesInfrastructureObjectNode(node: D3Node): boolean {
        return node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root
            && this.nodeTagActive.toLowerCase() !== 'kubernetes'
            && infrastructureObjectNodeEnabled(node.data.wrapped, node.data.type === WrapperType.Group, this.relationshipExplorer ? 'objects' : this.props.infrastructureNodeView)
    }

    private usesCompactObjectNode(node: D3Node): boolean {
        if (this.usesInfrastructureObjectNode(node)) return true
        return this.nodeTagActive.toLowerCase() === 'kubernetes'
            && !!(this.relationshipExplorer || this.props?.kubernetesNodeView === 'objects')
            && node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root
            && isKubernetesTopologyData(node.data.wrapped.data)
    }

    private topologyLayoutCardWidth(node: D3Node): number {
        if ((this.relationshipExplorer || this.props?.infrastructureNodeView && this.props.infrastructureNodeView !== 'cards' || this.props?.kubernetesNodeView === 'objects') && this.usesCompactObjectNode(node)) return INFRASTRUCTURE_OBJECT_SIZE.width
        const cached = this.cardWidthCache?.get(node)
        if (cached !== undefined) return cached
        const width = topologyCardDimensions(node.data.wrapped, node.data.type === WrapperType.Group).width
        this.cardWidthCache?.set(node, width)
        return width
    }

    private topologyLayoutCardHeight(node: D3Node): number {
        if ((this.relationshipExplorer || this.props?.infrastructureNodeView && this.props.infrastructureNodeView !== 'cards' || this.props?.kubernetesNodeView === 'objects') && this.usesCompactObjectNode(node)) return infrastructureObjectLayoutSize(node.data.type === WrapperType.Group).height
        const cached = this.cardHeightCache?.get(node)
        if (cached !== undefined) return cached
        const height = topologyCardDimensions(node.data.wrapped, node.data.type === WrapperType.Group,
            { name: node.data.type === WrapperType.Group ? undefined : this.topologyNodeDisplayName(node),
                cardLayout: this.layerCardLayouts.get(node.data.id), memberCardLayout: member => this.layerCardLayouts.get(member.id),
                networkSummary: this.topologyCardNetworkSummary(node.data.wrapped),
                memberNetworkSummary: member => this.topologyCardNetworkSummary(member) }).height
        this.cardHeightCache?.set(node, height)
        return height
    }

    /** Painted group height is smaller than its stable lane reservation. */
    private topologyRenderedCardHeight(node: D3Node): number {
        return this.usesCompactObjectNode(node) ? infrastructureObjectNodeSize(node.data.type === WrapperType.Group).height
            : this.topologyLayoutCardHeight(node)
    }

    private topologyRouteFitsRenderedCards(sourceID: string, targetID: string): boolean {
        return [sourceID, targetID].every(id => {
            const node = this.d3nodes.get(id)
            return !node || this.topologyRenderedCardHeight(node) === this.topologyLayoutCardHeight(node)
        })
    }

    private topologyCardNetworkSummary(node: Node): string | undefined {
        const index = getMoldNetworkIndex(this.props.vmNetworkMap, this.props.vmDetailMap)
        return String(node.data?.Type || '').toLowerCase() === 'libvirt'
            ? moldVMNetworkSummary(node, index) : matchMoldNIC(node, index)?.networkName
    }

    private topologyLaneItem(node: D3Node) {
        const group = node.data.type === WrapperType.Group
        return { weight: node.data.wrapped.getWeight(), y: node.y,
            height: this.topologyLayoutCardHeight(node),
            above: group ? 0 : TOPOLOGY_STATUS_BADGE_RADIUS * 1.5,
            below: 0 }
    }

    private separateTopologyLanes(root: any) {
        const nodes = root.descendants() as D3Node[]
        const offsets = topologyLaneOffsets(nodes.filter(node =>
            node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root)
            .map(node => this.topologyLaneItem(node)),
            this.nodeTagActive.toLowerCase() === 'kubernetes' ? undefined : INFRASTRUCTURE_TRAFFIC_LANE_GAP,
            this.nodeTagActive.toLowerCase() === 'kubernetes' ? undefined : { 5020: INFRASTRUCTURE_HOST_CAPTION_GAP })
        nodes.forEach(node => {
            if (node.data.wrapped !== this.root) node.y += offsets.get(node.data.wrapped.getWeight()) || 0
        })
    }

    private topologyEdgeBounds(node: D3Node) {
        const visible = node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root
        return { x: node.x, y: node.y, width: visible ? this.topologyLayoutCardWidth(node) : 0,
            height: visible ? this.topologyRenderedCardHeight(node) : 0 }
    }

    private shiftHierarchySubtreeX(node: D3Node, delta: number) {
        if (!delta) return
        node.x += delta
        ;(node.children || []).forEach(child => this.shiftHierarchySubtreeX(child, delta))
    }

    /**
     * All VM layers share their nearest visible parent's center. The widest
     * row determines its slot, including expanded user VMs: leaving that row
     * in flextree's original slot pushed the sparse system/router rows aside.
     */
    private compactVmLayerLayout(root: any) {
        type LayerKind = 'system' | 'router' | 'user'
        interface Bundle {
            kind: LayerKind
            parent?: D3Node
            items: D3Node[]
            width: number
        }
        interface Slot {
            parent?: D3Node
            bundles: Map<LayerKind, Bundle>
            width: number
            desiredCenter: number
            center: number
        }

        const descendants = root.descendants() as D3Node[]
        const bundles = new Map<string, Map<LayerKind, Bundle>>()
        const nearestVisibleParent = (node: D3Node): D3Node | undefined => {
            let parent = node.parent
            while (parent && (parent.data.type === WrapperType.Hidden || parent.data.wrapped === this.root)) {
                if (parent.data.wrapped === this.root) return undefined
                parent = parent.parent
            }
            return parent
        }

        descendants.forEach(node => {
            if (node.data.type === WrapperType.Hidden || node.data.wrapped === this.root) return
            const kind = this.compactVmLayerKind(node)
            if (!kind) return
            const parent = nearestVisibleParent(node)
            const parentKey = parent?.data.id || '__root__'
            let parentBundles = bundles.get(parentKey)
            if (!parentBundles) {
                parentBundles = new Map<LayerKind, Bundle>()
                bundles.set(parentKey, parentBundles)
            }
            let bundle = parentBundles.get(kind)
            if (!bundle) {
                bundle = { kind, parent, items: [], width: 0 }
                parentBundles.set(kind, bundle)
            }
            bundle.items.push(node)
        })

        // Reserve each VM's complete visible drilldown, rather than allowing
        // several NICs to grow into the neighboring VM's slot.
        const footprints = new Map<string, { left: number; right: number }>()
        const footprint = (node: D3Node) => {
            let left = Infinity, right = -Infinity
            const visit = (child: D3Node) => {
                if (child.data.type !== WrapperType.Hidden) {
                    const half = this.topologyLayoutCardWidth(child) / 2
                    const backplate = child.data.type === WrapperType.Group && !topologyGroupFullyExpanded(child.data.wrapped) ? topologyGroupStackOffset : 0
                    left = Math.min(left, child.x - half - node.x)
                    right = Math.max(right, child.x + half + backplate - node.x)
                }
                ;(child.children || []).forEach(visit)
            }
            visit(node)
            return { left, right }
        }
        const slots = new Array<Slot>()
        bundles.forEach(parentBundles => {
            let parent: D3Node | undefined
            let width = 0
            let itemCenterTotal = 0
            let itemCount = 0
            parentBundles.forEach(bundle => {
                bundle.items.sort((a, b) => a.x - b.x)
                bundle.items.forEach(item => footprints.set(item.data.id, footprint(item)))
                bundle.width = bundle.items.reduce((total, item, index) => {
                    const bounds = footprints.get(item.data.id)!
                    return total + bounds.right - bounds.left + (index > 0 ? compactVmNodeGap : 0)
                }, 0)
                parent = parent || bundle.parent
                width = Math.max(width, bundle.width)
                bundle.items.forEach(item => {
                    itemCenterTotal += item.x
                    itemCount += 1
                })
            })
            if (parent) width = Math.max(width, this.topologyLayoutCardWidth(parent))
            const desiredCenter = parent?.x ?? (itemCount ? itemCenterTotal / itemCount : 0)
            slots.push({ parent, bundles: parentBundles, width, desiredCenter, center: desiredCenter })
        })

        if (!slots.length) return
        slots.sort((a, b) => a.desiredCenter - b.desiredCenter)
        const totalWidth = slots.reduce((total, slot, index) => (
            total + slot.width + (index > 0 ? compactVmGroupGap : 0)
        ), 0)
        const layoutLeft = Math.min(...slots.map(slot => slot.desiredCenter - slot.width / 2))
        const layoutRight = Math.max(...slots.map(slot => slot.desiredCenter + slot.width / 2))
        const layoutCenter = (layoutLeft + layoutRight) / 2
        let slotCursor = layoutCenter - totalWidth / 2

        slots.forEach(slot => {
            slot.center = slotCursor + slot.width / 2
            slotCursor += slot.width + compactVmGroupGap

            slot.bundles.forEach(bundle => {
                let itemCursor = slot.center - bundle.width / 2
                bundle.items.forEach(item => {
                    const bounds = footprints.get(item.data.id)!
                    const nextX = itemCursor - bounds.left
                    this.shiftHierarchySubtreeX(item, nextX - item.x)
                    itemCursor += bounds.right - bounds.left + compactVmNodeGap

                    let ancestor = item.parent
                    while (ancestor && ancestor !== slot.parent) {
                        if (ancestor.data.type === WrapperType.Hidden) ancestor.x = slot.center
                        ancestor = ancestor.parent
                    }
                })
            })

            if (slot.parent) slot.parent.x = slot.center
        })
    }

    private isHostSubtreeRoot(node: D3Node): boolean {
        const data = node.data.wrapped.data || {}
        return node.data.type !== WrapperType.Hidden
            && !data.IsTopologyGroup
            && String(data.Type || '').toLowerCase() === 'host'
    }

    private visibleHostSubtreeNodes(host: D3Node): D3Node[] {
        const nodes = new Array<D3Node>()
        const visit = (node: D3Node) => {
            if (node !== host && this.isHostSubtreeRoot(node)) return
            if (node.data.type !== WrapperType.Hidden) nodes.push(node)
            ;(node.children || []).forEach(visit)
        }
        visit(host)
        return nodes
    }

    private horizontalNodeBounds(nodes: D3Node[]): { left: number, right: number } | undefined {
        if (!nodes.length) return undefined
        let left = Number.POSITIVE_INFINITY
        let right = Number.NEGATIVE_INFINITY
        nodes.forEach(node => {
            const halfWidth = this.topologyLayoutCardWidth(node) / 2
            left = Math.min(left, node.x - halfWidth)
            right = Math.max(right, node.x + halfWidth)
        })
        return Number.isFinite(left) && Number.isFinite(right) ? { left, right } : undefined
    }

    /**
     * Treat every visible physical host as an independent subtree root. Host
     * bounds are packed using their real card extents, never a screen-wide or
     * equal-width slot, and the host card remains centered above its children.
     */
    private compactHostSubtreeLayout(root: any) {
        interface HostSubtree {
            host: D3Node
            left: number
            width: number
            center: number
        }

        // Keep the hierarchy traversal order produced by sortNodesFnc. Sorting
        // again by the post-layout x coordinate makes a render capable of
        // swapping host slots, even when the render was triggered by selection.
        const hostSubtrees = (root.descendants() as D3Node[])
            .filter(node => this.isHostSubtreeRoot(node))
            .map(host => {
                const nodes = this.visibleHostSubtreeNodes(host)
                const childBounds = this.horizontalNodeBounds(nodes.filter(node => node !== host))
                if (childBounds) host.x = (childBounds.left + childBounds.right) / 2
                const bounds = this.horizontalNodeBounds(nodes)
                if (!bounds) return undefined
                return {
                    host,
                    left: bounds.left,
                    width: bounds.right - bounds.left,
                    center: (bounds.left + bounds.right) / 2
                }
            })
            .filter((subtree): subtree is HostSubtree => !!subtree)

        if (!hostSubtrees.length) return
        const totalWidth = hostSubtrees.reduce((total, subtree, index) => (
            total + subtree.width + (index > 0 ? compactHostSubtreeGap : 0)
        ), 0)
        const currentLeft = Math.min(...hostSubtrees.map(subtree => subtree.left))
        const currentRight = Math.max(...hostSubtrees.map(subtree => subtree.left + subtree.width))
        const layoutCenter = (currentLeft + currentRight) / 2
        let cursor = layoutCenter - totalWidth / 2

        hostSubtrees.forEach(subtree => {
            const targetLeft = cursor
            this.shiftHierarchySubtreeX(subtree.host, targetLeft - subtree.left)
            cursor += subtree.width + compactHostSubtreeGap
        })
    }

    private separateTopologyBranches(root: any) {
        const descendants = root.descendants() as D3Node[]
        const byID = new Map(descendants.map(node => [node.data.id, node]))
        // Reserve each outer frame; keep internal card positions intact.
        const offsets = topologyBranchOffsets(descendants.map(node => {
            const backplate = node.data.type === WrapperType.Group && !topologyGroupFullyExpanded(node.data.wrapped) ? topologyGroupStackOffset : 0
            return {
                id: node.data.id, parentID: node.parent?.data.id,
                visible: node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root,
                expanded: !!node.data.wrapped.state.expanded,
                x: node.x + backplate / 2, y: node.y,
                width: this.topologyLayoutCardWidth(node) + backplate,
                height: this.topologyLayoutCardHeight(node)
            }
        }), this.nodeTagActive.toLowerCase() === 'kubernetes' ? 80 : 112, false, true)
        offsets.forEach((offset, id) => this.shiftHierarchySubtreeX(byID.get(id)!, offset))
    }

    private namespaceRegionNodes(nodes: D3Node[]): KubernetesNamespaceRegionNode[] {
        return nodes.map(node => {
            const data = node.data.wrapped.data || {}, painted = this.topologyLaneItem(node)
            const backplate = node.data.type === WrapperType.Group && !topologyGroupFullyExpanded(node.data.wrapped) ? topologyGroupStackOffset : 0
            return { id: node.data.id, resourceID: node.data.wrapped.id, parentID: node.parent?.data.id,
                type: String(data.Type || '').toLowerCase(), manager: String(data.Manager || '').toLowerCase(),
                name: String(data.Name || ''), namespace: data.GroupNamespaceName || this.topologyKubernetesNamespace(data),
                clusterName: data.GroupClusterName || String(data.ClusterName || data.K8s?.ClusterName || ''),
                group: node.data.type === WrapperType.Group || !!data.IsTopologyGroup,
                visible: node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root,
                expanded: !!node.data.wrapped.state.expanded, x: node.x + backplate / 2, y: node.y,
                width: this.topologyLayoutCardWidth(node) + backplate, height: this.topologyLayoutCardHeight(node),
                above: painted.above, below: painted.below }
        })
    }

    private layoutKubernetesNamespaces(root: any) {
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes' || this.relationshipExplorer) return
        const nodes = root.descendants() as D3Node[]
        const offsets = kubernetesNamespaceOffsets(this.namespaceRegionNodes(nodes))
        nodes.forEach(node => { node.x += offsets.get(node.data.id) || 0 })
    }

    private applyInfrastructureCompactLayout(root: any) {
        if (this.props.infrastructureVMLayout !== 'compact' || this.nodeTagActive.toLowerCase() === 'kubernetes') {
            this.infrastructureCompactPlan = undefined
            this.infrastructureCompactKey = ''
            this.infrastructureCompactVMKey = ''
            return
        }
        const descendants = root.descendants() as D3Node[]
        const nicOwners = infrastructureVirtualNICOwners(Array.from(this.nodes.values()).map(node => ({
            id: node.id, parentID: node.parent?.id, type: String(node.data?.Type || '').toLowerCase(),
            driver: String(node.data?.Driver || '').toLowerCase(), manager: String(node.data?.Manager || '').toLowerCase()
        })))
        const cards: CompactLayoutNode[] = descendants.filter(node => node.data.wrapped !== this.root).map(node => {
            let parent = node.parent, hostID: string | undefined
            while (parent) {
                if (this.isHostSubtreeRoot(parent)) { hostID = parent.data.id; break }
                parent = parent.parent
            }
            const painted = this.topologyLaneItem(node)
            return { id: node.data.id, parentID: node.parent?.data.id, hostID, ...this.topologyEdgeBounds(node),
                height: node.data.type === WrapperType.Hidden ? 0 : this.topologyLayoutCardHeight(node),
                above: node.data.type === WrapperType.Hidden ? 0 : painted.above,
                below: node.data.type === WrapperType.Hidden ? 0 : painted.below,
                type: String(node.data.wrapped.data?.Type || '').toLowerCase(), weight: node.data.wrapped.getWeight(),
                manager: String(node.data.wrapped.data?.Manager || '').toLowerCase(), group: node.data.type === WrapperType.Group,
                vmOwnerID: node.data.type === WrapperType.Group
                    ? infrastructureNICGroupOwner(node.data.wrapped.children.map(child => child.id), nicOwners)
                    : nicOwners.get(node.data.wrapped.id) }
        })
        const ids = new Set(cards.map(card => card.id))
        const edges: RoutingEdge[] = this.visibleLinks().filter(link => ids.has(link.source.id) && ids.has(link.target.id))
            .map(link => ({ id: `relation:${link.id}`, sourceID: link.source.id, targetID: link.target.id }))
        root.links().forEach(edge => {
            if (ids.has(edge.source.data.id) && ids.has(edge.target.data.id)) edges.push({
                id: `hierarchy:${edge.source.data.id}->${edge.target.data.id}`, sourceID: edge.source.data.id,
                targetID: edge.target.data.id, hierarchy: true })
        })
        const bridges = infrastructureVMBridgeIDs(Array.from(this.nodes.values()).map(node => ({ id: node.id,
            parentID: node.parent?.id, type: String(node.data?.Type || '').toLowerCase(), manager: String(node.data?.Manager || '').toLowerCase() })),
            Array.from(this.links.values()).filter(link => ['layer2', 'vlayer2'].includes(link.data?.RelationType) && !link.data?.ManualPortMapping)
                .map(link => ({ id: link.id, sourceID: link.source.id, targetID: link.target.id })))
        cards.forEach(card => { card.bridgeIDs = bridges.get(card.id) })
        const view = this.viewSize(), viewport = { width: Math.max(320, view.width - topologyLevelLabelSafeInset), height: Math.max(240, view.height) }
        // Geometry/topology only: counters, labels, hover, selection and zoom
        // never change the partition or force the router to run again.
        const key = JSON.stringify([Math.round(viewport.width / 80), Math.round(viewport.height / 80), cards, edges])
        const vmKey = JSON.stringify(cards.filter(card => card.width > 0 && !card.group && card.type === 'libvirt' && card.weight === 7080)
            .map(card => [card.id, card.hostID, card.bridgeIDs]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))))
        if (key !== this.infrastructureCompactKey || !this.infrastructureCompactPlan) {
            const oldVMs: any[][] = JSON.parse(this.infrastructureCompactVMKey || '[]')
            const currentVMs = new Map((JSON.parse(vmKey) as any[][]).map(vm => [vm[0], JSON.stringify(vm)]))
            const retainsExistingVMs = oldVMs.length > 0 && oldVMs.every(vm => currentVMs.get(vm[0]) === JSON.stringify(vm))
            const previous = vmKey === this.infrastructureCompactVMKey || retainsExistingVMs ? this.infrastructureCompactPlan : undefined
            // A fully collapsed/reopened VM group has identical initial inputs.
            // Retain a few such plans, but never replace the continuation path
            // used to preserve row anchors during a VM/NIC drilldown.
            const initialKey = JSON.stringify([viewport.width, viewport.height, key])
            const cached = !previous && this.infrastructureInitialPlanCache.get(initialKey)
            const plan = cached || (this.infrastructureGeometry
                ? this.infrastructureGeometry.compact(`${initialKey}:${this.infrastructureGeometry.identity(previous)}`,
                    { kind: 'compact', cards, edges, viewport, previous })
                : infrastructureCompactLayout(cards, edges, viewport, previous))
            if (!plan) return false
            this.infrastructureCompactPlan = plan
            if (!previous) {
                this.infrastructureInitialPlanCache.delete(initialKey)
                this.infrastructureInitialPlanCache.set(initialKey, this.infrastructureCompactPlan)
                if (this.infrastructureInitialPlanCache.size > 4) this.infrastructureInitialPlanCache.delete(this.infrastructureInitialPlanCache.keys().next().value!)
            }
            this.infrastructureCompactKey = key
            this.infrastructureCompactVMKey = vmKey
            this.invalidated = true
        }
        const plan = this.infrastructureCompactPlan
        descendants.forEach(node => { const point = plan.positions.get(node.data.id)
            if (point) { node.x = point.x; node.y = point.y } })
        const result = { wrappedVMs: plan.wrappedVMs, rowCount: plan.rowCount, reason: plan.reason }
        const resultKey = JSON.stringify(result)
        if (resultKey !== this.infrastructureCompactResultKey) {
            this.infrastructureCompactResultKey = resultKey
            if (!this.infrastructureGeometry) this.props.onInfrastructureVMLayoutResult?.(result)
        }
    }

    private infrastructureSceneLayoutKey(root: any): string {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') return ''
        const descendants = root.descendants() as D3Node[]
        const visibleVMs = new Set(descendants.filter(node => node.data.type === WrapperType.Normal
            && node.data.wrapped.getWeight() === 7080
            && String(node.data.wrapped.data?.Type).toLowerCase() === 'libvirt').map(node => node.data.wrapped.id))
        const compact = this.props.infrastructureVMLayout === 'compact' && visibleVMs.size > 0
        const view = compact ? this.viewSize() : undefined
        // Capture layout inputs before flextree runs. Metrics, selection, link
        // labels and coordinates from a previous layout are not geometry inputs.
        const cards = descendants.map(node => [node.data.id, node.parent?.data.id, node.data.type,
            node.data.wrapped.getWeight(), node.data.size, this.topologyLayoutCardHeight(node),
            String(node.data.wrapped.data?.Type || ''), String(node.data.wrapped.data?.Manager || ''),
            !!node.data.wrapped.state.expanded])
        const bridges = compact ? infrastructureVMBridgeIDs(Array.from(this.nodes.values()).map(node => ({ id: node.id,
            parentID: node.parent?.id, type: String(node.data?.Type || '').toLowerCase(), manager: String(node.data?.Manager || '').toLowerCase() })),
            Array.from(this.links.values()).filter(link => ['layer2', 'vlayer2'].includes(link.data?.RelationType) && !link.data?.ManualPortMapping)
                .map(link => ({ id: link.id, sourceID: link.source.id, targetID: link.target.id }))) : new Map<string, string[]>()
        return JSON.stringify([this.nodeTagActive, this.props.infrastructureVMLayout,
            view && [Math.round(view.width / 80), Math.round(view.height / 80)], cards,
            Array.from(bridges).filter(([id]) => visibleVMs.has(id)).sort(([a], [b]) => a.localeCompare(b))])
    }

    private layoutSwitchPortsByConnection(root: any) {
        this.relocatedSwitchPorts.clear()
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') return
        const nodes = Array.from(this.nodes.values())
        const targets = infrastructurePortLayoutTargets(nodes, Array.from(this.links.values()))
        const descendants = root.descendants() as D3Node[]
        const visible = descendants.filter(node => node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root)
        const positions = new Map(visible.map(node => [node.data.wrapped.id, { x: node.x }]))
        const slots: SwitchPortSlot[] = []
        visible.forEach(node => {
            if (node.data.type !== WrapperType.Normal || node.data.wrapped.getWeight() !== 5018) return
            const port = node.data.wrapped
            let owner: Node | null = port.parent
            const seen = new Set<string>()
            while (owner && String(owner.data?.Type).toLowerCase() !== 'switch' && !seen.has(owner.id)) {
                seen.add(owner.id); owner = owner.parent
            }
            const switchID = owner?.id || targets.find(target => target.portNodeID === port.id)?.switchNodeID
            if (!switchID) return
            slots.push({ id: node.data.id, switchID, name: String(port.data?.Name || port.id),
                x: node.x, y: node.y, width: this.topologyLayoutCardWidth(node) })
        })
        const arranged = switchPortConnectionPositions(slots, targets, positions)
        const byID = new Map(visible.map(node => [node.data.id, node]))
        // Reject an entire row if a variable-width card would enter a fixed
        // summary/other-switch card. Sorting never moves unrelated objects.
        const rejected = new Set<string>()
        const rowKey = (slot: SwitchPortSlot) => JSON.stringify([slot.switchID, slot.y])
        const moving = new Set(slots.map(slot => slot.id))
        slots.forEach(slot => {
            const x = arranged.get(slot.id)
            if (x === undefined) return
            if (visible.some(other => !moving.has(other.data.id) && Math.abs(other.y - slot.y) < 1
                && Math.abs(other.x - x) < (this.topologyLayoutCardWidth(other) + slot.width) / 2)) rejected.add(rowKey(slot))
        })
        slots.forEach(slot => {
            const x = arranged.get(slot.id), node = byID.get(slot.id)
            if (node && x !== undefined && !rejected.has(rowKey(slot)) && Math.abs(node.x - x) > 0.01) {
                node.x = x; this.relocatedSwitchPorts.add(slot.id)
            }
        })
    }

    private nodeByID(id: string): Node | undefined {
        let n = this.nodes.get(id)
        if (!n) {
            let g = this.groups.get(id)
            if (!g) {
                return g
            }
            n = g.wrapped
        }
        return n
    }

    private unselectAllNodes(exceptVisibleID?: string, notify: boolean = true): Node[] {
        var self = this
        const unselectedNodes: Node[] = []

        this.gNodes.selectAll(".node-selected").each(function () {
            var node = select(this)
            if (!node) {
                return
            }

            var id = node.attr("id")
            if (!id) {
                return
            }
            id = id.replace(/^node-/, '')
            if (id === exceptVisibleID) {
                return
            }
            node.classed("node-selected", false)

            let n = self.nodeByID(id)
            if (!n) {
                return
            }
            n.state.selected = false
            unselectedNodes.push(n)

            if (notify && self.props.onNodeSelected) {
                self.props.onNodeSelected(n, false)
            }
        })

        this.hideLinks()
        this.updateLevelLabelActiveClass()
        return unselectedNodes
    }

    private hideLinks() {
        var self = this

        selectAll("path.link-overlay").each(function (d: Link) {
            const overlayVisible = d.state.selected || self.isLinkNodeSelected(d)
            const displayOpacity = self.linkDisplayOpacity(d)
            select(this).style("opacity", displayOpacity > 0 && (overlayVisible || self.isActiveContainerMiniLink(d)) ? 1 : 0)
        })

        selectAll("path.link").each(function (d: Link) {
            select(this).style("opacity", self.linkDisplayOpacity(d))
        })

        selectAll("g.link-label").each(function (d: Link) {
            select(this).style("opacity", self.linkLabelOpacity(d))
                .style("pointer-events", self.linkHitPointerEvents(d, true))
        })
        this.gLinkWraps?.selectAll("path.link-wrap")
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d))
        this.syncTopologyRelationEmphasis()
    }

    private clearRaisedLinkLabel() {
        this.raisedLinkLabelID = ""
        if (this.gRaisedLinkLabels) {
            this.gRaisedLinkLabels.selectAll("*").remove()
        }
    }

    private raiseLinkLabel(labelNode: SVGGElement, link: Link) {
        event.stopPropagation()

        if (!this.gRaisedLinkLabels) {
            return
        }

        if (this.raisedLinkLabelID === link.id) {
            this.clearRaisedLinkLabel()
            return
        }

        this.gRaisedLinkLabels.selectAll("*").remove()
        this.raisedLinkLabelID = link.id

        const clonedLabel = labelNode.cloneNode(true) as SVGGElement
        select(clonedLabel)
            .attr("id", "raised-link-label-" + link.id)
            .classed("link-label-raised", true)
            .style("opacity", 1)
            .style("pointer-events", "none")

        const overlayNode = this.gRaisedLinkLabels.node()
        if (overlayNode) {
            overlayNode.appendChild(clonedLabel)
        }
    }

    selectNode(id: string, active: boolean = true, keepExisting: boolean = false, deferRender: boolean = false) {
        if (active && !deferRender && this.relationshipExplorer && this.nodes.has(id) && !this.relationshipNeighborhood?.nodeIDs.has(id)) this.openRelationshipExplorer(id)
        let n = this.nodeByID(id)
        if (!n) {
            return
        }
        const currentVisibleID = this.visibleNodeIDForID(id)
        let unselectedNodes: Node[] = []
        let shouldUnselectLinks = false
        if (!this.isCtrlPressed && active && !keepExisting) {
            unselectedNodes = this.unselectAllNodes(currentVisibleID, false)
            shouldUnselectLinks = true
        }
        const group = this.nodeGroup.get(id)
        if (active && group) {
            const shouldRenderExpandedGroup = !group.wrapped.state.expanded
            group.wrapped.state.expanded = true
            this.pinnedContainerMiniNodeID = id
            // Clicking an already visible child is selection-only. Rebuilding
            // the entire tree here can unnecessarily recalculate node slots.
            if (shouldRenderExpandedGroup && !deferRender) {
                this.renderTree()
            }
        } else if (active) {
            this.pinnedContainerMiniNodeID = ""
        }
        const visibleID = this.visibleNodeIDForID(id)
        const selectionChanged = n.state.selected !== active
        n.state.selected = active
        if (group) {
            group.wrapped.state.selected = false
        }

        select("#node-" + visibleID).classed("node-selected", active)
        if (active) {
            // Keep selected node (including its name label) above overlapping nodes.
            select("#node-" + visibleID).raise()
        }

        // Re-clicking the selected node should reopen the panel without first
        // dispatching an unselect that briefly empties the selection.
        if ((selectionChanged || active) && this.props.onNodeSelected) {
            this.props.onNodeSelected(n, active)
        }
        if (this.props.onNodeSelected) {
            unselectedNodes.forEach((node) => this.props.onNodeSelected!(node, false))
        }
        if (shouldUnselectLinks) {
            this.unselectAllLinks()
        }
        if (active && ['bridge', 'ovsbridge', 'openvswitch'].includes(String(n.data?.Type || '').toLowerCase())
            && this.visibleLinks().some(link => this.isInfrastructureGroupLink(link) && this.isLinkNodeSelected(link))) {
            // Only proxy-label slots depend on this selection. Routes are
            // already cached; no card/layout/resource collection pass runs.
            this.renderLinks()
        }

        var d = this.d3nodes.get(visibleID)
        if (d) {
            this.highlightNeighborLinks(d, active)
        }
        this.syncContainerMiniCardActiveClass()
        this.syncContainerMiniLinkVisibility()
        this.hideLinks()
        this.updateLevelLabelActiveClass()
        if (active) this.retargetConnectionFocus(id)
    }

    private retargetConnectionFocus(id: string) {
        const focus = this.topologyNodeFocus
        if (focus?.mode !== 'connections' || focus.focusedNodeID === id) return
        const node = this.nodes.get(id)
        if (!node || node.data?.IsTopologyGroup) { this.clearTopologyNodeFocus(); return }
        this.topologyNodeFocus = { ...focus, focusedNodeID: id, focusedNodeName: this.displayedNodeName(node) }
        this.refreshTopologyNodeFocus(); this.applyTopologyNodeFocus(); this.forceUpdate()
    }

    toggleNode(id: string) {
        if (select("#node-" + id).classed("node-selected")) {
            this.selectNode(id, false)
        } else {
            this.selectNode(id, true)
        }
    }

    private unselectAllLinks() {
        var self = this

        this.gLinkOverlays.selectAll(".link-overlay-selected").each(function () {
            var link = select(this)
            if (!link) {
                return
            }
            link.classed("link-overlay-selected", false)

            var id = link.attr("id")
            if (!id) {
                return
            }
            id = id.replace(/^link-overlay-/, '')

            let l = self.links.get(id)
            if (!l) {
                return
            }
            l.state.selected = false

            select("#link-overlay-" + id).style("opacity", self.isLinkVisible(l) ? 1 : 0)
            select("#link-" + id).style("opacity", self.isLinkVisible(l) ? 1 : 0)

            if (self.props.onLinkSelected) {
                self.props.onLinkSelected(l, false)
            }
        })
    }

    selectLink(id: string, active: boolean) {
        if (this.relationshipExplorer && this.relationshipNeighborhood?.linkIDs.has(id)) {
            this.relationshipExplorer.relationID = active ? id : undefined
            this.gLinks.selectAll('path.link').classed('relationship-edge-selected', (link: Link) => active && link.id === id)
            this.forceUpdate()
            return
        }
        let l = this.links.get(id)
        if (!l) {
            return
        }
        if (!this.isCtrlPressed && active) {
            this.unselectAllNodes()
            this.unselectAllLinks()
        }
        l.state.selected = active

        select("#link-overlay-" + id).classed("link-overlay-selected", active)

        if (this.props.onLinkSelected) {
            this.props.onLinkSelected(l, active)
        }
        this.hideLinks()
    }

    private viewSize(): { width: number, height: number } {
        var element = this.g.node()
        if (!element) {
            return { width: 0, height: 0 }
        }
        var parent = element.parentElement
        if (!parent) {
            return { width: 0, height: 0 }
        }

        return { width: parent.clientWidth || parent.parentNode.clientWidth, height: parent.clientHeight || parent.parentNode.clientHeight }
    }

    private cancelScheduledZoomFit() {
        this.infrastructureDeferredFit = false
        this.zoomFitPending = false
        this.zoomFitAnchor = undefined
        if (this.zoomFitTimeoutID) {
            window.clearTimeout(this.zoomFitTimeoutID)
            this.zoomFitTimeoutID = 0
        }
        if (this.zoomFitAnimationFrameID) {
            window.cancelAnimationFrame(this.zoomFitAnimationFrameID)
            this.zoomFitAnimationFrameID = 0
        }
    }

    private renderedNodeBounds(nodeIDs: Set<string>): { x: number, y: number, width: number, height: number } | null {
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity

        const displayed = this.d3nodes
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node').each(function(d: D3Node) {
            if (!d || !nodeIDs.has(d.data.id)) return
            const current = displayed.get(d.data.id)
            if (!current) return
            const bounds = this.getBBox()
            minX = Math.min(minX, current.x + bounds.x)
            minY = Math.min(minY, current.y + bounds.y)
            maxX = Math.max(maxX, current.x + bounds.x + bounds.width)
            maxY = Math.max(maxY, current.y + bounds.y + bounds.height)
        })

        if (![minX, minY, maxX, maxY].every(Number.isFinite)) return null
        return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
    }

    private applyZoomFit(nodeIDs?: Set<string>, maxScale = 1, minScale = 0.02, anchor?: TopologyZoomFitAnchor) {
        if (!this.gNodes) {
            return
        }

        var element = this.gNodes.node()
        if (!element) {
            return
        }
        // Connection focus is a visual subset of the current topology. Its Fit
        // must use only the highlighted rendered cards; dimmed nodes stay in
        // the graph for context but must not expand the measured bounds.
        // Use final coordinates of the active rendered nodes. The SVG group
        // still contains exiting nodes and intermediate animated positions.
        // Dense neighborhoods remain navigable at their anchor; fitting hundreds
        // of cards is not a useful initial view. Filters/explicit reveal narrow it.
        if (this.relationshipExplorer && (this.relationshipNeighborhood?.nodeIDs.size || 0) > 30) {
            nodeIDs = new Set([this.relationshipExplorer.anchorID]); maxScale = Math.min(maxScale, .65)
        }
        var bounds = nodeIDs && nodeIDs.size > 0
            ? this.renderedNodeBounds(nodeIDs)
            : this.renderedNodeBounds(new Set(this.d3nodes.keys()))
        if (!bounds) return

        var viewSize = this.viewSize()

        var width = bounds.width, height = bounds.height
        if (width === 0 || height === 0) {
            return
        }
        var midX = bounds.x + width / 2, midY = bounds.y + height / 2

        let left = topologyLevelLabelSafeInset, right = viewSize.width
        if (this.relationshipExplorer) {
            const svg = this.svg.node().getBoundingClientRect()
            const controls = this.svgDiv?.querySelector('.relationship-explorer')?.getBoundingClientRect()
            if (controls) left = Math.max(left, controls.right - svg.left + 16)
            document.querySelectorAll('[data-netdive-object-panel="true"]').forEach(panel => {
                const rect = panel.getBoundingClientRect()
                const paper = panel.firstElementChild as HTMLElement | null
                const style = paper && getComputedStyle(paper)
                // The detail panel animates width from zero on URL entry. Fit
                // must reserve its token width, not an intermediate frame.
                if (style?.visibility === 'hidden' || style?.display === 'none') return
                const token = getComputedStyle(panel).getPropertyValue('--netdive-selection-panel-width').trim()
                const targetWidth = /^\d+(?:\.\d+)?px$/.test(token) ? parseFloat(token) + (parseFloat(style?.marginRight || '') || 0) : 0
                const leftEdge = rect.right - Math.max(rect.width, targetWidth)
                if (Math.max(rect.width, targetWidth) > 0 && leftEdge > svg.left) right = Math.min(right, leftEdge - svg.left - 16)
            })
        }
        const usableWidth = Math.max(this.relationshipExplorer ? 240 : 320, right - left)
        const fitPadding = this.relationshipExplorer || this.nodeTagActive.toLowerCase() === 'kubernetes' && this.props?.kubernetesNodeView === 'objects' ? .9 : .65
        var scale = Math.max(0.02, Math.min(minScale, maxScale), Math.min(maxScale, fitPadding / Math.max(width / usableWidth, height / viewSize.height)))

        this.absTransformX = left + usableWidth / 2 - midX * scale
        this.absTransformY = viewSize.height / 2 - midY * scale

        // Whole-scene bounds still determine scale, but expanding another
        // cluster must not recenter on earlier, already expanded clusters.
        const anchorNode = anchor && this.d3nodes.get(anchor.nodeID)
        if (anchorNode) {
            this.absTransformX = anchor.x - anchorNode.x * scale
            this.absTransformY = anchor.y - anchorNode.y * scale
        }
        const anchorBounds = anchorNode && this.renderedNodeBounds(new Set([anchor.nodeID]))
        if (anchorBounds) {
            const constrain = (value: number, start: number, size: number, min: number, max: number) => {
                const lower = min - start * scale
                const upper = max - (start + size) * scale
                return lower <= upper ? Math.max(lower, Math.min(upper, value)) : (lower + upper) / 2
            }
            this.absTransformX = constrain(this.absTransformX, anchorBounds.x, anchorBounds.width, topologyLevelLabelSafeInset + 16, viewSize.width - 16)
            this.absTransformY = constrain(this.absTransformY, anchorBounds.y, anchorBounds.height, 16, viewSize.height - 16)
        }

        var t = zoomIdentity
            .translate(this.absTransformX, this.absTransformY)
            .scale(scale)
        this.svg
            .transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .call(this.zoom.transform, t)
    }

    zoomFit() {
        this.branchViewportAnchor = undefined
        this.viewportManuallyAdjusted = false
        this.cancelScheduledZoomFit()
        if (this.infrastructureGeometry?.waiting) {
            this.infrastructureDeferredFit = true
            return
        }
        this.applyZoomFit()
    }

    private zoomFitFocusedNodes(nodeIDs: Set<string>) {
        this.cancelScheduledZoomFit()
        this.applyZoomFit(nodeIDs, topologyAutoFitMaxScale, topologyAutoFitMinScale)
    }

    private captureGroupViewport(groupID: string) {
        // Infrastructure's tag is localized by Config.nodeTags/defaultNodeTag.
        if (this.nodeTagActive?.toLowerCase() === 'kubernetes' || this.startup?.loading) return
        const node = this.d3nodes.get(groupID)
        if (!node || !this.svg) return
        this.cancelScheduledZoomFit()
        this.svg.interrupt()
        const transform = (this.svg.node() as any).__zoom || zoomIdentity
        const origin = this.svg.node().getBoundingClientRect?.()
        const card = document.getElementById?.(`node-${groupID}`)?.querySelector(':scope > .node-card-bg')?.getBoundingClientRect()
        this.branchViewportAnchor = { nodeID: groupID,
            x: card ? card.left + card.width / 2 - (origin?.left || 0) : transform.x + node.x * transform.k,
            y: card ? card.top + card.height / 2 - (origin?.top || 0) : transform.y + node.y * transform.k,
            originX: origin?.left, originY: origin?.top }
        this.branchViewportPreserved = true
        this.hoverPreview?.hide()
    }

    private restoreGroupViewport() {
        const anchor = this.branchViewportAnchor
        this.branchViewportAnchor = undefined
        const node = anchor && this.d3nodes.get(anchor.nodeID)
        if (!anchor || !node) return
        const transform = (this.svg.node() as any).__zoom || zoomIdentity
        const bounds = this.svg.node().getBoundingClientRect(), view = this.viewSize()
        let right = view.width
        document.querySelectorAll('[data-netdive-object-panel="true"]').forEach(panel => {
            const element = panel.firstElementChild || panel, style = getComputedStyle(element), rect = element.getBoundingClientRect()
            if (style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.left >= bounds.left
                && rect.left < bounds.right && rect.bottom > bounds.top && rect.top < bounds.bottom) right = Math.min(right, rect.left - bounds.left - 8)
        })
        const screen = { x: anchor.x + (anchor.originX ?? bounds.left) - bounds.left,
            y: anchor.y + (anchor.originY ?? bounds.top) - bounds.top }
        const position = groupViewportTranslation(screen, node, transform.k,
            { left: topologyLevelLabelSafeInset, right, height: view.height },
            { width: this.topologyLayoutCardWidth(node), height: this.topologyLayoutCardHeight(node) })
        this.svg.call(this.zoom.transform, zoomIdentity.translate(position.x, position.y).scale(transform.k))
    }

    private fitAfterBranchChange(anchor?: TopologyZoomFitAnchor) {
        if (this.branchViewportPreserved) {
            this.branchViewportPreserved = false; this.cancelScheduledZoomFit(); return
        }
        // The user's overview takes priority over automatic branch Fit,
        // including manual scales below the automatic minimum of 28%.
        if (this.viewportManuallyAdjusted) {
            this.cancelScheduledZoomFit()
            return
        }
        this.zoomFitAfterRender(this.currentZoom() * 0.8, topologyAutoFitMaxScale, anchor)
    }

    /**
     * Fit after the current topology render transition has removed stale nodes.
     *
     * On the initial page load, changing the active layer starts D3 exit
     * transitions for nodes outside that layer. Measuring gNodes immediately
     * includes those exiting nodes and centers the viewport around an obsolete
     * bounding box. Layer changes made later appear correct because their
     * layout is already mounted. Waiting for the render transition and two
     * animation frames makes the initial path use the same final bounds.
     */
    zoomFitAfterRender(minScale = topologyAutoFitMinScale, maxScale = topologyInitialScale, anchor?: TopologyZoomFitAnchor) {
        // Explicit layer selection/refresh starts a new automatic Fit session.
        this.viewportManuallyAdjusted = false
        this.cancelScheduledZoomFit()
        // Do not leave a sparse/new layer at 100% while its layout settles.
        if (this.currentZoom() > maxScale) this.setZoomLevel(maxScale, false, false)
        // Expanding a branch can create a very wide row. Retain a readable
        // scale instead of shrinking the cards to fit every new sibling.
        this.zoomFitMinScale = Math.max(topologyAutoFitMinScale, minScale)
        this.zoomFitMaxScale = maxScale
        this.zoomFitAnchor = anchor
        this.zoomFitPending = true
        // Fit must measure the committed scene, not the previous SVG while a
        // new layout is being computed off the UI thread.
        if (this.infrastructureGeometry?.waiting || (this.startup?.loading && this.topologySyncInProgress)) return
        this.zoomFitTimeoutID = window.setTimeout(() => {
            this.zoomFitTimeoutID = 0
            this.zoomFitAnimationFrameID = window.requestAnimationFrame(() => {
                this.zoomFitAnimationFrameID = window.requestAnimationFrame(() => {
                    this.zoomFitAnimationFrameID = 0
                    this.zoomFitPending = false
                    const anchor = this.zoomFitAnchor
                    this.zoomFitAnchor = undefined
                    this.applyZoomFit(undefined, this.zoomFitMaxScale, this.zoomFitMinScale, anchor)
                })
            })
        }, this.startup?.loading ? 0 : animDuration)
    }

    currentZoom(): number {
        if (!this.svg) {
            return 1
        }
        const transform = (this.svg.node() as any).__zoom
        return transform?.k || 1
    }

    setZoomLevel(scale: number, animate = true, manual = true) {
        if (!this.svg || !this.g) {
            return
        }
        if (manual) { this.viewportManuallyAdjusted = true; this.branchViewportAnchor = undefined }
        this.cancelScheduledZoomFit()
        const current = (this.svg.node() as any).__zoom || zoomIdentity
        const viewSize = this.viewSize()
        const nextScale = Math.max(0.02, Math.min(1.5, scale))
        const centerX = viewSize.width / 2
        const centerY = viewSize.height / 2
        const sourceScale = current.k || 1
        const sourceX = (centerX - current.x) / sourceScale
        const sourceY = (centerY - current.y) / sourceScale
        const nextTransform = zoomIdentity
            .translate(centerX - sourceX * nextScale, centerY - sourceY * nextScale)
            .scale(nextScale)
        if (animate) {
            this.svg.transition().duration(this.startup?.loading ? 0 : animDuration).call(this.zoom.transform, nextTransform)
        } else {
            this.svg.interrupt().call(this.zoom.transform, nextTransform)
        }
    }

    resetZoom() {
        this.setZoomLevel(1)
    }

    private displayedNodeName(node: Node): string {
        const configuredName = this.props.nodeAttrs(node).name
        return String(configuredName || node.data?.Name || node.data?.name || node.id)
            .replace(/\s*\n\s*/g, ' ')
            .trim()
    }

    private copyNodeName(node: Node) {
        const value = this.displayedNodeName(node)
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(value).catch(() => this.copyTextFallback(value))
            return
        }
        this.copyTextFallback(value)
    }

    private copyTextFallback(value: string) {
        const textarea = document.createElement('textarea')
        textarea.value = value
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
    }

    private hierarchyChildrenAvailable(d: D3Node): boolean {
        return !!(d.data?.children?.length || d.data?.wrapped?.children?.length)
    }

    /**
     * Returns exactly the children represented by the next visible topology
     * layer. Detail-list rows must use this resolver as well as card Badges;
     * using node.children directly would bypass generated Group nodes and
     * reintroduce recursive-looking resource totals on Cluster rows.
     */
    private synthesizedKubernetesBadgeChildren(node: Node): Node[] {
        const visibleChildren = (node.children || [])
            .filter(child => !this.props.nodeVisible || this.props.nodeVisible(child))
        const buckets = new Map<string, { type: string, children: Node[] }>()
        const direct = new Array<Node>()

        visibleChildren.forEach(child => {
            // Pods are the actual next layer below a workload and are never
            // replaced by a synthetic Pod Group.
            if (isKubernetesPod(child)) {
                if (isCurrentKubernetesPod(child)) direct.push(child)
                return
            }
            const groupType = this.props.groupType ? this.props.groupType(child) : child.data?.Type
            if (!groupType) {
                direct.push(child)
                return
            }
            const key = `${String(groupType)}:${child.getWeight()}`
            const bucket = buckets.get(key) || { type: String(groupType), children: [] }
            bucket.children.push(child)
            buckets.set(key, bucket)
        })

        buckets.forEach((bucket, key) => {
            const first = bucket.children[0]
            const configured = this.props.groupThreshold === undefined
                ? this.props.groupSize
                : this.props.groupThreshold
            const threshold = typeof configured === 'function'
                ? configured(first)
                : configured || defaultGroupSize
            if (bucket.children.length <= threshold) {
                direct.push(...bucket.children)
                return
            }

            const id = `${node.id}_${bucket.type}_${first.getWeight()}`
            const state = this.groupStates.get(id) || Topology.defaultState()
            const groupName = this.props.groupName
                ? this.props.groupName(first, bucket.children.length)
                : `${bucket.type} 그룹`
            const group = new Node(id, [], {
                Name: groupName,
                Type: first.data?.Type || bucket.type,
                GroupType: bucket.type,
                Manager: first.data?.Manager,
                IsTopologyGroup: true
            }, state, () => first.getWeight())
            group.parent = node
            group.children = bucket.children
            direct.push(group)
        })
        return direct
    }

    private renderedKubernetesBadgeChildren(wrapper: NodeWrapper): Node[] {
        if (wrapper.type === WrapperType.Group) return wrapper.wrapped.children

        const canonical = this.synthesizedKubernetesBadgeChildren(wrapper.wrapped)
        const displayFilterChangedLevel = canonical.some(child => {
            if (child.data?.IsTopologyGroup) {
                return (child.children || []).some(member => !this.displayBranchVisible(member))
            }
            return !this.displayBranchVisible(child)
        })
        // Visibility options affect cards only. Preserve the canonical direct
        // level for Badge aggregation even while one of its resources/branches
        // is hidden from the canvas.
        if (displayFilterChangedLevel) return canonical

        // normalizeTreeHeight inserts Hidden wrappers only to align visual
        // levels. They are not a Badge aggregation level: walk through them
        // until the first actually rendered resource/group node. Otherwise a
        // Cluster can change from two groups to one merely by being expanded.
        const nextRenderedWrappers = new Array<NodeWrapper>()
        const collectNextRendered = (children: NodeWrapper[]) => {
            children.forEach(child => {
                if (child.type === WrapperType.Hidden) {
                    collectNextRendered(child.children)
                    return
                }
                nextRenderedWrappers.push(child)
            })
        }
        collectNextRendered(wrapper.children)

        const renderedGroupIDs = new Set(nextRenderedWrappers
            .filter(child => child.type === WrapperType.Group)
            .map(child => child.wrapped.id))
        const rendered = nextRenderedWrappers
            .filter(child => {
                const owningGroup = this.nodeGroup.get(child.wrapped.id)
                return !owningGroup || !renderedGroupIDs.has(owningGroup.wrapped.id)
            })
            .map(child => child.wrapped)
        return rendered.length > 0
            ? rendered
            : canonical
    }

    topologyBadgeChildren(node: Node): Node[] {
        const visibleID = this.visibleNodeIDForID(node.id)
        const rendered = this.d3nodes.get(node.id) || this.d3nodes.get(visibleID)
        if (rendered && rendered.data.wrapped.id === node.id) {
            return this.renderedKubernetesBadgeChildren(rendered.data)
        }
        return this.synthesizedKubernetesBadgeChildren(node)
    }

    private isKubernetesProblemPathTarget(node: Node): boolean {
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes') return false
        if (isKubernetesTopologyData(node.data)) return true
        return !!node.data?.IsTopologyGroup
            && (node.children || []).some(child => isKubernetesTopologyData(child.data))
    }

    private problemPathResourceIDs(node: Node): Set<string> {
        if (!this.isKubernetesProblemPathTarget(node)) return new Set<string>()
        return kubernetesTopologyAttentionPathIDs(
            [node],
            candidate => !this.props.nodeVisible || this.props.nodeVisible(candidate))
    }

    private problemPathFocus(d: D3Node): Pick<TopologyNodeFocus, 'nodeIDs' | 'relationLinkIDs' | 'visibleRelationLinkIDs' | 'hierarchyLinkKeys'> {
        const nodeIDs = new Set<string>([d.data.id])
        const hierarchyLinkKeys = new Set<string>()
        const canonicalIDs = this.problemPathResourceIDs(d.data.wrapped)

        const visit = (current: D3Node): boolean => {
            let retainedChild = false
            ;(current.children || []).forEach(child => {
                if (!visit(child)) return
                retainedChild = true
                hierarchyLinkKeys.add(this.hierarchyLinkKey(current.data.id, child.data.id))
            })
            const wrapped = current.data.wrapped
            const groupedAttention = current.data.type === WrapperType.Group
                && (wrapped.children || []).some(child => canonicalIDs.has(child.id))
            const retained = canonicalIDs.has(wrapped.id)
                || groupedAttention
                || retainedChild
            if (retained) nodeIDs.add(current.data.id)
            return retained
        }
        visit(d)
        return {
            nodeIDs,
            relationLinkIDs: new Set<string>(),
            visibleRelationLinkIDs: new Set<string>(),
            hierarchyLinkKeys
        }
    }

    private expandProblemPathResources(problemResourceIDs: Set<string>) {
        problemResourceIDs.forEach(id => {
            const node = this.nodes.get(id)
            if (node && (node.children || []).some(child => problemResourceIDs.has(child.id))) {
                node.state.expanded = true
            }
        })

        // Synthetic resource groups are materialized one rendered level at a
        // time. Expand only groups that contain a retained problem-path node;
        // unrelated sibling branches remain present but are dimmed.
        const maxExpansionPasses = 12
        let requiresFinalRender = false
        for (let pass = 0; pass < maxExpansionPasses; pass += 1) {
            this.renderTree()
            requiresFinalRender = false
            let changed = false
            problemResourceIDs.forEach(id => {
                const group = this.nodeGroup.get(id)
                if (!group) return
                const state = this.groupStates.get(group.id)
                if (!state || (state.expanded && state.groupFullSize)) return
                state.expanded = true
                state.groupFullSize = true
                state.groupOffset = 0
                changed = true
            })
            if (!changed) break
            requiresFinalRender = true
        }
        if (requiresFinalRender) this.renderTree()
    }

    private toggleProblemPathFocus(d: D3Node) {
        // "Problem path" is a Kubernetes execution-topology action. The
        // infrastructure layer has different status semantics and must never
        // expose or execute this mode.
        if (!this.isKubernetesProblemPathTarget(d.data.wrapped)) return

        if (this.topologyNodeFocus?.mode === 'problems'
            && this.topologyNodeFocus.focusedNodeID === d.data.id) {
            this.clearTopologyNodeFocus()
            return
        }

        const problemResourceIDs = this.problemPathResourceIDs(d.data.wrapped)
        if (problemResourceIDs.size === 0) return

        const focusedNodeID = d.data.id
        this.clearTopologyNodeFocus()
        this.expandProblemPathResources(problemResourceIDs)
        const rendered = this.renderedFocusNode(focusedNodeID)
        if (!rendered) return
        const problemFocus = this.problemPathFocus(rendered)
        this.toggleTopologyNodeFocus(
            'problems',
            rendered,
            problemFocus.nodeIDs,
            problemFocus.relationLinkIDs,
            problemFocus.visibleRelationLinkIDs,
            problemFocus.hierarchyLinkKeys)
    }

    private hierarchyLinkKey(sourceID: string, targetID: string): string {
        return `${sourceID}->${targetID}`
    }

    recordConnectionRelation(id: string, source: Node, target: Node, data: any) {
        this.collectedRelations.set(id, { id, source, target, data })
        this.relationGraphCache = undefined
    }

    forgetConnectionRelation(id: string) {
        this.collectedRelations.delete(id)
        this.relationGraphCache = undefined
    }

    private connectionFocus(d: D3Node, _relatedNodeIDs: string[] = [], scope: ConnectionScope = 'direct', anchorID = d.data.wrapped.id) {
        if (!this.relationGraphCache) this.relationGraphCache = new TopologyRelationGraph(this.nodes, this.collectedRelations.values())
        const result = this.relationGraphCache.traverse(anchorID, scope)
        const nodeIDs = new Set<string>([d.data.id]), relationLinkIDs = new Set<string>(), visibleRelationLinkIDs = new Set<string>(), hierarchyLinkKeys = new Set<string>()
        const renderedNodeIDs = new Set<string>()
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node').each((rendered: D3Node) => { if (rendered?.data?.id) renderedNodeIDs.add(rendered.data.id) })
        let hiddenNodeCount = 0
        result.nodeIDs.forEach(id => {
            // A collapsed member may use its own group, never an unrelated visible ancestor.
            const visibleID = this.visibleNodeIDForID(id)
            if (renderedNodeIDs.has(visibleID)) nodeIDs.add(visibleID)
            if (!renderedNodeIDs.has(id)) hiddenNodeCount++
        })
        // Preserve link visibility: discovered relations never manufacture traffic lines.
        this.gLinks.selectAll('path.link').each((link: Link) => {
            if (!link || this.linkDisplayOpacity(link) <= 0) return
            visibleRelationLinkIDs.add(link.id)
            const sourceID = link.data?.__sourceNodeID || link.source.id, targetID = link.data?.__targetNodeID || link.target.id
            if (result.linkIDs.has(link.id) || (scope === 'all' && link.data?.KubernetesPodOwnershipGuide
                && result.nodeIDs.has(sourceID) && result.nodeIDs.has(targetID))) relationLinkIDs.add(link.id)
        })
        const ownershipKeys = new Set<string>()
        result.linkIDs.forEach(id => {
            const edge = this.collectedRelations.get(id)
            if (edge && ['ownership', 'vownership'].includes(String(edge.data?.RelationType))) ownershipKeys.add(this.hierarchyLinkKey(edge.source.id, edge.target.id))
        })
        this.gHieraLinks.selectAll('path.hiera-link').each((link: any) => {
            const sourceID = link?.source?.data?.id, targetID = link?.target?.data?.id
            // Only highlight an actual collected ownership edge, never a layout-only parent.
            if (!result.nodeIDs.has(sourceID) || !result.nodeIDs.has(targetID)) return
            const key = this.hierarchyLinkKey(sourceID, targetID)
            if (ownershipKeys.has(key)) hierarchyLinkKeys.add(key)
        })
        return { nodeIDs, relationLinkIDs, visibleRelationLinkIDs, hierarchyLinkKeys, canonicalNodeIDs: result.nodeIDs,
            hiddenNodeCount, truncated: result.truncated, unknownRelations: result.unknownRelations }
    }

    /** A scoped presentation of the same collected graph. Canonical parents,
     * expansion, grouping and relation data are never rewritten for exploration. */
    openRelationshipExplorer(id: string, resume = false): boolean {
        const node = this.nodes.get(id)
        if (!node || node.data?.IsTopologyGroup || kubernetesRelationNode(node) !== (this.nodeTagActive.toLowerCase() === 'kubernetes')) return false
        if (!this.relationshipExplorer) this.relationshipFullView = {
            transform: (this.svg.node() as any).__zoom || zoomIdentity,
            expanded: new Map(Array.from(this.nodes, ([id, node]) => [id, !!node.state.expanded])),
            groups: new Map(Array.from(this.groupStates, ([id, state]) => [id, { ...state }])),
            displayed: new Set(this.selectedGroupListNodeIDs)
        }
        const previous = resume && this.relationshipLastView?.anchorID === id ? this.relationshipLastView : undefined
        this.relationshipExplorer = previous ? { anchorID: id, hops: previous.hops, types: new Set(previous.types), limit: previous.limit }
            : { anchorID: id, hops: 1, types: new Set(Object.keys(relationshipLabels(this.nodeTagActive.toLowerCase() === 'kubernetes')) as RelationshipRelationType[]), limit: this.nodeTagActive.toLowerCase() === 'kubernetes' ? Number.MAX_SAFE_INTEGER : 200 }
        this.clearTopologyNodeFocus(); this.clearInfrastructureFocus(); this.hoverPreview?.hide()
        this.selectNode(id, true, false, true)
        if (previous) this.relationshipReturnViewport = previous.transform
        this.refreshRelationshipExplorer(!previous)
        return true
    }

    closeRelationshipExplorer() {
        if (!this.relationshipExplorer) return
        const saved = this.relationshipFullView
        const view = this.relationshipExplorer
        this.relationshipLastView = { anchorID: view.anchorID, hops: view.hops, types: new Set(view.types), limit: view.limit,
            transform: (this.svg.node() as any).__zoom || zoomIdentity }
        this.relationshipExplorer = undefined; this.relationshipNeighborhood = undefined; this.relationshipFullView = undefined
        if (saved) {
            saved.expanded.forEach((expanded, id) => { const node = this.nodes.get(id); if (node) node.state.expanded = expanded })
            this.groupStates = new Map(Array.from(saved.groups, ([id, state]) => [id, { ...state, selected: false, mouseover: false }]))
            this.selectedGroupListNodeIDs = new Set(saved.displayed)
            this.relationshipReturnViewport = saved.transform
        }
        this.refreshRelationshipExplorer(false)
    }

    private refreshRelationshipExplorer(fit = true) {
        this.cancelScheduledZoomFit(); this.svg.interrupt(); this.hoverPreview?.hide()
        this.infrastructureSceneLayout = undefined; this.infrastructureCompactKey = ''; this.infrastructureCompactVMKey = ''
        this.infrastructureCompactPlan = undefined; this.infrastructurePresentationChangePending = true
        this.invalidated = true; this.resetCacheAndRenderTree(); this.forceUpdate()
        if (fit) this.zoomFitAfterRender(.28, .8)
    }

    private relationshipTree(): NodeWrapper {
        const root = new NodeWrapper(this.root.id, WrapperType.Normal, this.root, null)
        const wrappers = new Map<string, NodeWrapper>()
        this.relationshipNeighborhood?.nodeIDs.forEach(id => {
            const node = this.nodes.get(id)
            if (node) wrappers.set(id, new NodeWrapper(id, WrapperType.Normal, node, root))
        })
        // Verified membership, ownership and scheduling can orient this display
        // tree. Wrappers never change canonical ownership; references stay edges.
        const owners = new Map<string, string>(), ownerPriority = new Map<string, number>()
        this.relationshipNeighborhood?.linkIDs.forEach(id => {
            const edge = this.collectedRelations.get(id)!, info = relationshipRelation(edge)
            const priority = info?.type === 'owner' ? 4 : edge.data.RelationType === 'vownership' ? 3 : edge.data.RelationType === 'ownership' ? 2 : 1
            if (info?.directed && ['membership', 'owner', 'placement', 'scheduling'].includes(info.type) && (edge.source as Node).getWeight() <= (edge.target as Node).getWeight()
                && priority > (ownerPriority.get(edge.target.id) || 0)) {
                owners.set(edge.target.id, edge.source.id); ownerPriority.set(edge.target.id, priority)
            }
        })
        wrappers.forEach(wrapper => {
            const parent = wrappers.get(owners.get(wrapper.id) || '') || root
            wrapper.parent = parent; parent.children.push(wrapper)
        })
        const sort = (node: NodeWrapper) => {
            node.children.sort((a, b) => this.props.sortNodesFnc(a.wrapped, b.wrapped)); node.children.forEach(sort)
        }
        sort(root)
        return root
    }

    private setConnectionScope(scope: ConnectionScope) {
        const focus = this.topologyNodeFocus
        if (focus?.mode !== 'connections') return
        const rendered = this.renderedFocusNode(focus.focusedNodeID)
        if (!rendered) return
        this.topologyNodeFocus = { ...focus, connectionScope: scope, ...this.connectionFocus(rendered, [], scope, focus.focusedNodeID) }
        this.applyTopologyNodeFocus(); this.forceUpdate()
    }

    /**
     * Opens the existing connection-focus mode for a resource reached from a
     * detail table. Targets are revealed first so a collapsed port/NIC group
     * cannot reduce the relation to its visual group placeholder.
     */
    focusNodeConnections(nodeID: string, relatedNodeIDs: string[] = []): boolean {
        const node = this.nodes.get(nodeID)
        if (!node) return false

        this.focusInfrastructureNodes([nodeID, ...relatedNodeIDs], undefined, true)
        this.clearInfrastructureFocus()
        // Connection focus has a single anchor resource. Keep the global
        // topology selection in sync so the same resource is shown in the
        // right-hand detail panel.
        this.selectNode(nodeID, true)
        const rendered = this.renderedFocusNode(nodeID)
        if (!rendered) return false

        const connectionFocus = this.connectionFocus(rendered, relatedNodeIDs)
        this.topologyNodeFocus = {
            mode: 'connections',
            focusedNodeID: nodeID,
            focusedNodeName: this.displayedNodeName(node),
            relatedNodeIDs: Array.from(new Set(relatedNodeIDs)),
            connectionScope: 'direct',
            ...connectionFocus
        }
        this.applyTopologyNodeFocus()
        this.forceUpdate()
        this.zoomFitFocusedNodes(connectionFocus.nodeIDs)
        return true
    }

    private problemNavigationContext(node: Node) {
        const nodes = Array.from(this.nodes.values())
        const links = Array.from(this.links.values()).filter(link => !isExpiredLLDPLink(link))
        const entries = currentProblems(nodes, links, candidate => this.displayedNodeName(candidate), topologyNodeStatus)
        const related = new Map<string, Node>()
        const add = (candidate?: Node | null) => {
            if (candidate && candidate.id !== node.id && this.nodes.has(candidate.id) && !candidate.data?.IsTopologyGroup) related.set(candidate.id, candidate)
        }
        add(node.parent); (node.children || []).forEach(add)
        links.forEach(link => { if (link.source.id === node.id) add(link.target); else if (link.target.id === node.id) add(link.source) })
        const entry = { id: node.id, node, related: Array.from(related.values()), domain: topologyResourceDomain(node), type: String(node.data?.Type || '').toLowerCase() }
        const relatedResources = problemRelatedResources(entry, nodes).map(item => item.node)
        const verdict = entries.find(entry => entry.id === node.id)
        const relatedIDs = new Set(relatedResources.map(node => node.id))
        return { related: relatedResources, states: new Map(entries.map(entry => [entry.id, entry.status])),
            summary: { reason: verdict?.reason || '현재 문제 목록에서 제외된 자원입니다. 상태·수집 범위를 확인하세요.',
                typeLabel: verdict?.typeLabel || String(node.data?.Type || '자원'),
                status: verdict?.status,
                clusterName: verdict?.domain === 'kubernetes'
                    ? String(node.data?.K8s?.ClusterName || node.data?.ClusterName || verdict.scope) || undefined : undefined,
                namespace: verdict?.namespace || undefined,
                // This panel needs the full collected cluster name for its
                // two-line label/Tooltip, rather than the shortened SVG name.
                scope: verdict ? [verdict.domain === 'kubernetes'
                    ? String(node.data?.K8s?.ClusterName || node.data?.ClusterName || verdict.scope) : verdict.scope,
                    verdict.namespace].filter(Boolean).join(' / ') || verdict.context : undefined,
                related: entries.filter(entry => relatedIDs.has(entry.id))
                    .map(entry => ({ id: entry.id, name: String(entry.node.data?.Name || entry.name), typeLabel: entry.typeLabel, status: entry.status })) } }
    }

    private problemNavigationFocus(node: Node, context = this.problemNavigationContext(node)) {
        const renderedIDs = new Set<string>()
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node').each(d => { if (d?.data?.id) renderedIDs.add(d.data.id) })
        const visibleID = (id: string) => renderedIDs.has(id) ? id : this.visibleNodeIDForID(id)
        const relations: TopologyRelationPathEdge[] = [], hierarchy: TopologyRelationPathEdge[] = []
        const visibleRelationLinkIDs = new Set<string>()
        this.gLinks.selectAll<SVGPathElement, Link>('path.link').each(link => {
            // Keep hidden traffic lines hidden and reject expired LLDP links.
            if (!link || isExpiredLLDPLink(link) || this.linkDisplayOpacity(link) <= 0) return
            visibleRelationLinkIDs.add(link.id)
            const sourceID = visibleID(link.source.id), targetID = visibleID(link.target.id)
            if (sourceID !== targetID) relations.push({ id: link.id, sourceID, targetID })
        })
        this.gHieraLinks.selectAll<SVGPathElement, any>('path.hiera-link').each(link => {
            const sourceID = link?.source?.data?.id, targetID = link?.target?.data?.id
            if (sourceID && targetID) hierarchy.push({ id: this.hierarchyLinkKey(sourceID, targetID), sourceID, targetID })
        })
        return { ...topologyProblemFocusClosure(visibleID(node.id), context.related.map(node => visibleID(node.id)), renderedIDs, relations, hierarchy),
            visibleRelationLinkIDs, problemStates: context.states, problemContext: context.summary }
    }

    /** Called only by the problem screen, after the normal navigation route. */
    focusProblemResource(nodeID: string): boolean {
        if (this.relationshipExplorer) this.closeRelationshipExplorer()
        const node = this.nodes.get(nodeID)
        if (!node) return false
        this.clearTopologyNodeFocus(false)
        const context = this.problemNavigationContext(node)
        // Select once before revealing: unresolved current Pods become visible
        // through the same selection contract as connected-resource navigation.
        // Do not Fit here and then restore the viewport; the caller centers the
        // final target once, concurrently with the branch transition.
        this.cancelScheduledZoomFit()
        this.svg.interrupt()
        this.problemViewportMoving = false
        this.problemViewportRenderPending = false
        if (this.problemViewportRenderFrame) window.cancelAnimationFrame(this.problemViewportRenderFrame)
        this.problemViewportRenderFrame = 0
        this.selectNode(nodeID, true, false, true)
        const targetIDs = [nodeID, ...context.related.map(node => node.id)]
        this.unpinNodes()
        if (targetIDs.length > 1) {
            this.pinnedContainerMiniNodeID = ''
            this.expandedContainerMiniNodeIDs.clear()
        }
        this.revealProblemResourcePaths(targetIDs)
        this.renderTree()
        this.cancelScheduledZoomFit()
        this.clearInfrastructureFocus()
        if (!this.renderedFocusNode(nodeID)) return false
        this.topologyNodeFocus = { mode: 'problem-navigation', focusedNodeID: nodeID,
            focusedNodeName: this.displayedNodeName(node), ...this.problemNavigationFocus(node, context) }
        this.applyTopologyNodeFocus()
        this.forceUpdate()
        return true
    }

    /** Discover nested synthetic groups without painting intermediate trees.
     * groupify stores expansion state independently of each temporary wrapper. */
    private revealProblemResourcePaths(nodeIDs: string[]) {
        const targets = Array.from(new Set(nodeIDs)).map(id => this.nodes.get(id)).filter((node): node is Node => !!node)
        targets.forEach(target => {
            let node: Node | null | undefined = target
            while (node) { node.state.expanded = true; node = node.parent }
        })
        for (let pass = 0; pass < 12; pass++) {
            this.groups.clear()
            this.nodeGroup.clear()
            this.cloneTree(this.root, null)
            let changed = false
            targets.forEach(target => {
                let node: Node | null | undefined = target
                while (node) {
                    const group = this.nodeGroup.get(node.id)
                    if (group && (!group.wrapped.state.expanded || !group.wrapped.state.groupFullSize)) {
                        group.wrapped.state.expanded = true
                        group.wrapped.state.groupFullSize = true
                        changed = true
                    }
                    node = node.parent
                }
            })
            if (!changed) break
        }
    }

    private topologyFocusTargetExists(focusedNodeID: string): boolean {
        return this.nodes.has(focusedNodeID)
            || this.groups.has(focusedNodeID)
            || this.d3nodes?.has(focusedNodeID)
    }

    private renderedFocusNode(focusedNodeID: string): D3Node | undefined {
        const rendered = this.d3nodes?.get(focusedNodeID)
        if (rendered) return rendered

        // A real resource can temporarily be represented by its collapsed
        // group. Keep the original focused resource identity while applying
        // the focus to its current visual representative.
        if (this.nodes.has(focusedNodeID)) {
            return this.d3nodes?.get(this.visibleNodeIDForID(focusedNodeID))
        }
        return undefined
    }

    private refreshTopologyNodeFocus() {
        const focus = this.topologyNodeFocus
        if (!focus) return

        if (!this.topologyFocusTargetExists(focus.focusedNodeID)) {
            // A SyncReply rebuilds the topology in two steps: reset first,
            // then repopulate nodes and edges. The empty intermediate render
            // must not be mistaken for deletion of the focused resource.
            if (this.topologySyncInProgress) return
            this.clearTopologyNodeFocus()
            return
        }

        const rendered = this.renderedFocusNode(focus.focusedNodeID)
        if (!rendered) {
            // Preserve the UI state while a still-existing target is outside
            // the current rendered expansion/filter. No stale DOM classes are
            // used as the source of truth.
            return
        }

        if (focus.mode === 'problem-navigation') {
            const node = this.nodes.get(focus.focusedNodeID)
            if (node) {
                const next = { ...focus, ...this.problemNavigationFocus(node), focusedNodeName: this.displayedNodeName(node) }
                this.topologyNodeFocus = next
                // Graph rendering is imperative; refresh the React summary
                // only when its content changed, without adding a polling loop.
                if (focus.focusedNodeName !== next.focusedNodeName || JSON.stringify(focus.problemContext) !== JSON.stringify(next.problemContext)) this.forceUpdate()
            }
        } else if (focus.mode === 'connections') {
            const current = this.connectionFocus(rendered, [], focus.connectionScope || 'direct', focus.focusedNodeID)
            this.topologyNodeFocus = { ...focus, ...current, focusedNodeName: this.displayedNodeName(this.nodes.get(focus.focusedNodeID) || rendered.data.wrapped) }
            if (focus.canonicalNodeIDs?.size !== current.canonicalNodeIDs.size || focus.hiddenNodeCount !== current.hiddenNodeCount || focus.truncated !== current.truncated) this.forceUpdate()
        } else if (focus.mode === 'problems') {
            if (this.problemPathResourceIDs(rendered.data.wrapped).size === 0) {
                this.topologyNodeFocus = null
                this.forceUpdate()
                return
            }
            this.topologyNodeFocus = {
                ...focus,
                ...this.problemPathFocus(rendered)
            }
        }
    }

    private clearTopologyNodeFocus(notify = true) {
        const hadFocus = !!this.topologyNodeFocus
        const hadProblemFocus = this.topologyNodeFocus?.mode === 'problem-navigation'
        this.topologyNodeFocus = null
        this.applyTopologyNodeFocus()
        if (hadFocus) this.forceUpdate()
        if (hadProblemFocus && notify) this.props.onProblemFocusCleared?.()
    }

    private toggleTopologyNodeFocus(
        mode: TopologyFocusMode,
        d: D3Node,
        nodeIDs: Set<string>,
        relationLinkIDs = new Set<string>(),
        visibleRelationLinkIDs = new Set<string>(),
        hierarchyLinkKeys = new Set<string>()
    ) {
        if (this.topologyNodeFocus?.mode === mode && this.topologyNodeFocus.focusedNodeID === d.data.id) {
            this.clearTopologyNodeFocus()
            return
        }

        if (mode === 'connections') {
            // Selecting first opens the detail panel and can also reveal the
            // focused member of a collapsed group. Recalculate from the final
            // rendered anchor so node and edge focus use that same selection.
            this.selectNode(d.data.id, true)
            const rendered = this.renderedFocusNode(d.data.id)
            if (rendered) {
                const current = this.connectionFocus(rendered)
                nodeIDs = current.nodeIDs
                relationLinkIDs = current.relationLinkIDs
                visibleRelationLinkIDs = current.visibleRelationLinkIDs
                hierarchyLinkKeys = current.hierarchyLinkKeys
                d = rendered
            }
        }
        this.topologyNodeFocus = {
            mode,
            focusedNodeID: d.data.id,
            focusedNodeName: this.displayedNodeName(d.data.wrapped),
            nodeIDs,
            relationLinkIDs,
            visibleRelationLinkIDs,
            hierarchyLinkKeys,
            ...(mode === 'connections' ? { connectionScope: 'direct' as ConnectionScope, ...this.connectionFocus(d) } : {})
        }
        this.applyTopologyNodeFocus()
        this.forceUpdate()
    }

    private applyTopologyNodeFocus() {
        const storedFocus = this.topologyNodeFocus
        const focus = storedFocus && this.renderedFocusNode(storedFocus.focusedNodeID)
            ? storedFocus
            : null
        const focused = (id?: string) => !focus || (!!id && focus.nodeIDs.has(id))
        const problemNavigation = focus?.mode === 'problem-navigation' ? focus : undefined
        this.g?.classed('is-problem-navigation', !!problemNavigation)
        const problemState = (d: D3Node) => problemNavigation && focused(d?.data?.id)
            ? problemNavigation.problemStates?.get(d?.data?.wrapped?.id) : undefined
        this.gNodes?.selectAll('g.node')
            .classed('topology-focus-dim', (d: D3Node) => !focused(d?.data?.id))
            .classed('topology-focus-hit', (d: D3Node) => !!focus && focused(d?.data?.id))
            .classed('problem-navigation-anchor', (d: D3Node) => !!problemNavigation && d?.data?.wrapped?.id === problemNavigation.focusedNodeID)
            .classed('problem-navigation-problem', (d: D3Node) => problemState(d) === 'problem')
            .classed('problem-navigation-attention', (d: D3Node) => problemState(d) === 'attention')
            .classed('problem-navigation-unavailable', (d: D3Node) => problemState(d) === 'unavailable')
        this.gHieraLinks?.selectAll('path.hiera-link')
            .classed('topology-focus-dim', (link: any) => {
                if (!focus) return false
                const key = this.hierarchyLinkKey(link?.source?.data?.id, link?.target?.data?.id)
                return !focus.hierarchyLinkKeys.has(key)
            })
            .classed('topology-focus-hit', (link: any) => {
                if (!focus) return false
                const key = this.hierarchyLinkKey(link?.source?.data?.id, link?.target?.data?.id)
                return focus.hierarchyLinkKeys.has(key)
            })

        const linkFocused = (link: Link) => {
            if (!focus) return true
            return focus.relationLinkIDs.has(link.id)
        }
        this.gLinks?.selectAll('path.link')
            .classed('topology-focus-dim', (link: Link) => !!focus
                && (focus.mode !== 'connections' || focus.visibleRelationLinkIDs.has(link.id))
                && !linkFocused(link))
            .classed('topology-focus-hit', (link: Link) => !!focus && linkFocused(link))
        this.gLinkWraps?.selectAll('path.link-wrap')
            .classed('topology-focus-dim', (link: Link) => !!focus
                && (focus.mode !== 'connections' || focus.visibleRelationLinkIDs.has(link.id))
                && !linkFocused(link))
        this.gLinkOverlays?.selectAll('path.link-overlay')
            .classed('topology-focus-dim', (link: Link) => !!focus
                && (focus.mode !== 'connections' || focus.visibleRelationLinkIDs.has(link.id))
                && !linkFocused(link))
        this.gLinkLabels?.selectAll('g.link-label')
            .classed('topology-focus-dim', (link: Link) => !!focus
                && (focus.mode !== 'connections' || focus.visibleRelationLinkIDs.has(link.id))
                && !linkFocused(link))
        this.applyMoldNetworkFocus()
    }

    private applyMoldNetworkFocus() {
        const index = getMoldNetworkIndex(this.props.vmNetworkMap, this.props.vmDetailMap)
        const networkID = this.props.moldNetworkFocusID?.toLowerCase()
        const active = !!networkID && this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const hitNodes = new Set<string>(), hitLinks = new Set<string>()
        const seeds = new Set<string>(), excluded = new Set<string>()
        const matchedVMs: Node[] = [], matchedNICVMs = new Set<string>()
        const visible = (node: Node) => this.closestVisibleNodeID(node)
        if (active) {
            this.nodes.forEach(node => {
                if (String(node.data?.Manager).toLowerCase() === 'k8s') return
                const vm = String(node.data?.Type).toLowerCase() === 'libvirt'
                const nic = matchMoldNIC(node, index)
                const belongs = vm ? moldVMNetworks(node, index).some(item => item.networkId?.toLowerCase() === networkID)
                    : nic?.networkId?.toLowerCase() === networkID
                if (belongs) {
                    hitNodes.add(visible(node))
                    if (vm) matchedVMs.push(node)
                    else { seeds.add(visible(node)); if (nic?.vmUuid) matchedNICVMs.add(nic.vmUuid) }
                } else if (vm || nic || ['tun', 'tuntap'].includes(String(node.data?.Type).toLowerCase()) || node.data?.Libvirt) excluded.add(node.id)
            })
            matchedVMs.forEach(node => {
                if (!matchedNICVMs.has(moldVMUUID(node, index))) seeds.add(visible(node))
            })
            const edges: TopologyRankedRelationEdge[] = []
            this.links.forEach(link => {
                if (excluded.has(link.source.id) || excluded.has(link.target.id) || link.data?.KubernetesPlacementLink) return
                const sourceID = visible(link.source), targetID = visible(link.target)
                const source = this.d3nodes.get(sourceID), target = this.d3nodes.get(targetID)
                if (!source || !target || sourceID === targetID) return
                edges.push({ id: link.id, sourceID, targetID, sourceLevel: source.y, targetLevel: target.y })
            })
            this.gHieraLinks?.selectAll('path.hiera-link').each((link: any) => {
                const source = link.source, target = link.target
                if (!source || !target || excluded.has(source.data.wrapped.id) || excluded.has(target.data.wrapped.id)) return
                edges.push({ id: 'hierarchy:' + this.hierarchyLinkKey(source.data.id, target.data.id),
                    sourceID: source.data.id, targetID: target.data.id, sourceLevel: source.y, targetLevel: target.y })
            })
            seeds.forEach(seed => {
                const route = topologyNetworkRootPathClosure(seed, edges)
                route.nodeIDs.forEach(id => hitNodes.add(id)); route.linkIDs.forEach(id => hitLinks.add(id))
            })
        }
        this.gNodes?.selectAll('g.node')
            .classed('mold-network-hit', (node: D3Node) => active && hitNodes.has(node.data.id))
            .classed('mold-network-dim', (node: D3Node) => active && !hitNodes.has(node.data.id))
        this.gHieraLinks?.selectAll('path.hiera-link')
            .classed('mold-network-hit', (link: any) => active && hitLinks.has('hierarchy:' + this.hierarchyLinkKey(link.source.data.id, link.target.data.id)))
            .classed('mold-network-dim', (link: any) => active && !hitLinks.has('hierarchy:' + this.hierarchyLinkKey(link.source.data.id, link.target.data.id)))
        ;[this.gLinks, this.gLinkOverlays, this.gLinkLabels, this.gLinkWraps].forEach(layer => layer?.selectAll('path.link, path.link-overlay, g.link-label, path.link-wrap')
            .classed('mold-network-hit', (link: Link) => active && hitLinks.has(link.id))
            .classed('mold-network-dim', (link: Link) => active && !hitLinks.has(link.id)))
    }

    private contextMenuItems(d: D3Node): TopologyContextMenuAction[] {
        const node = d.data.wrapped
        const hasChildren = this.hierarchyChildrenAvailable(d)
        const hasProblemPath = this.isKubernetesProblemPathTarget(node)
            && this.problemPathResourceIDs(node).size > 0
        const isExpanded = !!node.state.expanded
        const problemFocusActive = this.topologyNodeFocus?.mode === 'problems'
            && this.topologyNodeFocus.focusedNodeID === d.data.id
        const connectionFocus = this.connectionFocus(d)
        const items: TopologyContextMenuAction[] = [
            { key: 'detail', text: '상세 보기', section: 'navigation', callback: () => this.props.onNodeClicked(node) },
            { key: 'center', text: '화면 중앙으로 이동', section: 'navigation', callback: () => this.centerNode(node) }
        ]
        if (this.nodes.has(node.id) && !node.data?.IsTopologyGroup) {
            items.push({ key: 'explore', text: '주변 관계 탐색', section: 'navigation', callback: () => { this.openRelationshipExplorer(node.id) } })
            const connectionFocusActive = this.topologyNodeFocus?.mode === 'connections'
                && this.topologyNodeFocus.focusedNodeID === d.data.id
            items.push({
                key: 'connections',
                text: connectionFocusActive ? '연결 관계 강조 해제' : '연결 관계 강조',
                section: 'navigation',
                callback: () => this.toggleTopologyNodeFocus(
                    'connections',
                    d,
                    connectionFocus.nodeIDs,
                    connectionFocus.relationLinkIDs,
                    connectionFocus.visibleRelationLinkIDs,
                    connectionFocus.hierarchyLinkKeys)
            })
        }
        items.push({ key: 'copy', text: '이름 복사', section: 'navigation', callback: () => this.copyNodeName(node) })
        if (hasChildren) {
            items.push({
                key: isExpanded ? 'collapse' : 'expand',
                text: isExpanded ? '하위 자원 접기' : '하위 자원 펼치기',
                section: 'topology',
                callback: () => this.expand(node)
            })
        }
        if (hasProblemPath) {
            items.push({
                key: 'problems',
                text: problemFocusActive ? '이상 경로 보기 해제' : '이상 경로 보기',
                section: 'topology',
                callback: () => this.toggleProblemPathFocus(d)
            })
        }
        return items
    }

    private showNodeContextMenu(d: D3Node) {
        if (!this.svgDiv) {
            return
        }

        // hide previous
        this.hideNodeContextMenu()

        const actions = this.contextMenuItems(d)
        const clientX = event.clientX
        const clientY = event.clientY
        const root = document.createElement('div')
        root.className = 'netdive-resource-context-menu-portal'
        root.style.left = `${clientX}px`
        root.style.top = `${clientY}px`
        document.body.appendChild(root)
        this.topologyContextMenuRoot = root

        this.reactRoots.render(<TopologyContextMenu
            nodeName={this.displayedNodeName(d.data.wrapped)}
            actions={actions}
            onAction={(action) => {
                this.hideNodeContextMenu()
                action.callback()
            }} />, root, () => {
                const bounds = root.getBoundingClientRect()
                const inset = 8
                const left = Math.max(inset, Math.min(clientX, window.innerWidth - bounds.width - inset))
                const top = Math.max(inset, Math.min(clientY, window.innerHeight - bounds.height - inset))
                root.style.left = `${left}px`
                root.style.top = `${top}px`
            })
        window.setTimeout(() => document.addEventListener('mousedown', this.onContextMenuOutsideMouseDown, true), 0)
    }

    private onContextMenuOutsideMouseDown = (mouseEvent: MouseEvent) => {
        if (this.topologyContextMenuRoot?.contains(mouseEvent.target as globalThis.Node)) return
        this.hideNodeContextMenu()
    }

    private hideNodeContextMenu() {
        document.removeEventListener('mousedown', this.onContextMenuOutsideMouseDown, true)
        if (!this.topologyContextMenuRoot) return
        this.reactRoots.unmount(this.topologyContextMenuRoot)
        this.topologyContextMenuRoot.remove()
        this.topologyContextMenuRoot = null
    }

    private nodeClicked(d: D3Node) {
        this.branchViewportAnchor = undefined
        event?.stopPropagation()
        this.hoverPreview?.hide()
        // Selection must never be followed by an older scene Fit, in either layer.
        this.cancelScheduledZoomFit()
        this.svg.interrupt()
        this.clearRaisedLinkLabel()
        this.hideNodeContextMenu()

        if (this.props.onNodeClicked) {
            this.props.onNodeClicked(d.data.wrapped)
        }
    }

    private nodeDoubleClicked(d: D3Node) {
        event.stopPropagation()

        if (this.props.onNodeDblClicked) {
            this.props.onNodeDblClicked(d.data.wrapped)
        }
    }

    private neighborLinks(node: NodeWrapper, links: Array<Link>): Array<Link> {
        var neighbors = new Array<Link>()

        for (let link of links) {
            if (link.source.id === node.wrapped.id || link.target.id === node.wrapped.id) {
                neighbors.push(link)
            }
        }

        return neighbors
    }

    private showNode(node: Node) {
        const directGroup = this.nodeGroup.get(node.id)
        if (directGroup) {
            directGroup.wrapped.state.expanded = true
            this.pinnedContainerMiniNodeID = node.id
            this.renderTree()
            const groupNode = this.d3nodes.get(directGroup.id)
            if (groupNode) {
                this.moveTo(groupNode.x, groupNode.y)
            }
            this.syncContainerMiniCardActiveClass()
            this.syncContainerMiniLinkVisibility()
            return
        }

        // find next node to expand, can be either a parent of a group
        const nextId = () => {
            var id = "", gid = "", parent: Node | null = node
            while (parent) {
                var group = this.nodeGroup.get(parent.id)
                if (group && !group.wrapped.state.expanded) {
                    gid = group.id
                }
                if (!parent.state.expanded) {
                    id = parent.id
                }
                parent = parent.parent
            }

            return gid ? gid : id
        }

        var id = nextId()
        while (id) {
            var d = this.d3nodes.get(id)
            if (d) {
                this.expand(d.data.wrapped)
            } else {
                // part of a group then slide to the offset
                var group = this.nodeGroup.get(id)
                if (group) {
                    let offset = group.wrapped.children.findIndex(child => child.id === id)
                    if (offset >= 0) {
                        const configuredGroupSize = this.props.groupSize
                        let size = typeof configuredGroupSize === 'function' ? configuredGroupSize(group.wrapped.children[0] || group.wrapped) : configuredGroupSize || defaultGroupSize
                        if (offset + size > group.wrapped.children.length) {
                            offset = group.wrapped.children.length - size
                        }
                    }
                    group.wrapped.state.groupOffset = offset

                    this.renderTree()
                } else {
                    break
                }
            }
            id = nextId()
        }
    }

    private moveTo(x: number, y: number) {
        this.branchViewportAnchor = undefined
        this.cancelScheduledZoomFit()
        const scale = topologyAutoFitMaxScale
        var viewSize = this.viewSize()

        var t = zoomIdentity
            .translate(viewSize.width / 2 - scale * x, viewSize.height / 2 - scale * y)
            .scale(scale)
        this.svg
            .transition()
            .duration(800)
            .call(this.zoom.transform, t)
    }

    centerLink(link: Link) {
        var el = select("#link-" + link.id).node()
        var bb = el.getBBox()

        var x = bb.x + (bb.width / 2), y = bb.y + (bb.height / 2)
        this.moveTo(x, y)
    }

    centerNode(node: Node) {
        this.branchViewportAnchor = undefined
        this.cancelScheduledZoomFit()
        if (!node) {
            return
        }
        const visibleID = this.visibleNodeIDForID(node.id)
        const d = this.d3nodes.get(visibleID) || this.d3nodes.get(node.id)
        if (!d) {
            return
        }
        const current = (this.svg.node() as any)?.__zoom || zoomIdentity
        const scale = Math.max(0.02, Math.min(1.5, current.k || 1))
        const viewSize = this.viewSize()
        const transform = zoomIdentity
            .translate(viewSize.width / 2 - scale * d.x, viewSize.height / 2 - scale * d.y)
            .scale(scale)
        this.svg.transition().duration(this.startup?.loading ? 0 : animDuration).call(this.zoom.transform, transform)
    }

    clearInfrastructureFocus() {
        if (!this.gNodes || !this.gLinks || !this.gLinkOverlays || !this.gLinkLabels) {
            return
        }
        this.gNodes.selectAll("g.node")
            .classed("infra-focus-dim", false)
            .classed("infra-focus-hit", false)
        this.gLinks.selectAll("path.link")
            .classed("infra-focus-dim", false)
            .classed("infra-focus-hit", false)
        this.gLinkOverlays.selectAll("path.link-overlay")
            .classed("infra-focus-dim", false)
            .classed("infra-focus-hit", false)
            .style("opacity", (d: Link) => {
                const displayOpacity = this.linkDisplayOpacity(d)
                if (displayOpacity === 0) {
                    return 0
                }
                return d.state.selected || this.isLinkNodeSelected(d) || this.isActiveContainerMiniLink(d) ? 1 : 0
            })
        this.gLinkLabels.selectAll("g.link-label")
            .classed("infra-focus-dim", false)
            .classed("infra-focus-hit", false)
            .style("opacity", (d: Link) => this.linkLabelOpacity(d))
    }

    /**
     * 현재 렌더링된 인프라 근거만 강조합니다.
     *
     * 중요: 이 메서드는 레이어 태그, 펼침 상태, 그룹 상태, 노드 집합을
     * 변경하지 않습니다. 위험/복원력 근거를 보기 위해 Kubernetes 실행
     * 계층(Pod/Workload/Namespace)을 인프라 레이어에 주입하지 않도록
     * 일반 focusInfrastructureNodes 경로와 의도적으로 분리합니다.
     */
    focusExistingKubernetesInfrastructureEvidence(nodeIDs: string[]) {
        this.clearInfrastructureFocus()

        const allowedTargetIDs = filterKubernetesInfrastructureEvidenceIDs(
            nodeIDs,
            id => this.nodes.get(id)?.data
        )
        if (allowedTargetIDs.length === 0) return

        const visibleNodeIDs = new Set<string>()
        this.gNodes.selectAll<SVGGElement, D3Node>("g.node").each((d: D3Node) => {
            const id = d?.data?.wrapped?.id
            const data = d?.data?.wrapped?.data
            if (id && isKubernetesInfrastructureEvidenceData(data)) {
                visibleNodeIDs.add(id)
            }
        })

        const visibleTargetIDs = new Set<string>()
        allowedTargetIDs.forEach(id => {
            if (visibleNodeIDs.has(id)) {
                visibleTargetIDs.add(id)
                return
            }
            const visibleID = this.visibleNodeIDForID(id)
            if (visibleNodeIDs.has(visibleID)) {
                visibleTargetIDs.add(visibleID)
            }
        })
        if (visibleTargetIDs.size === 0) return

        const renderedLinks = new Array<Link>()
        const renderedLinkEndpoints = new Map<string, { sourceID: string, targetID: string }>()
        this.gLinks.selectAll<SVGPathElement, Link>("path.link").each((link: Link) => {
            if (!link) return
            const sourceID = link.source?.id
            const targetID = link.target?.id
            if (!sourceID || !targetID) return
            if (!isKubernetesInfrastructureEvidenceData(link.source?.data)
                || !isKubernetesInfrastructureEvidenceData(link.target?.data)) return
            const visibleSourceID = visibleNodeIDs.has(sourceID) ? sourceID : this.visibleNodeIDForID(sourceID)
            const visibleTargetID = visibleNodeIDs.has(targetID) ? targetID : this.visibleNodeIDForID(targetID)
            if (!visibleNodeIDs.has(visibleSourceID) || !visibleNodeIDs.has(visibleTargetID)) return
            if (visibleSourceID === visibleTargetID) return
            renderedLinks.push(link)
            renderedLinkEndpoints.set(link.id, {
                sourceID: visibleSourceID,
                targetID: visibleTargetID
            })
        })

        const adjacency = new Map<string, Array<{ id: string, linkID: string }>>()
        const appendNeighbor = (sourceID: string, targetID: string, linkID: string) => {
            const neighbors = adjacency.get(sourceID) || []
            neighbors.push({ id: targetID, linkID })
            adjacency.set(sourceID, neighbors)
        }
        renderedLinks.forEach(link => {
            const endpoints = renderedLinkEndpoints.get(link.id)
            if (!endpoints) return
            appendNeighbor(endpoints.sourceID, endpoints.targetID, link.id)
            appendNeighbor(endpoints.targetID, endpoints.sourceID, link.id)
        })

        const hitNodeIDs = new Set<string>(visibleTargetIDs)
        const hitLinkIDs = new Set<string>()
        const targets = Array.from(visibleTargetIDs)

        // 근거 대상 사이의 현재 보이는 최단 경로만 포함합니다. 숨겨진
        // 노드를 펼치거나 새 노드를 생성하지 않습니다.
        for (let index = 1; index < targets.length; index += 1) {
            const start = targets[index]
            const goals = new Set(targets.slice(0, index))
            const queue = [start]
            const visited = new Set<string>([start])
            const previous = new Map<string, { id: string, linkID: string }>()
            let reached = ''

            while (queue.length && !reached) {
                const current = queue.shift() as string
                for (const neighbor of adjacency.get(current) || []) {
                    if (visited.has(neighbor.id)) continue
                    visited.add(neighbor.id)
                    previous.set(neighbor.id, { id: current, linkID: neighbor.linkID })
                    if (goals.has(neighbor.id)) {
                        reached = neighbor.id
                        break
                    }
                    queue.push(neighbor.id)
                }
            }

            if (!reached) continue
            let cursor = reached
            hitNodeIDs.add(cursor)
            while (cursor !== start) {
                const step = previous.get(cursor)
                if (!step) break
                hitLinkIDs.add(step.linkID)
                hitNodeIDs.add(step.id)
                cursor = step.id
            }
        }

        this.gNodes.selectAll<SVGGElement, D3Node>("g.node")
            .classed("infra-focus-hit", (d: D3Node) => hitNodeIDs.has(d?.data?.wrapped?.id))
            .classed("infra-focus-dim", (d: D3Node) => !hitNodeIDs.has(d?.data?.wrapped?.id))
        this.gLinks.selectAll<SVGPathElement, Link>("path.link")
            .classed("infra-focus-hit", (d: Link) => hitLinkIDs.has(d.id))
            .classed("infra-focus-dim", (d: Link) => !hitLinkIDs.has(d.id))
        this.gLinkOverlays.selectAll<SVGPathElement, Link>("path.link-overlay")
            .classed("infra-focus-hit", (d: Link) => hitLinkIDs.has(d.id))
            .classed("infra-focus-dim", (d: Link) => !hitLinkIDs.has(d.id))
            .style("opacity", (d: Link) => hitLinkIDs.has(d.id) ? 1 : 0)
        this.gLinkLabels.selectAll<SVGGElement, Link>("g.link-label")
            .classed("infra-focus-hit", (d: Link) => hitLinkIDs.has(d.id))
            .classed("infra-focus-dim", (d: Link) => !hitLinkIDs.has(d.id))
            .style("opacity", (d: Link) => hitLinkIDs.has(d.id) ? 1 : 0)
    }

    focusInfrastructureNodes(nodeIDs: string[], anchorNodeID?: string, revealTargets: boolean = false, fitViewport: boolean = true) {
        if (this.relationshipExplorer && nodeIDs.length) {
            this.openRelationshipExplorer(anchorNodeID || nodeIDs[0]); return
        }
        this.clearInfrastructureFocus()
        this.unpinNodes()
        const targets = new Set(nodeIDs)
        if (targets.size === 0) {
            this.zoomFitAfterRender()
            return
        }

        const visibleTargetIDs = new Set<string>()
        const groupsToExpand = new Map<string, NodeWrapper>()
        let expandedContainerGroup = false
        const batchFocus = targets.size > 1
        if (batchFocus) {
            this.pinnedContainerMiniNodeID = ""
            this.expandedContainerMiniNodeIDs.clear()
        }
        if (anchorNodeID) {
            const anchorNode = this.nodes.get(anchorNodeID)
            if (anchorNode && !anchorNode.state.expanded) {
                this.showNode(anchorNode)
            }
        }
        if (revealTargets) {
            targets.forEach((id) => {
                let node: Node | null | undefined = this.nodes.get(id)
                while (node) {
                    node.state.expanded = true
                    node = node.parent
                }
            })

            // A target can be hidden behind multiple automatically generated
            // groups (for example Namespace group -> Service group). Groups at
            // the next depth do not exist until their parent group is rendered,
            // so reveal the target path one level at a time.
            const maxRevealPasses = 12
            for (let pass = 0; pass < maxRevealPasses; pass += 1) {
                this.renderTree()
                let expandedTargetPathGroup = false

                targets.forEach((id) => {
                    let node: Node | null | undefined = this.nodes.get(id)
                    while (node) {
                        const group = this.nodeGroup.get(node.id)
                        if (group && (!group.wrapped.state.expanded || !group.wrapped.state.groupFullSize)) {
                            group.wrapped.state.expanded = true
                            group.wrapped.state.groupFullSize = true
                            expandedTargetPathGroup = true
                        }
                        node = node.parent
                    }
                })

                if (!expandedTargetPathGroup) {
                    break
                }
            }
        }
        targets.forEach((id) => {
            const node = this.nodes.get(id)
            if (node) {
                const group = this.nodeGroup.get(id)
                if (group) {
                    groupsToExpand.set(group.id, group)
                    visibleTargetIDs.add(revealTargets ? id : group.id)
                    if (targets.size === 1) {
                        this.pinnedContainerMiniNodeID = id
                    }
                } else {
                    const visibleID = this.visibleNodeIDForID(id)
                    visibleTargetIDs.add(this.d3nodes.get(visibleID) ? visibleID : this.closestVisibleNodeID(node))
                    if (!batchFocus) {
                        this.showNode(node)
                    }
                }
            }
        })

        groupsToExpand.forEach((group) => {
            group.wrapped.state.expanded = true
            if (revealTargets) {
                group.wrapped.state.groupFullSize = true
            }
            expandedContainerGroup = true
        })

        if (expandedContainerGroup || this.pinnedContainerMiniNodeID || this.expandedContainerMiniNodeIDs.size > 0) {
            this.renderTree()
        }

        visibleTargetIDs.forEach((id) => {
            select("#node-pinned-" + id).style("opacity", 1)
        })

        const visibleTargets = Array.from(visibleTargetIDs)
        if (fitViewport) {
            const bounds = this.infrastructureLayerBounds(visibleTargets) || this.focusBounds(visibleTargets)
            if (bounds) this.fitBounds(bounds)
        }
        if (this.pinnedContainerMiniNodeID || this.expandedContainerMiniNodeIDs.size > 0) {
            this.syncContainerMiniCardActiveClass()
            this.syncContainerMiniLinkVisibility()
        }
    }

    /**
     * Navigation contract shared by infrastructure connected-resource cards.
     * A single resource (or an explicit list row) reveals and selects the real
     * node. A multi-resource summary selects its existing type group when all
     * targets belong to the same rendered group; otherwise it keeps the
     * established multi-target fit behavior without changing grouping rules.
     */
    navigateConnectedResources(nodeIDs: string[], anchorNodeID?: string, individual: boolean = false) {
        const uniqueNodeIDs = Array.from(new Set(nodeIDs)).filter(id => this.nodes.has(id))
        if (uniqueNodeIDs.length === 0) return

        if (individual || uniqueNodeIDs.length === 1) {
            const targetID = uniqueNodeIDs[0]
            const target = this.nodes.get(targetID)
            if (!target) return

            // Selection makes an explicitly requested current Pod visible even
            // if its collected owner chain is incomplete. Reveal afterwards so
            // bounds and centering are calculated from the actual Pod card.
            this.selectNode(targetID, true)
            this.focusInfrastructureNodes([targetID], anchorNodeID, true)
            this.centerNode(target)
            return
        }

        const resolveCommonGroup = (): NodeWrapper | undefined => {
            const targetGroups = uniqueNodeIDs
                .map(id => this.nodeGroup.get(id))
                .filter((group): group is NodeWrapper => !!group)
            return targetGroups.length === uniqueNodeIDs.length
                && targetGroups.every(group => group.id === targetGroups[0].id)
                ? targetGroups[0]
                : undefined
        }
        let commonGroup = resolveCommonGroup()

        // A collapsed common parent can prevent its existing child type group
        // from being materialized in nodeGroup. Reveal only that ancestor path,
        // render once, and resolve the same group again.
        if (!commonGroup) {
            const targetNodes = uniqueNodeIDs
                .map(id => this.nodes.get(id))
                .filter((node): node is Node => !!node)
            const commonParent = targetNodes.length === uniqueNodeIDs.length
                && targetNodes[0].parent
                && targetNodes.every(node => node.parent?.id === targetNodes[0].parent?.id)
                ? targetNodes[0].parent
                : undefined
            if (commonParent) {
                let ancestor: Node | null | undefined = commonParent
                while (ancestor) {
                    ancestor.state.expanded = true
                    ancestor = ancestor.parent
                }
                this.renderTree()
                commonGroup = resolveCommonGroup()
            }
        }

        if (commonGroup) {
            // Reveal only the existing ancestor path. The resource-type group
            // itself remains collapsed and therefore stays the navigation
            // target; no new grouping or unrelated expansion is introduced.
            let ancestor = commonGroup.parent
            while (ancestor && ancestor.wrapped !== this.root) {
                ancestor.wrapped.state.expanded = true
                ancestor = ancestor.parent
            }
            this.renderTree()
            this.selectNode(commonGroup.id, true)
            this.centerNode(commonGroup.wrapped)
            return
        }

        this.focusInfrastructureNodes(uniqueNodeIDs, anchorNodeID)
    }

    private infrastructureLayerBounds(nodeIDs: string[]): DOMRect | null {
        const d3nodes = new Array<D3Node>()
        const weights = new Set<number>()
        nodeIDs.forEach((id) => {
            const node = this.nodes.get(id)
            const d3node = this.d3nodes.get(id)
            if (node) {
                weights.add(node.getWeight())
            }
            if (d3node) {
                d3nodes.push(d3node)
            }
        })

        const nodeBounds = this.nodesBB(d3nodes)
        if (!nodeBounds || weights.size === 0) {
            return null
        }

        const levelRects = this.levelRects.filter((level) => weights.has(level.weight))
        if (levelRects.length === 0) {
            return null
        }

        const y1 = Math.min(...levelRects.map((level) => level.bb.y))
        const y2 = Math.max(...levelRects.map((level) => level.bb.y + level.bb.height))
        return {
            x: nodeBounds.x,
            y: y1,
            width: nodeBounds.width,
            height: y2 - y1
        } as DOMRect
    }

    private focusBounds(nodeIDs: string[]): DOMRect | null {
        let bounds: DOMRect | null = null
        nodeIDs.forEach((id) => {
            const element = select("#node-" + id).node() as SVGGraphicsElement | null
            const d = this.d3nodes.get(id)
            if (!element) {
                return
            }
            const bb = element.getBBox()
            const nodeBounds = {
                x: (d ? d.x : 0) + bb.x,
                y: (d ? d.y : 0) + bb.y,
                width: bb.width,
                height: bb.height
            } as DOMRect
            if (!bounds) {
                bounds = nodeBounds
                return
            }
            const x1 = Math.min(bounds.x, nodeBounds.x)
            const y1 = Math.min(bounds.y, nodeBounds.y)
            const x2 = Math.max(bounds.x + bounds.width, nodeBounds.x + nodeBounds.width)
            const y2 = Math.max(bounds.y + bounds.height, nodeBounds.y + nodeBounds.height)
            bounds = { x: x1, y: y1, width: x2 - x1, height: y2 - y1 } as DOMRect
        })
        return bounds
    }

    private fitBounds(bounds: DOMRect) {
        var viewSize = this.viewSize()
        var padding = 160
        var width = bounds.width + padding, height = bounds.height + padding
        if (width === 0 || height === 0) {
            return
        }
        var midX = bounds.x + bounds.width / 2, midY = bounds.y + bounds.height / 2
        const usableWidth = Math.max(320, viewSize.width - topologyLevelLabelSafeInset)
        var scale = 0.72 / Math.max(width / usableWidth, height / viewSize.height)
        if (scale > topologyAutoFitMaxScale) {
            scale = topologyAutoFitMaxScale
        }
        if (scale < topologyAutoFitMinScale) {
            scale = topologyAutoFitMinScale
        }

        this.absTransformX = topologyLevelLabelSafeInset + usableWidth / 2 - midX * scale
        this.absTransformY = viewSize.height / 2 - midY * scale

        var t = zoomIdentity
            .translate(this.absTransformX, this.absTransformY)
            .scale(scale)
        this.svg
            .transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .call(this.zoom.transform, t)
    }

    pinNode(node: Node, active) {
        if (active) {
            this.showNode(node)
        }

        var d = this.d3nodes.get(node.id)
        if (!d) {
            return
        }

        select("#node-pinned-" + node.id)
            .style("opacity", active ? 1 : 0)

        if (!active) {
            return
        }

        this.moveTo(d.x, d.y)
    }

    unpinNodes() {
        selectAll("g.node-pinned").style("opacity", 0)
    }

    private isLinkNodeSelected(link: Link): boolean {
        const originalSource = this.nodes.get(this.linkOriginalSourceID(link))
        const originalTarget = this.nodes.get(this.linkOriginalTargetID(link))

        // visibleLinks() can replace a grouped endpoint with its visible group
        // node. Keep the original endpoint selection in the decision so a
        // selected switch port or host still reveals its physical links.
        return link.source.state.selected || link.target.state.selected ||
            !!originalSource?.state.selected || !!originalTarget?.state.selected
    }

    private activeContainerNodeID(): string {
        return this.pinnedContainerMiniNodeID
    }

    private activeContainerMiniNodeIDs(): Set<string> {
        const ids = new Set<string>()
        this.expandedContainerMiniNodeIDs.forEach(id => ids.add(id))
        const pinned = this.activeContainerNodeID()
        if (pinned) {
            ids.add(pinned)
        }
        return ids
    }

    private activeContainerLinkNodeIDs(): Set<string> {
        const ids = this.activeContainerMiniNodeIDs()
        const miniIDs = Array.from(ids)
        miniIDs.forEach(id => {
            const node = this.nodes.get(id)
            if (!node) {
                return
            }
            this.vmNetworkDrilldownNodes(node).forEach(network => ids.add(network.id))
        })
        return ids
    }

    private linkOriginalSourceID(link: Link): string {
        return link.data?.__sourceNodeID || link.source.id
    }

    private linkOriginalTargetID(link: Link): string {
        return link.data?.__targetNodeID || link.target.id
    }

    private isContainerProxyLink(link: Link): boolean {
        return this.linkOriginalSourceID(link) !== link.source.id || this.linkOriginalTargetID(link) !== link.target.id
    }

    private linkHitPointerEvents(link: Link, label = false): 'auto' | 'none' {
        // Prepared but hidden proxy paths must not intercept canvas clicks.
        return this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.isContainerProxyLink(link)
            && (label ? this.linkLabelOpacity(link) : this.linkDisplayOpacity(link)) === 0 ? 'none' : 'auto'
    }

    private isActiveContainerMiniLink(link: Link): boolean {
        const activeIDs = this.activeContainerLinkNodeIDs()
        if (activeIDs.size === 0) {
            return false
        }
        return activeIDs.has(this.linkOriginalSourceID(link)) ||
            activeIDs.has(this.linkOriginalTargetID(link)) ||
            activeIDs.has(link.source.id) ||
            activeIDs.has(link.target.id)
    }

    private isVmNetworkDrilldownNode(node: Node): boolean {
        const data = node.data || {}
        const type = String(data.Type || "").toLowerCase()
        const driver = String(data.Driver || "").toLowerCase()
        const name = String(data.Name || data.IfName || data.Interface || "").toLowerCase()
        if (isTopologyInterfaceData(data)) {
            return true
        }
        if (/^vnet\d+/.test(name)) {
            return true
        }
        return ["tun", "tap", "tuntap", "interface", "veth", "device", "bridge", "ovsbridge", "openvswitch", "port"].includes(type) ||
            ["tun", "tap", "tuntap", "device", "bridge"].includes(driver)
    }

    private vmNetworkDrilldownNodes(vm: Node): Node[] {
        const nodes = new Array<Node>()
        const seen = new Set<string>()
        const add = (node?: Node) => {
            if (!node || node.id === vm.id || seen.has(node.id) || !this.isVmNetworkDrilldownNode(node)) {
                return
            }
            seen.add(node.id)
            nodes.push(node)
        }

        vm.children.forEach(child => add(child))
        this.links.forEach(link => {
            if (link.source.id === vm.id) {
                add(link.target)
            }
            if (link.target.id === vm.id) {
                add(link.source)
            }
        })

        return nodes.slice(0, 8)
    }

    private groupContainerDrilldownLayout(children: any[]): GroupContainerDrilldownLayout {
        const base = groupContainerLayout(children)
        const items = base.items.map(item => ({ ...item }))
        const expandedIDs = new Set<string>()
        this.expandedContainerMiniNodeIDs.forEach(id => expandedIDs.add(id))
        if (expandedIDs.size === 0) {
            return { items, networkItems: [], height: base.height, more: base.more }
        }

        const networkWidth = groupWideMiniCardWidth
        const networkHeight = 44
        const networkGap = 8
        const maxColumns = Math.max(1, Math.floor((groupContainerWidth - groupContainerPaddingX * 2 + networkGap) / (networkWidth + networkGap)))
        const drilldownTopGap = 8
        const drilldownBottomGap = 10

        let yShift = 0
        const networkItems = new Array<GroupContainerNetworkItem>()
        const rowYs = items
            .map(item => item.y)
            .filter((value, idx, arr) => arr.indexOf(value) === idx)
            .sort((a, b) => a - b)

        rowYs.forEach(rowY => {
            const rowItems = items.filter(item => item.y === rowY)
            const rowBottom = Math.max.apply(null, rowItems.map(item => item.y + item.height))
            rowItems.forEach(item => {
                item.y += yShift
            })

            const activeRowItems = rowItems.filter(item => expandedIDs.has(item.node.id))
            let rowDrilldownHeight = 0
            activeRowItems.forEach(activeItem => {
                const networks = this.vmNetworkDrilldownNodes(activeItem.node as Node)
                if (networks.length === 0) {
                    return
                }

                const rowCount = Math.ceil(networks.length / maxColumns)
                const itemDrilldownHeight = drilldownTopGap + rowCount * networkHeight + Math.max(0, rowCount - 1) * networkGap + drilldownBottomGap
                rowDrilldownHeight = Math.max(rowDrilldownHeight, itemDrilldownHeight)

                const rowWidth = Math.min(
                    networks.length,
                    maxColumns
                ) * networkWidth + Math.max(0, Math.min(networks.length, maxColumns) - 1) * networkGap
                const maxX = groupContainerWidth - groupContainerPaddingX * 2 - rowWidth
                const preferredX = activeItem.x + activeItem.width / 2 - rowWidth / 2
                const startX = Math.max(0, Math.min(maxX, preferredX))
                networks.forEach((network, idx) => {
                    const row = Math.floor(idx / maxColumns)
                    const col = idx % maxColumns
                    networkItems.push({
                        node: network,
                        x: startX + col * (networkWidth + networkGap),
                        y: rowBottom + yShift + drilldownTopGap + row * (networkHeight + networkGap),
                        width: networkWidth,
                        height: networkHeight
                    })
                })
            })

            if (rowDrilldownHeight > 0) {
                yShift += rowDrilldownHeight
            }
        })

        return { items, networkItems, height: base.height + yShift, more: base.more }
    }

    private groupContainerHeightForGroup(children: any[]): number {
        const layout = this.groupContainerDrilldownLayout(children)
        return groupContainerHeaderHeight + layout.height + (layout.more > 0 ? 24 : 0) + 18
    }

    private groupListHeight(count: number): number {
        const rows = Math.min(count, groupListVisibleCount)
        const rowGaps = rows > 0 ? rows - 1 : 0
        const scrollVerticalPadding = 14
        const cardBorderAllowance = 2
        return groupListHeaderHeight + rows * groupListRowHeight + rowGaps * 8 + scrollVerticalPadding + cardBorderAllowance
    }

    private isInfrastructureGroupLink(link: Link): boolean {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') return false
        return [link.source.id, link.target.id].some(id => this.d3nodes.get(id)?.data.type === WrapperType.Group)
    }

    private linkDisplayOpacity(link: Link): number {
        if (this.relationshipExplorer) return this.relationshipNeighborhood?.linkIDs.has(link.id) ? 1 : 0
        // Group selection alone never selects its children. A real, explicitly
        // selected bridge may reveal each collected relation to a collapsed
        // endpoint; the group is only its drawing anchor, never a measurement.
        if (this.isInfrastructureGroupLink(link)) {
            const original = this.links?.get(link.id) || link
            if (![original.source, original.target].some(node => node.state?.selected && !node.data?.IsTopologyGroup
                && ['bridge', 'ovsbridge', 'openvswitch'].includes(String(node.data?.Type || '').toLowerCase()))) return 0
        }
        if (!this.isLinkVisible(link)) {
            return 0
        }

        // A selected endpoint always wins over the container/proxy filter.
        // Otherwise host -> grouped switch-port links are classified as proxy
        // links and hidden immediately after highlightNeighborLinks() runs.
        if (this.isLinkNodeSelected(link)) {
            return 1
        }

        const activeIDs = this.activeContainerMiniNodeIDs()
        if (activeIDs.size > 0) {
            return this.isActiveContainerMiniLink(link) ? 1 : 0
        }

        // Keep original NIC measurements for visible individual VM endpoints.
        // Unmeasured proxy relations retain their existing hidden policy.
        return this.isContainerProxyLink(link) && !this.renderedLinkAttrs(link).label ? 0 : 1
    }

    private syncContainerMiniCardActiveClass() {
        const activeIDs = this.activeContainerMiniNodeIDs()
        const activeLinkIDs = this.activeContainerLinkNodeIDs()
        selectAll("g.node-container-mini-card")
            .classed("node-container-mini-card-active", function (d: GroupContainerLayoutItem) {
                return activeIDs.has(d.node.id)
            })
        selectAll("g.node-container-network-mini")
            .classed("node-container-network-mini-active", function (d: GroupContainerNetworkItem) {
                return activeLinkIDs.has(d.node.id)
            })
    }

    private syncContainerMiniLinkVisibility() {
        this.gLinks.selectAll("path.link")
            .interrupt()
            .style("opacity", (d: Link) => this.linkDisplayOpacity(d))

        this.gLinkOverlays.selectAll("path.link-overlay")
            .interrupt()
            .style("opacity", (d: Link) => {
                const displayOpacity = this.linkDisplayOpacity(d)
                if (displayOpacity === 0) {
                    return 0
                }
                return d.state.selected || this.isLinkNodeSelected(d) || this.isActiveContainerMiniLink(d) ? 1 : 0
            })

        this.gLinkLabels.selectAll("g.link-label")
            .interrupt()
            .style("opacity", (d: Link) => this.linkLabelOpacity(d))
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d, true))

        this.gLinkWraps.selectAll("path.link-wrap")
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d))
    }

    private visibleNodeIDForID(id: string): string {
        if (this.d3nodes.get(id)) {
            return id
        }
        const group = this.nodeGroup.get(id)
        if (group && this.d3nodes.get(group.id)) {
            return group.id
        }
        return id
    }

    private closestVisibleNodeID(node: Node): string {
        let current: Node | null = node
        while (current) {
            const visibleID = this.visibleNodeIDForID(current.id)
            if (this.d3nodes.get(visibleID)) {
                return visibleID
            }
            current = current.parent
        }
        return node.id
    }

    private hasSelectedLinkNode(): boolean {
        return this.visibleLinks().some((link: Link) => !this.isInfrastructureGroupLink(link) && this.isLinkNodeSelected(link))
    }

    private linkLabelOpacity(link: Link): number {
        if (!this.hasInlineLinkLabel(link)) return 0
        const displayOpacity = this.linkDisplayOpacity(link)
        if (displayOpacity === 0) {
            return 0
        }
        if (this.isLinkNodeSelected(link)) {
            return 1
        }
        return this.hasSelectedLinkNode() ? 0.28 : displayOpacity
    }

    private highlightNeighborLinks(d: D3Node, active: boolean) {
        var opacity = active ? 1 : 0

        const isVisible = (d: Link) => {
            const displayOpacity = this.linkDisplayOpacity(d)
            return displayOpacity > 0 ? displayOpacity : opacity
        }

        var links = this.neighborLinks(d.data, this.visibleLinks())
        for (let link of links) {
            if (active || !this.isLinkNodeSelected(link)) {
                select("#link-" + link.id)
                    .attr("class", (d: Link) => isVisible(d) ? this.linkClass(d) : 'link')
                    .style("opacity", isVisible)
                select("#link-label-" + link.id)
                    .style("opacity", this.linkLabelOpacity(link))
                select("#link-overlay-" + link.id)
                    .style("opacity", link.state.selected || opacity)
            }
        }
    }

    private overNode(id: string, active: boolean) {
        if (active && this.viewportGestureActive) return false
        var d = this.d3nodes.get(id)
        if (!d) {
            return false
        }

        var opacity = active ? 1 : 0

        if (active && d.data.type === WrapperType.Group) {
            select("#node-" + id).raise()
        }

        select("#node-overlay-" + id)
            .style("opacity", opacity)
        if (active) this.relationHoveredID = id
        else if (this.relationHoveredID === id) this.relationHoveredID = undefined
        // Leave and enter occur together when crossing adjacent cards. Paint
        // the final target once, without clearing/reapplying the whole scene.
        if (!this.relationHoverFrame) this.relationHoverFrame = window.requestAnimationFrame(() => {
            this.relationHoverFrame = 0
            this.syncTopologyRelationEmphasis(this.relationHoveredID)
        })
    }

    private isLinkVisible(link: Link): boolean {
        if (this.relationshipExplorer) return !!this.relationshipNeighborhood?.linkIDs.has(link.id)
        if (isExpiredLLDPLink(link)) return false
        if ((link.data?.KubernetesPodOwnershipGuide || link.data?.KubernetesStorageBindingLink)
            && this.nodeTagActive.toLowerCase() === 'kubernetes') return true
        if (link.state.selected) {
            return true
        }

        return link.tags.some(tag => (this.linkTagStates.get(tag) === LinkTagState.Visible) ||
            this.linkTagStates.get(tag) === LinkTagState.EventBased &&
            this.isLinkNodeSelected(link))
    }

    private searchMetadata(data: any, values: Map<any, boolean>, remaining: number): boolean {
        for (let key in data) {
            if (typeof data[key] === "object") {
                if (this.searchMetadata(data[key], values, remaining)) {
                    return true
                }
            } else {
                let expected = data[key]
                for (const [key, value] of values.entries()) {
                    if (key === expected && !value) {
                        values.set(key, true)
                        remaining--
                    }

                    if (!remaining) {
                        return true
                    }
                }
            }
        }

        return false
    }

    searchNodes(values: Array<any>): Array<Node> {
        var vm = new Map<any, boolean>()

        var nodes = new Array<Node>()
        Array.from(this.nodes.values()).forEach(node => {
            // reset state of each value
            values.forEach(value => vm.set(value, false))

            if (this.searchMetadata(node.data, vm, values.length)) {
                nodes.push(node)
            }
        })

        return nodes
    }

    private prepareLevelLabel(d: LevelRect) {
        const fullTitle = this.weightTitles.get(d.weight) || 'Level ' + d.weight
        const key = `${fullTitle}:${this.levelLabelIcon(fullTitle, d.weight)}`
        const cached = this.levelGuideMetrics.get(d.weight)
        if (cached?.key === key) return cached
        const label = this.gLevelLabels.selectAll<SVGGElement, LevelRect>('g.level-label').filter(level => level.weight === d.weight)
        const previousDisplay = label.style('display')
        label.style('display', null)
        const title = label.select('text.level-label-title')
            .style('font-size', '13px').attr('x', topologyLevelLabelSafeInset / 2).attr('y', 0)
        this.wrapLevelLabelTitle(title, fullTitle, topologyLevelLabelSafeInset - 32, 3, 17,
            topologyLevelLabelSafeInset / 2, topologyLayerTitleLines(fullTitle))
        // Measure once per title/glyph, not once per zoom frame. Geometry is in screen pixels.
        const titleBox = (title.node() as SVGTextElement).getBBox()
        const icon = label.select('text.level-label-icon').style('font-size', `${layerGuideIconPixels}px`).attr('y', 0)
        let iconBox = (icon.node() as SVGTextElement).getBBox()
        const size = Math.max(iconBox.width, iconBox.height)
        const iconFont = size > layerGuideIconPixels ? layerGuideIconPixels * layerGuideIconPixels / size : layerGuideIconPixels
        icon.style('font-size', `${iconFont}px`)
        iconBox = (icon.node() as SVGTextElement).getBBox()
        const metrics = { key, titleY: titleBox.y, titleHeight: titleBox.height,
            iconY: iconBox.y, iconHeight: iconBox.height, iconFont }
        label.style('display', previousDisplay)
        this.levelGuideMetrics.set(d.weight, metrics)
        return metrics
    }

    private showLevelLabel(d: LevelRect) {
        const label = this.gLevelLabels.selectAll<SVGGElement, LevelRect>('g.level-label').filter(level => level.weight === d.weight)
        if (label.empty()) return
        const layout = this.levelGuideLayout.get(d.weight)
        if (!layout) return
        const metrics = this.prepareLevelLabel(d)
        if (layout.visible) {
            const centerY = d.bb.y + d.bb.height / 2
            label.attr('transform', `translate(${-this.absTransformX},${centerY}) scale(${this.levelLabelScale()})`)
        }
        const paintKey = JSON.stringify([layout.visible, layout.compact, layout.expandedHeight, layout.members, metrics.key])
        const element = label.node()!
        // Pan changes position, not icon/title content or accessibility text.
        // Key by element so a newly mounted lane is always fully initialized.
        if (this.levelGuidePaintKeys.get(element) === paintKey) return
        this.levelGuidePaintKeys.set(element, paintKey)
        label.interrupt().style('opacity', 1).style('display', layout.visible ? null : 'none')
            .classed('level-label-compact', layout.compact).attr('aria-hidden', layout.visible ? null : 'true')
        if (!layout.visible) return
        const height = layout.compact ? layerGuideCompactHeight : layout.expandedHeight
        const contentHeight = layerGuideIconPixels + 8 + metrics.titleHeight
        const iconCenterY = layout.compact ? 0 : -contentHeight / 2 + layerGuideIconPixels / 2
        label.select('rect.level-label-hit-area').attr('x', 0).attr('y', -height / 2)
            .attr('width', topologyLevelLabelSafeInset).attr('height', height)
        label.select('rect.level-label-indicator').attr('x', 8).attr('y', -16)
            .attr('width', 2.5).attr('height', 32).attr('rx', 1.25)
        label.select('text.level-label-title').attr('y', -contentHeight / 2 + layerGuideIconPixels + 8 - metrics.titleY)
        const iconX = topologyLevelLabelSafeInset / 2
        label.select('text.level-label-icon').style('opacity', d.weight === 7070 ? 0 : 1).attr('x', iconX)
            .attr('y', iconCenterY - metrics.iconY - metrics.iconHeight / 2)
        label.select('g.level-label-router-icon')
            .attr('transform', `translate(${iconX - layerGuideIconPixels / 2},${iconCenterY - layerGuideIconPixels / 2}) scale(${layerGuideIconPixels / 896}) translate(-64,-64)`)
        const switchScale = layerGuideIconPixels / 46
        label.select('g.level-label-switch-icon')
            .attr('transform', `translate(${iconX - 32 * switchScale},${iconCenterY - 32 * switchScale}) scale(${switchScale})`)
        label.select('text.level-label-badge').style('font-size', '8px')
            .attr('x', iconX + layerGuideIconPixels * 0.46).attr('y', iconCenterY + layerGuideIconPixels * 0.4)
        label.select('text.level-label-collapsed-count').attr('x', iconX + 20).attr('y', iconCenterY + 4)
            .text(layout.members.length > 1 ? `+${layout.members.length - 1}` : '')
        const names = layout.members.map(weight => this.weightTitles.get(weight) || 'Level ' + weight).join(' · ')
        label.attr('aria-label', names).attr('data-collapsed-weights', layout.members.join(','))
        label.select('title.level-label-tooltip').text(names)
    }

    private wrapLevelLabelTitle(title: any, fullTitle: string, width: number, maxLines: number, lineHeight: number, x: number, fixedLines?: string[]) {
        title.text('')
        const measure = title.append('tspan')
        const fits = (text: string) => {
            measure.text(text)
            return (measure.node() as SVGTextContentElement).getComputedTextLength() <= width
        }
        const lines: string[] = fixedLines ? [...fixedLines] : []
        let line = ''
        for (const word of fixedLines ? [] : fullTitle.trim().split(/\s+/)) {
            if (line && fits(`${line} ${word}`)) { line += ` ${word}`; continue }
            if (line) { lines.push(line); line = '' }
            for (const char of Array.from(word)) {
                if (line && !fits(line + char)) { lines.push(line); line = '' }
                line += char
            }
        }
        if (line) lines.push(line)
        const visible = lines.slice(0, maxLines)
        if (lines.length > maxLines || fixedLines && !fits(visible[visible.length - 1])) {
            let last = visible[visible.length - 1]
            while (last && !fits(last + '…')) last = Array.from(last).slice(0, -1).join('')
            visible[visible.length - 1] = last + '…'
        }
        measure.remove()
        visible.forEach((text, index) => title.append('tspan').attr('x', x)
            .attr('dy', index ? lineHeight : 0).text(text))
    }

    private selectedLevelWeight(): number | null {
        if (!this.d3nodes) {
            return null
        }
        for (const d3node of Array.from(this.d3nodes.values())) {
            if (d3node.data.wrapped.state.selected) {
                return d3node.data.wrapped.getWeight()
            }
        }
        return null
    }

    private updateLevelLabelActiveClass() {
        if (!this.gLevelLabels || !this.d3nodes) {
            return
        }
        const selectedWeight = this.selectedLevelWeight()
        this.gLevelLabels.selectAll('g.level-label')
            .classed("level-label-active", (d: LevelRect) => selectedWeight !== null && d.weight === selectedWeight)
        this.showAllLevelLabels()
    }

    private levelLabelIcon(title: string, weight?: number): string {
        const glyph = topologyLayerGlyph(weight)
        if (glyph) return glyph
        if (/kubernetes.*federation|쿠버네티스.*페더레이션/i.test(title)) {
            return "\uf0e8"
        }
        if (/kubernetes.*cluster|쿠버네티스.*클러스터/i.test(title)) {
            return "\uf542"
        }
        if (/kubernetes.*node|쿠버네티스.*노드/i.test(title)) {
            return "\uf233"
        }
        if (/kubernetes.*workload|쿠버네티스.*워크로드/i.test(title)) {
            return "\uf5fd"
        }
        if (/kubernetes.*namespace|쿠버네티스.*네임스페이스/i.test(title)) {
            return "\uf07b"
        }
        if (/kubernetes.*pod|쿠버네티스.*파드/i.test(title)) {
            return "\uf1b3"
        }
        if (/kubernetes.*storage|쿠버네티스.*스토리지/i.test(title)) {
            return "\uf1c0"
        }
        if (/kubernetes.*container|쿠버네티스.*컨테이너/i.test(title)) {
            return "\uf4b7"
        }
        if (/other kubernetes|기타 쿠버네티스/i.test(title)) {
            return "\uf542"
        }
        if (/system vm|시스템 가상머신/i.test(title)) {
            return "\uf085"
        }
        if (/user vm|사용자 가상머신/i.test(title)) {
            return "\uf108"
        }
        if (/switch port|스위치 포트/i.test(title)) {
            return "\uf796"
        }
        if (/virtual port|가상 포트|physical port|포트/i.test(title)) {
            return "\uf796"
        }
        if (/switch|스위치/i.test(title)) {
            return "\uf6ff"
        }
        if (/host bridge|호스트 브릿지/i.test(title)) {
            return "\uf542"
        }
        if (/virtual bridge|가상 브릿지/i.test(title)) {
            return "\uf247"
        }
        if (/host|호스트/i.test(title)) {
            return "\uf233"
        }
        if (/nic/i.test(title)) {
            return "\uf538"
        }
        if (/virtual network|가상 네트워크|physical network|네트워크/i.test(title)) {
            return "\uf538"
        }
        if (/bond|본딩/i.test(title)) {
            return "\uf0c1"
        }
        if (/vlan/i.test(title)) {
            return "\uf0e8"
        }
        if (/router|라우터/i.test(title)) {
            return "\uf4d7"
        }
        if (/vm|가상머신/i.test(title)) {
            return "\uf108"
        }
        if (/not classified|분류되지 않음/i.test(title)) {
            return "\uf538"
        }
        return "\uf538"
    }

    private isSwitchLevelLabel(title: string): boolean {
        const isSwitchPort = /switch port|스위치 포트/i.test(title)
        return !isSwitchPort && /switch|스위치/i.test(title)
    }

    private levelLabelBadgeIcon(title: string): string {
        return /system vm|시스템 가상머신/i.test(title) ? "\uf013" : ""
    }

    private showAllLevelLabels() {
        if (!this.gLevelLabels || !this.svgDiv) return
        const scale = this.currentZoom()
        const items = this.levelRects.map(d => {
            const metrics = this.prepareLevelLabel(d)
            return { weight: d.weight, y: (d.bb.y + d.bb.height / 2 + this.absTransformY) * scale,
                expandedHeight: layerGuideIconPixels + 8 + metrics.titleHeight + 12 }
        })
        this.levelGuideLayout = topologyLayerGuide(items, this.svgDiv.clientHeight,
            this.selectedLevelWeight(), this.levelGuideLayout)
        this.gLevelLabels.selectAll('g.level-label').each((d: LevelRect) => this.showLevelLabel(d))
        this.updateLevelLabelBackdrop()
    }

    private scheduleViewportPaint(transform: { x: number; y: number; k: number; toString(): string }) {
        this.viewportTransform = transform
        if (this.viewportPaintFrame) return
        this.viewportPaintFrame = window.requestAnimationFrame(() => {
            this.viewportPaintFrame = 0
            this.flushViewportPaint()
        })
    }

    private flushViewportPaint() {
        if (this.viewportPaintFrame) window.cancelAnimationFrame(this.viewportPaintFrame)
        this.viewportPaintFrame = 0
        const transform = this.viewportTransform
        this.viewportTransform = undefined
        if (!transform) return
        this.g.attr('transform', transform.toString())
        this.showAllLevelLabels()
        if (this.viewportCaptionScale !== transform.k) {
            this.g.classed('is-topology-overview', transform.k <= 0.2)
            this.updateTopologyHostCaptions()
        }
    }

    private levelLabelScale(): number {
        return 1 / this.currentZoom()
    }

    private updateLevelLabelBackdrop() {
        if (!this.gLevelLabels || !this.svgDiv) return
        const scale = this.currentZoom()
        // Mask panned nodes beneath a softly inset surface; the graph layout
        // and hit areas stay unchanged. All surface dimensions are screen pixels.
        this.gLevelLabels.select('rect.level-label-backdrop')
            .attr('x', -this.absTransformX).attr('y', -this.absTransformY)
            .attr('width', topologyLevelLabelSafeInset / scale)
            .attr('height', this.svgDiv.clientHeight / scale)
        const panelTop = Math.max(-this.absTransformY + 12 / scale,
            Math.min(...this.levelRects.map(level => level.bb.y)) - 16 / scale)
        const panelBottom = Math.min(-this.absTransformY + (this.svgDiv.clientHeight - 12) / scale,
            Math.max(...this.levelRects.map(level => level.bb.y + level.bb.height)) + 16 / scale)
        this.gLevelLabels.select('rect.level-label-panel-surface')
            .attr('x', -this.absTransformX + 8 / scale)
            .attr('y', this.levelRects.length ? panelTop : -this.absTransformY)
            .attr('width', (topologyLevelLabelSafeInset - 16) / scale)
            .attr('height', this.levelRects.length ? Math.max(0, panelBottom - panelTop) : 0)
            .attr('rx', 14 / scale).attr('ry', 14 / scale)
        this.svg.select('feDropShadow.level-label-panel-shadow')
            .attr('dy', 2 / scale).attr('stdDeviation', 4 / scale)
    }

    private groupBB(node: NodeWrapper): BoundingBox | null {
        var d3nodes = new Array<D3Node>()

        let d3node = this.d3nodes.get(node.id)
        if (d3node) {
            d3nodes.push(d3node)
        }

        if (node.wrapped.state.expanded) {
            node.wrapped.children.forEach(child => {
                let d3node = this.d3nodes.get(child.id)
                if (d3node) {
                    d3nodes.push(d3node)
                }
            })
        }

        return this.nodesBB(d3nodes)
    }

    private linkClicked(d: Link) {
        event.stopPropagation()

        this.clearRaisedLinkLabel()
        this.hideNodeContextMenu()
        this.selectLink(d.id, true)
    }

    private renderLevels() {
        var self = this
        if (this.invalidated) {
            this.updateLevelRects(this.levelNodes())
        }

        var levelLabel = this.gLevelLabels.selectAll('g.level-label')
            .data(this.levelRects, (d: LevelRect) => "level-label-" + d.weight)
        var levelLabelEnter = levelLabel.enter()
            .append("g")
            .attr("id", (d: LevelRect) => "level-label-" + d.weight)
            .attr("class", "level-label")
            .style("opacity", 0)
            .attr("transform", (d: LevelRect) => `translate(${-self.absTransformX},${d.bb.y})`)
        levelLabelEnter.append('rect').attr('class', 'level-label-indicator')
            .attr('pointer-events', 'none').attr('aria-hidden', 'true')
        levelLabelEnter.append('rect').attr('class', 'level-label-hit-area')
        levelLabelEnter.append("text")
            .attr("class", "level-label-icon")
            .attr("text-anchor", "middle")
            .attr("x", 82)
            .text((d: LevelRect) => self.levelLabelIcon(self.weightTitles.get(d.weight) || 'Level ' + d.weight, d.weight))
        levelLabelEnter.append('g').attr('class', 'level-label-router-icon')
            .style('display', (d: LevelRect) => d.weight === 7070 ? null : 'none')
            .attr('aria-hidden', 'true').append('path').attr('d', virtualRouterIconPath)
        const switchIcon = levelLabelEnter.append("g")
            .attr("class", "level-label-switch-icon")
        switchIcon.append("rect")
            .attr("class", "level-label-switch-icon__body")
            .attr("x", 9)
            .attr("y", 21.5)
            .attr("width", 46)
            .attr("height", 21)
            .attr("rx", 3)
            .attr("ry", 3)
        const switchPortXs = [17, 21.7, 26.4, 31.1, 35.8, 40.5, 45.2]
        switchPortXs.forEach((x) => {
            switchIcon.append("rect")
                .attr("class", "level-label-switch-icon__detail")
                .attr("x", x)
                .attr("y", 29)
                .attr("width", 4)
                .attr("height", 6)
                .attr("rx", 0.6)
                .attr("ry", 0.6)
        })
        switchIcon.append("path")
            .attr("class", "level-label-switch-icon__detail")
            .attr("d", "M13.5 30.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5M50.7 31.2a.8.8 0 1 0 0 1.6.8.8 0 1 0 0-1.6M52.8 31.2a.8.8 0 1 0 0 1.6.8.8 0 1 0 0-1.6")
        levelLabelEnter.append("text")
            .attr("class", "level-label-badge")
            .attr("text-anchor", "middle")
            .attr("x", 103)
            .text((d: LevelRect) => self.levelLabelBadgeIcon(self.weightTitles.get(d.weight) || 'Level ' + d.weight))
        levelLabelEnter.append("text")
            .attr("class", "level-label-title")
            .attr("text-anchor", "middle")
            .attr("x", 128)
        levelLabelEnter.append('text').attr('class', 'level-label-collapsed-count')
            .attr('aria-hidden', 'true')
        levelLabelEnter.append("title")
            .attr("class", "level-label-tooltip")
        const allLevelLabels = levelLabelEnter.merge(levelLabel)
        allLevelLabels.classed("level-label-switch", (d: LevelRect) => self.isSwitchLevelLabel(self.weightTitles.get(d.weight) || 'Level ' + d.weight))
        allLevelLabels.select("title.level-label-tooltip")
            .text((d: LevelRect) => self.weightTitles.get(d.weight) || 'Level ' + d.weight)
        levelLabel.exit().each((d: LevelRect) => this.levelGuideMetrics.delete(d.weight)).remove()
        this.updateLevelLabelBackdrop()

        this.updateLevelLabelActiveClass()

        var level = this.gLevels.selectAll('g.level')
            .data(this.levelRects, (d: LevelRect) => "level-" + d.weight)
            .interrupt()
        var levelEnter = level.enter()
            .append('g')
            .attr("id", (d: LevelRect) => "level-" + d.weight)
            .attr("class", "level")
            .style("opacity", 0)
            .attr("transform", (d: LevelRect) => `translate(${d.bb.x},${d.bb.y})`)

        levelEnter.append("rect")
            .attr("id", (d: LevelRect) => "level-zone-" + d.weight)
            .attr("class", "level-zone")
            .attr("width", (d: LevelRect) => d.bb.width)
            .attr("height", (d: LevelRect) => d.bb.height)
        levelEnter.append('line').attr('class', 'infrastructure-level-separator')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')
        level.exit().remove()
        const separators = topologyLaneSeparators(this.levelNodes().map(nodes => this.levelRect(nodes))
                .filter((rect): rect is LevelRect => rect !== null))
        levelEnter.merge(level).select('line.infrastructure-level-separator')
            .style('display', (d: LevelRect) => separators.has(d.weight) ? 'inline' : 'none')
            .attr('x1', 0).attr('x2', (d: LevelRect) => d.bb.width)
            .attr('y1', (d: LevelRect) => (separators.get(d.weight) ?? d.bb.y) - d.bb.y)
            .attr('y2', (d: LevelRect) => (separators.get(d.weight) ?? d.bb.y) - d.bb.y)

        levelEnter.transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .style("opacity", 1)
            .on('end', () => this.showAllLevelLabels())

        level.transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .style("opacity", 1)
            .on('end', () => this.showAllLevelLabels())
            .attr("transform", (d: LevelRect) => `translate(${d.bb.x},${d.bb.y})`)
            .select('rect.level-zone')
            .attr("height", (d: LevelRect) => d.bb.height)
    }

    private renderedKubernetesPodOwnershipEdges() {
        return kubernetesPodOwnershipEdges(Array.from(this.d3nodes.values()), {
            id: node => node.data.id, type: node => String(node.data.wrapped.data?.Type || '').toLowerCase(),
            manager: node => String(node.data.wrapped.data?.Manager || '').toLowerCase(),
            hidden: node => node.data.type === WrapperType.Hidden || node.data.wrapped === this.root,
            group: node => node.data.type === WrapperType.Group || !!node.data.wrapped.data?.IsTopologyGroup,
            parent: node => node.parent
        })
    }

    private renderHieraLinks(root: any) {
        // Kubernetes ownership uses the existing solid-link renderer. Do not
        // add a second hierarchy path over a collected workload/Pod link.
        const edges = this.relationshipExplorer || this.nodeTagActive.toLowerCase() === 'kubernetes' ? [] : root.links()
        const hieraLinker = (edge: any) => (this.topologyRouteFitsRenderedCards(edge.source.data.id, edge.target.data.id) && !this.relocatedSwitchPorts.has(edge.source.data.id) && !this.relocatedSwitchPorts.has(edge.target.data.id)
            && this.infrastructureCompactPlan?.routes.get(`hierarchy:${edge.source.data.id}->${edge.target.data.id}`)?.path) || topologyCardEdge(
            this.topologyEdgeBounds(edge.source), this.topologyEdgeBounds(edge.target), true)

        var hieraLink = this.gHieraLinks.selectAll('path.hiera-link')
            .data(edges, (d: any) => d.source.data.id + d.target.data.id)
            .interrupt()
        var hieraLinkEnter = hieraLink.enter()
            .filter((d: any) => d.target.data.parent.wrapped !== this.root)
            .append('path')
            .attr("class", "hiera-link")
            .style("opacity", 0)
            .attr("d", hieraLinker)
        hieraLink.exit().remove()

        hieraLinkEnter.transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .style("opacity", 1)

        hieraLink.transition()
            .duration(this.infrastructureLayoutTransition || this.startup?.loading ? 0 : animDuration)
            .attr("d", hieraLinker)
            .style("opacity", 1)
    }

    private renderTopologyGroupRegions(cardWidth: (node: D3Node) => number, cardHeight: (node: D3Node) => number) {
        // Host frames reuse the disjoint envelopes already reserved by packing.
        // Kubernetes keeps its existing row-following silhouette.
        const regions = topologyGroupRegions(Array.from(this.d3nodes.values()).map(node => {
            const backplate = node.data.type === WrapperType.Group
                && !topologyGroupFullyExpanded(node.data.wrapped) ? topologyGroupStackOffset : 0
            const painted = this.topologyLaneItem(node)
            return {
                id: node.data.id,
                parentID: node.parent?.data.id,
                type: String(node.data.wrapped.data?.Type || '').toLowerCase(),
                visible: node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root,
                expanded: !!node.data.wrapped.state.expanded,
                x: node.x + backplate / 2,
                y: node.y,
                width: cardWidth(node) + backplate,
                height: cardHeight(node),
                above: painted.above,
                below: painted.below
            }
        }), true, this.nodeTagActive.toLowerCase() !== 'kubernetes' || this.props?.kubernetesNodeView === 'objects')
        const group = this.gGroupRegions.selectAll('g.topology-group-region')
            .data(regions, (region: any) => region.id)
        group.exit().remove()
        const entered = group.enter().append('g').attr('class', 'topology-group-region')
        entered.append('clipPath').attr('class', 'topology-group-region__clip').attr('clipPathUnits', 'userSpaceOnUse').append('path')
        entered.append('path').attr('class', 'topology-group-region__base').attr('transform', 'translate(0,4)')
        entered.append('path').attr('class', 'topology-group-region__shade')
        entered.append('path').attr('class', 'topology-group-region__pattern')
        const caption = entered.append('g').attr('class', 'topology-host-caption')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')
        caption.append('foreignObject').attr('height', 24).attr('y', -26)
            .append('xhtml:div').attr('class', 'topology-host-caption__name')
        const merged = entered.merge(group)
            .classed('topology-group-region--infrastructure', this.nodeTagActive.toLowerCase() !== 'kubernetes')
            .classed('topology-group-region--objects', this.nodeTagActive.toLowerCase() === 'kubernetes' && this.props?.kubernetesNodeView === 'objects')
            .attr('data-group-id', region => region.id)
            .attr('data-tone', region => region.variant)
            .attr('data-shape', region => region.bounds
                ? `${this.d3nodes.get(region.id)?.data.wrapped.data?.Type?.toLowerCase()}-rectangle` : 'organic')
        merged.select('clipPath.topology-group-region__clip').attr('id', (_, index) => `topology-region-clip-${index}`)
            .select('path').attr('d', region => region.clipPath || region.path)
        const clip = (region: TopologyGroupRegion, index: number) => region.clipPath ? `url(#topology-region-clip-${index})` : null
        // Paths follow the final layout immediately; only their opacity fades.
        // This avoids malformed path interpolation when rows are added/removed.
        merged.select('path.topology-group-region__base').attr('d', region => region.path).attr('clip-path', clip)
        merged.select('path.topology-group-region__shade').attr('d', region => region.path).attr('clip-path', clip)
            .attr('fill', region => `url(#topology-group-surface-${region.variant})`)
        merged.select('path.topology-group-region__pattern').attr('d', region => region.path).attr('clip-path', clip)
            .attr('fill', region => `url(#topology-group-dots-${region.variant})`)
        // Refresh the caption group's datum when host packing moves a frame.
        const captionName = (region: TopologyGroupRegion) => {
            const node = this.d3nodes.get(region.id)
            return region.bounds ? String(node?.data.wrapped.data?.Name || node?.data.id || '') : ''
        }
        merged.select('g.topology-host-caption').select('.topology-host-caption__name')
            .text(captionName)
            .attr('title', captionName)
        this.updateTopologyHostCaptions()
        this.renderKubernetesNamespaceRegions()
        entered.style('opacity', 0).transition().duration(this.startup?.loading ? 0 : animDuration).style('opacity', 1)
    }

    private renderKubernetesNamespaceRegions() {
        const regions = this.nodeTagActive.toLowerCase() === 'kubernetes'
            ? kubernetesNamespaceRegions(this.namespaceRegionNodes(Array.from(this.d3nodes.values()))) : []
        const groups = this.gGroupRegions.selectAll('g.topology-namespace-region').data(regions, (region: any) => region.id)
        groups.exit().remove()
        const entered = groups.enter().append('g').attr('class', 'topology-namespace-region')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')
        entered.append('rect').attr('class', 'topology-namespace-region__shade')
        const merged = entered.merge(groups).attr('data-namespace-id', region => region.id)
            .attr('data-cluster-id', region => region.clusterID).raise()
        merged.select('rect').attr('x', region => region.bounds.left).attr('y', region => region.bounds.top)
            .attr('width', region => region.bounds.right - region.bounds.left)
            .attr('height', region => region.bounds.bottom - region.bounds.top).attr('rx', 40).attr('ry', 40)
    }

    /** Readable host/cluster names belong to the frame, not to a new topology object.
     * Counter-scale only the caption; zoom never recalculates VM placement. */
    private updateTopologyHostCaptions() {
        if (!this.gGroupRegions) return
        const scale = this.currentZoom()
        this.viewportCaptionScale = scale
        this.gGroupRegions.selectAll('g.topology-host-caption')
            .style('display', (region: TopologyGroupRegion) => region.bounds
                && (region.bounds.right - region.bounds.left) * scale >= 128 ? 'inline' : 'none')
            .attr('transform', (region: TopologyGroupRegion) => region.bounds
                ? `translate(${region.bounds.left + Math.max(16 / scale, 96)},${region.bounds.top}) scale(${1 / scale})` : null)
            .select('foreignObject').attr('width', (region: TopologyGroupRegion) => region.bounds
                ? Math.max(0, (region.bounds.right - region.bounds.left) * scale - Math.max(16, 96 * scale) - 16) : 0)
    }

    private renderInfrastructureVMBundles() {
        const bundles = this.props.infrastructureVMLayout === 'compact' && this.nodeTagActive.toLowerCase() !== 'kubernetes'
            ? this.infrastructureCompactPlan?.bundles || [] : []
        const surfaces = this.gInfrastructureVMBundles.selectAll('rect.infrastructure-vm-bundle')
            .data(bundles, (bundle: any) => bundle.vmID)
        surfaces.exit().remove()
        surfaces.enter().append('rect').attr('class', 'infrastructure-vm-bundle').merge(surfaces)
            .attr('data-vm-id', bundle => bundle.vmID).attr('data-row', bundle => bundle.row).attr('data-row-tone', bundle => bundle.row % 2)
            .attr('x', bundle => bundle.x - bundle.width / 2).attr('y', bundle => bundle.y - bundle.height / 2)
            .attr('width', bundle => bundle.width).attr('height', bundle => bundle.height).attr('rx', 24)
    }

    private renderGroups() {
        var group = this.gGroups.selectAll('g.group')
            .interrupt()
            .data(Array.from(this.groups.values()), (d: NodeWrapper) => d.id)
        var groupEnter = group.enter()
            .append("g")
            .attr("class", "group")
            .attr("id", (d: Group) => d.id)
            .style("opacity", 0)
        group.exit().remove()

        /*const curlyBrace = (x1: number, y1: number, x2: number, y2: number, w: number) => {
            var len = y2 - y1

            var qx1 = x1 - w, qy1 = y1
            var qx2 = x1 - w * 0.6, qy2 = y1 + len * 0.25
            var qx3 = x1 - w * 0.8, qy3 = y1 + len / 2
            var qx4 = x1 - w * 0.2, qy4 = y1 + len / 2
            var qx5 = x1 - w * 0.6, qy5 = y1 + len * 0.75

            return "Q " + qx1 + " " + qy1 + " " + qx2 + " " + qy2 +
                " T " + qx3 + " " + qy3 +
                " Q " + qx4 + " " + qy4 + " " + qx5 + " " + qy5 +
                " T " + x2 + " " + y2
        }*/

        const straightBrace = (x1: number, y1: number, x2: number, y2: number, m: number) => {
            return "M " + (x1 - m) + " " + y1 +
                " L " + (x2 - m) + " " + y2
        }

        const handleBraces = (g: any, d: NodeWrapper, animated: boolean) => {
            var bb = this.groupBB(d)
            if (!bb) {
                return
            }

            var x1 = bb.x - 10
            var y1 = bb.y - 10
            var x2 = bb.x + bb.width + 10
            var y2 = bb.y + bb.height + 10
            const isExpandedGroup = d.type === WrapperType.Group && d.wrapped.state.expanded
            const rawHeight = y2 - y1
            const maxBraceHeight = topologyCardHeight + 86
            if (rawHeight > maxBraceHeight) {
                const centerY = y1 + rawHeight / 2
                y1 = centerY - maxBraceHeight / 2
                y2 = centerY + maxBraceHeight / 2
            }
            var margin = 12

            //var left = curlyBrace(x1, y1, x1, y2, 15)
            //var right = curlyBrace(x2, y2, x2, y1, -15)

            var left = straightBrace(x1, y1, x1, y2, margin)
            var right = straightBrace(x2, y2, x2, y1, -margin)

            var bgRect = g.select("rect.group-brace-bg-rect")
            if (animated) {
                bgRect = bgRect.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
                    .style("opacity", 0)
            } else {
                bgRect.style("opacity", 0)
            }
            bgRect
                .attr("x", x1)
                .attr("y", y1)
                .attr("width", Math.max(x2 - x1, nodeWidth))
                .attr("height", Math.max(y2 - y1, topologyCardHeight + 64))

            var ownerBgRect = g.select("rect.group-brace-owner-bg-rect")
            if (animated) {
                ownerBgRect = ownerBgRect.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
                    .style("opacity", 0)
            } else {
                ownerBgRect.style("opacity", 0)
            }
            ownerBgRect
                .attr("x", x1)
                .attr("y", y1)
                .attr("width", Math.max(x2 - x1, nodeWidth))
                .attr("height", Math.max(y2 - y1, topologyCardHeight + 64))

            var brace = g.select("path.group-brace-left")
            if (animated) {
                brace = brace.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
                    .style("opacity", 0)
            } else {
                brace.style("opacity", 0)
            }
            brace.attr("d", "M " + x1 + " " + y1 + " " + left)

            brace = g.select("path.group-brace-right")
            if (animated) {
                brace = brace.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
                    .style("opacity", 0)
            } else {
                brace.style("opacity", 0)
            }
            brace.attr("d", "M " + x2 + " " + y2 + " " + right)

            brace = g.select("path.group-brace-bg")
            if (animated) {
                brace = brace.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
            }

            brace
                .attr("d", "")

            brace = g.select("path.group-brace-owner-bg")

            if (animated && d.wrapped.state.expanded) {
                brace = brace.transition()
                    .duration(this.startup?.loading ? 0 : animDuration)
                    .style("opacity", 0)
            } else {
                brace.style("opacity", 0)
            }

            let d3node = this.d3nodes.get(d.id)
            if (d3node) {
                brace.attr("d", "")
            }
        }

        groupEnter.transition()
            .duration(this.startup?.loading ? 0 : animDuration)
            .style("opacity", 1)

        groupEnter.append("rect")
            .attr("class", "group-brace-bg-rect")

        groupEnter.append("rect")
            .attr("class", "group-brace-owner-bg-rect")
            .style("opacity", 0)

        groupEnter.append("path")
            .attr("class", "group-brace-bg")

        groupEnter.append("path")
            .attr("class", "group-brace-owner-bg")
            .style("opacity", 1)

        groupEnter.append("path")
            .attr("class", "group-brace group-brace-left")

        groupEnter.append("path")
            .attr("class", "group-brace group-brace-right")

        groupEnter.each(function (d: NodeWrapper) { handleBraces(select(this), d, false) })
        group.each(function (d: NodeWrapper) { handleBraces(select(this), d, true) })

        this.gGroupButtons.selectAll('g.group-button')
            .interrupt()
            .remove()
    }

    private isGroupContainerNode(_: D3Node): boolean {
        return false
    }

    private renderNodes(root: any, contentOnly = false, metricsIndex?: ReturnType<typeof createTopologyResourceMetricsIndex>) {
        const self = this
        const nodeClass = (d: D3Node) => ['node', 'node-object-card',
            this.usesCompactObjectNode(d) ? 'node-infrastructure-object' : '',
            d.data.type === WrapperType.Group ? 'node-group-card' : '',
            d.data.type === WrapperType.Group && d.data.wrapped.state.expanded ? 'node-group-expanded' : '',
            d.data.type === WrapperType.Group && topologyGroupFullyExpanded(d.data.wrapped) ? 'node-group-fully-expanded' : '',
            ...this.props.nodeAttrs(d.data.wrapped).classes,
            d.data.wrapped.state.selected ? 'node-selected' : ''].join(' ')
        if (contentOnly) {
            this.renderNodeContents(this.gNodes.selectAll<SVGGElement, D3Node>('g.node')
                .filter(d => this.d3nodes.has(d.data.id)), metricsIndex)
            return
        }
        let node = this.gNodes.selectAll<SVGGElement, D3Node>('g.node')
            .interrupt().data(root.descendants().filter((d: D3Node) =>
                d.data.type !== WrapperType.Hidden && d.data.wrapped !== this.root), (d: D3Node) => d.data.id)
        node.exit().classed('topology-node-exiting', true).transition().duration(this.startup?.loading ? 0 : animDuration).style('opacity', 0)
            .on('end.dispose', (_d, index, elements) => this.unmountNodeContent(elements[index])).remove()
        const entered = node.enter().append('g').attr('id', d => 'node-' + d.data.id)
            .attr('class', nodeClass).style('opacity', 0).attr('transform', d => `translate(${d.x},${d.y})`)
            .on('click', d => this.nodeClicked(d)).on('dblclick', d => this.nodeDoubleClicked(d))
            .on('contextmenu', d => { event.preventDefault(); this.showNodeContextMenu(d) })
        entered.append('rect').attr('class', 'node-card-bg').attr('rx', 14).attr('ry', 14)
        entered.append('g').attr('class', 'node-object-content')
        entered.append('g').attr('class', 'node-capture-status').attr('pointer-events', 'none')
        entered.append('g').attr('class', 'node-badges').attr('pointer-events', 'none')
        const pinned = entered.append('g').attr('class', 'node-pinned').style('opacity', 0).attr('pointer-events', 'none')
        pinned.append('text').text('\uf3c5')
        node = entered.merge(node).attr('class', nodeClass)
        // Bind on the merged selection: normal resources and group summaries,
        // including cards retained/replaced by live updates, share this path.
        node.on('mouseenter', function (d) {
            self.overNode(d.data.id, true)
            const card = self.hoverPreviewCards.get(d.data.id)
            if (card) self.hoverPreview?.show(card, this)
        }).on('mouseleave', d => { this.overNode(d.data.id, false); this.hoverPreview?.leave() })
        // Compact groups use a type label and count; no stacked backplate is needed.
        node.selectAll('rect.node-group-backplate').remove()
        node.select('rect.node-card-bg')
            .attr('rx', d => self.usesCompactObjectNode(d) ? topologyTokens.node.radius : 14)
            .attr('ry', d => self.usesCompactObjectNode(d) ? topologyTokens.node.radius : 14).attr('x', d => -self.topologyLayoutCardWidth(d) / 2)
            .attr('y', d => -self.topologyRenderedCardHeight(d) / 2)
            .attr('width', d => self.topologyLayoutCardWidth(d)).attr('height', d => self.topologyRenderedCardHeight(d))
        node.select('g.node-pinned text').attr('y', d => -self.topologyRenderedCardHeight(d) / 2 - 12)
        this.renderNodeContents(node, metricsIndex)
        node.transition().duration(this.infrastructureLayoutTransition || this.startup?.loading ? 0 : animDuration).style('opacity', 1).attr('transform', d => `translate(${d.x},${d.y})`)
        node.filter(d => d.data.wrapped.state.selected).raise()
        this.renderTopologyGroupRegions(d => this.topologyLayoutCardWidth(d), d => this.topologyLayoutCardHeight(d))
        this.renderInfrastructureVMBundles()
    }

    private renderNodeContents(node: Selection<SVGGElement, D3Node, any, any>, metricsIndex?: ReturnType<typeof createTopologyResourceMetricsIndex>) {
        const self = this
        const links = Array.from(this.links.values()).filter(link => !isExpiredLLDPLink(link))
        const allNodes = Array.from(this.nodes.values())
        const resourceMetricsIndex = metricsIndex || this.createResourceMetricsIndex(allNodes)
        const attrsByNode = new Map<Node, NodeAttrs>()
        const attributes = (resource: Node) => {
            let attrs = attrsByNode.get(resource)
            if (!attrs) { attrs = this.props.nodeAttrs(resource); attrsByNode.set(resource, attrs) }
            return attrs
        }
        node.select('g.node-object-content').each(function (d) {
            const resource = d.data.wrapped
            const ref = self.resourceRefs.get(resource.id)
            const attrs = attributes(resource)
            const model = topologyNodePresentation(resource, {
                name: self.topologyNodeDisplayName(d), group: d.data.type === WrapperType.Group,
                scope: d.data.type === WrapperType.Group ? self.topologyGroupCardScope(d) : '',
                children: String(resource.data?.Manager || '').toLowerCase() === 'k8s'
                    ? self.renderedKubernetesBadgeChildren(d.data) : resource.children,
                links, allNodes, resourceMetricsIndex,
                infrastructureSummary: self.props.infrastructureHostSummaries?.[resource.id],
                networkSummary: self.topologyCardNetworkSummary(resource),
                cardLayout: self.layerCardLayouts.get(resource.id), memberCardLayout: member => self.layerCardLayouts.get(member.id),
                memberNetworkSummary: member => self.topologyCardNetworkSummary(member),
                networkCount: moldVMNetworkCount(resource, getMoldNetworkIndex(self.props.vmNetworkMap, self.props.vmDetailMap)),
                resourceData: { detail: self.resourceData?.get(ref?.detail), summary: self.resourceData?.get(ref?.summary), wall: self.resourceData?.get(ref?.wall), nodeVM: ref?.nodeVM,
                    host: self.resourceData?.get(ref?.host), service: self.resourceData?.get(ref?.service), inventory: ['host', 'libvirt'].includes(String(resource.data?.Type).toLowerCase())
                        ? topologyInventoryData(resource, self.props.moldInventory, self.props.vmDetailMap) : undefined }
            })
            const compact = self.usesCompactObjectNode(d)
            const identity = { name: model.name, kind: model.kind, status: model.status,
                ...(compact && self.nodeTagActive.toLowerCase() === 'kubernetes' && d.data.type !== WrapperType.Group
                    ? { context: kubernetesObjectIdentity(resource).namespace || undefined } : {}),
                ...(compact && (self.props.infrastructureNodeView === 'objects' || self.nodeTagActive.toLowerCase() === 'kubernetes' || self.relationshipExplorer) ? {
                    group: d.data.type === WrapperType.Group, children: model.children, expanded: model.expanded,
                    fullyExpanded: model.fullyExpanded, lldpDiscoveryCount: model.lldpDiscoveryCount
                } : {}) }
            const key = JSON.stringify([compact, compact ? identity : model, attrs.icon, attrs.iconClass, attrs.href])
            const card = { id: d.data.id, model, icon: attrs.icon, iconClass: attrs.iconClass, href: attrs.href, compact,
                sourceWidth: self.topologyLayoutCardWidth(d) }
            self.hoverPreviewCards?.set(d.data.id, card)
            if (this.parentElement) self.hoverPreview?.updateCard(card, this.parentElement)
            if (self.objectCardRenderKeys.get(this) === key) return
            self.objectCardRenderKeys.set(this, key)
            self.reactRoots.render(compact
                ? <TopologyObjectNode domain={self.nodeTagActive.toLowerCase() === 'kubernetes' ? 'kubernetes' : 'infrastructure'} model={identity} icon={attrs.icon} iconClass={attrs.iconClass} href={attrs.href} />
                : <TopologyNodeCard model={model} icon={attrs.icon} iconClass={attrs.iconClass} href={attrs.href} />, this)
        })
        node.select('g.node-capture-status').each(function (d) {
            const capturing = attributes(d.data.wrapped).badges.some(badge => badge.className === 'node-badge-capture')
            if (capturing) {
                const y = -self.topologyRenderedCardHeight(d) / 2
                const key = `capture:${y}`
                if (self.objectCardRenderKeys.get(this) !== key) {
                    self.objectCardRenderKeys.set(this, key)
                    self.reactRoots.render(<TopologyCaptureIndicator y={y} />, this)
                }
            } else {
                self.objectCardRenderKeys.delete(this)
                self.reactRoots.unmount(this)
            }
        })
        node.select('g.node-badges').each(function (d) {
            const badges = select(this).selectAll<SVGGElement, BadgeAttrs>('g.node-badge')
                .data(attributes(d.data.wrapped).badges.filter(badge => badge.className !== 'node-badge-capture'))
            badges.exit().remove()
            const enter = badges.enter().append('g').attr('class', 'node-badge')
            enter.append('rect').attr('width', 24).attr('height', 24).attr('rx', 12)
            enter.append('text')
            const merged = enter.merge(badges)
            merged.attr('class', badge => `node-badge ${badge.className || ''}`)
            merged.select('rect').attr('x', (_, index) => self.topologyLayoutCardWidth(d) / 2 - 24 - index * 28)
                .attr('y', -self.topologyRenderedCardHeight(d) / 2 - 12).attr('fill', badge => badge.fill || '#6975a9')
            merged.select('text').attr('class', badge => badge.iconClass || '')
                .attr('x', (_, index) => self.topologyLayoutCardWidth(d) / 2 - 12 - index * 28)
                .attr('y', -self.topologyRenderedCardHeight(d) / 2 + 6)
                .attr('fill', badge => badge.stroke || 'var(--topology-node-name-wrap-fill)').text(badge => badge.text)
        })
    }

    private syncTopologyRelationEmphasis(hoveredID?: string) {
        if (!this.gHieraLinks || !this.gNodes) return
        const focused = new Set<string>()
        this.d3nodes.forEach(node => { if (node.data.wrapped.state.selected) focused.add(node.data.id) })
        if (hoveredID) focused.add(hoveredID)
        const related = new Set(focused)
        const groupMembers = new Set<string>()
        focused.forEach(id => {
            const group = this.d3nodes.get(id)
            if (group?.data.type !== WrapperType.Group) return
            group.data.wrapped.children.forEach(child => {
                if (this.d3nodes.has(child.id)) { groupMembers.add(child.id); related.add(child.id) }
            })
        })
        const hierarchyAccess = {
            id: (node: D3Node) => node.data.id,
            hidden: (node: D3Node) => node.data.type === WrapperType.Hidden,
            parent: (node: D3Node) => node.parent,
            children: (node: D3Node) => node.children || []
        }
        const cache = this.relationHierarchyIDs || (this.relationHierarchyIDs = new WeakMap())
        const toggle = function (element: Element, name: string, active: boolean) {
            if (element.classList.contains(name) !== active) element.classList.toggle(name, active)
        }
        this.gHieraLinks.selectAll<SVGPathElement, any>('path.hiera-link')
            .each(function (edge) {
                let ids = cache.get(edge)
                if (!ids) { ids = topologyHierarchyEdgeIDs(edge.source, edge.target, hierarchyAccess); cache.set(edge, ids) }
                const hit = focused.has(ids.source) || ids.targets.some(id => focused.has(id) || groupMembers.has(id))
                if (hit) { related.add(ids.source); ids.targets.forEach(id => related.add(id)) }
                toggle(this, 'is-related', hit)
            })
        this.gLinks.selectAll<SVGPathElement, Link>('path.link').each(function (edge) {
            const hit = focused.has(edge.source.id) || focused.has(edge.target.id)
            if (hit) { related.add(edge.source.id); related.add(edge.target.id) }
            toggle(this, 'is-related', hit)
        })
        const scene = this.g.node()
        if (scene) toggle(scene, 'has-relation-focus', focused.size > 0)
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node').each(function (node) { toggle(this, 'is-related', related.has(node.data.id)) })
    }

    private linkClass(d: Link) {
        const directedClass = (d: Link) => {
            var dSource = this.d3nodes.get(d.source.id)
            var dTarget = this.d3nodes.get(d.target.id)

            if (!dSource || !dTarget) {
                return ""
            }

            if (dSource.y === dTarget.y) {
                return dSource.x > dTarget.x ? "directed-inv" : "directed"
            }

            if (dSource.y > dTarget.y || dSource.x > dTarget.x) {
                return "directed-inv"
            }
            return "directed"
        }

        var classes = new Array<string>()
        var attrs = this.renderedLinkAttrs(d)
        return classes.concat("link", attrs.classes, d.data?.KubernetesPodOwnershipGuide ? 'is-kubernetes-pod-owner' : '',
            this.relationshipExplorer?.relationID === d.id ? 'relationship-edge-selected' : '',
            attrs.directed ? this.relationshipExplorer ? 'directed' : directedClass(d) : "").join(" ")
    }

    private renderedLinkAttrs(link: Link): LinkAttrs {
        if (this.relationshipExplorer) {
            const info = relationshipRelation(link)
            const original = this.links.get(link.id)
            const attrs = original ? this.props.linkAttrs(original) : undefined
            return { classes: [`relationship-edge--${info?.type || 'unknown'}`], directed: info?.directed || false,
                label: info?.directed ? '' : attrs?.label || '', icon: '', iconClass: '', href: '',
                trafficNote: `${info?.label || ''} · ${info?.evidence || ''}. 저장 방향은 트래픽 방향이 아닙니다.` }
        }
        // Grouping changes drawing endpoints, not the NICs that collected traffic.
        return this.props.linkAttrs(this.links.get(link.id) || link)
    }

    private linkTrafficTooltip(link: Link): string {
        const original = this.links.get(link.id) || link
        const attrs = this.renderedLinkAttrs(link)
        return `${original.source.data?.Name || original.source.id} → ${original.target.data?.Name || original.target.id}: ${attrs.label}`
            + (attrs.trafficNote ? `\n${attrs.trafficNote}` : '')
    }

    private hasInlineLinkLabel(link: Link): boolean {
        if (!this.renderedLinkAttrs(link).label) return false
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') return true
        const original = this.links.get(link.id) || link
        const endpoints = [original.source, original.target]
        const lldpPort = endpoints.some(node => String(node.data?.Type).toLowerCase() === 'switchport'
            && (node.data?.LLDP?.PortID || String(node.data?.Probe).toLowerCase() === 'lldp'))
        // Keep the overview quiet. A selected physical connection can reveal
        // its measured NIC rate even while the other endpoint is collapsed.
        const visiblePort = endpoints.some(node => String(node.data?.Type).toLowerCase() === 'switchport' && this.d3nodes.has(node.id))
        return !lldpPort || endpoints.every(node => this.d3nodes.has(node.id))
            || !!link.state?.selected || !!original.state?.selected
            || (visiblePort && this.isLinkNodeSelected(link))
    }

    private updateInfrastructureTrafficRoutes(links: Link[]) {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') {
            // Routes may be shared with the worker/result cache. Leaving the
            // layer must not empty the cached Infrastructure scene in place.
            this.infrastructureTrafficRoutes = new Map()
            this.infrastructureTrafficRouteKey = ''
            return
        }
        const nicOwners = infrastructureVirtualNICOwners(Array.from(this.nodes.values()).map(node => ({
            id: node.id, parentID: node.parent?.id, type: String(node.data?.Type || '').toLowerCase(),
            driver: String(node.data?.Driver || '').toLowerCase(), manager: String(node.data?.Manager || '').toLowerCase()
        })))
        const cards = Array.from(this.d3nodes.values()).filter(node =>
            node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root).map(node => {
                const painted = this.topologyLaneItem(node)
                const data = node.data.wrapped.data || {}
                return { id: node.data.id, type: String(data.GroupType || data.Type || '').toLowerCase(), group: node.data.type === WrapperType.Group,
                    ...this.topologyEdgeBounds(node), above: painted.above, below: painted.below, vmOwnerID: nicOwners.get(node.data.wrapped.id) }
            })
        const ids = new Set(cards.map(card => card.id))
        const edges = links.filter(link => ids.has(link.source.id) && ids.has(link.target.id))
            .map(link => ({ id: `relation:${link.id}`, sourceID: link.source.id, targetID: link.target.id }))
        const originalPreferred = this.infrastructureCompactPlan?.routes || new Map<string, CompactRoute>()
        const movedEdges = new Set(edges.filter(edge => this.relocatedSwitchPorts.has(edge.sourceID) || this.relocatedSwitchPorts.has(edge.targetID)
            || !this.topologyRouteFitsRenderedCards(edge.sourceID, edge.targetID)).map(edge => edge.id))
        const preferred = new Map(Array.from(originalPreferred).filter(([id]) => !movedEdges.has(id)))
        const regions = this.infrastructureCompactPlan?.bundles || []
        const key = JSON.stringify([cards, edges, edges.map(edge => preferred.get(edge.id)?.path), regions])
        if (key === this.infrastructureTrafficRouteKey) return
        const routes = this.infrastructureTrafficRouteCache.get(key) || (this.infrastructureGeometry
            ? this.infrastructureGeometry.traffic(key, { kind: 'traffic', cards, edges, preferred, regions })
            : routeInfrastructureTraffic(cards, edges, preferred, regions))
        if (!routes) return false
        this.infrastructureTrafficRouteKey = key
        this.infrastructureTrafficRoutes = routes
        this.infrastructureTrafficRouteCache.delete(key)
        this.infrastructureTrafficRouteCache.set(key, this.infrastructureTrafficRoutes)
        if (this.infrastructureTrafficRouteCache.size > 4) this.infrastructureTrafficRouteCache.delete(this.infrastructureTrafficRouteCache.keys().next().value!)
    }

    private infrastructureTrafficLabelSlots(links: Link[]) {
        const groups = new Map<string, Array<{ id: string; width: number; detail: string }>>()
        links.forEach(link => {
            const route = this.infrastructureTrafficRoutes?.get(`relation:${link.id}`)
            if (!route?.trafficNodeID || !this.hasInlineLinkLabel(link) || this.linkDisplayOpacity(link) === 0) return
            const label = this.renderedLinkAttrs(link).label
            if (!label) return
            const labels = groups.get(route.trafficNodeID) || []
            labels.push({ id: link.id, width: Math.max(76, label.length * 18 + 22),
                detail: this.linkTrafficTooltip(link) })
            groups.set(route.trafficNodeID, labels)
        })
        const slots = new Map<string, { index: number; count: number; width: number; hidden?: boolean; text?: string; detail?: string }>()
        groups.forEach((labels, nodeID) => {
            labels.sort((a, b) => a.id.localeCompare(b.id))
            // A collapsed group may represent dozens of independent interfaces.
            // Show their count, with every actual value in the tooltip, instead
            // of overflowing the free lane or implying a bandwidth aggregate.
            if (labels.length > 6 && this.d3nodes.get(nodeID)?.data.type === WrapperType.Group) {
                const text = `${labels.length}개 연결`, detail = labels.map(label => label.detail).join('\n')
                labels.forEach((label, index) => slots.set(label.id, { index: 0, count: 1, width: text.length * 18 + 22,
                    hidden: index > 0, text, detail }))
                return
            }
            const width = Math.max(...labels.map(label => label.width))
            labels.forEach((label, index) => slots.set(label.id, { index, count: labels.length, width }))
        })
        return slots
    }

    private renderLinks() {
        var linkerCache = new Map<string, any>()
        var visibleCache = new Map<string, any>()
        const paths = new Map<string, string | null | undefined>()

        const resolveEndpoint = (link: Link, side: "source" | "target") => {
            const visibleNode = side === "source" ? link.source : link.target
            const originalID = side === "source" ? link.data?.__sourceNodeID : link.data?.__targetNodeID
            const d3node = this.d3nodes.get(visibleNode.id)
            if (!d3node) {
                return null
            }

            let group = originalID ? this.nodeGroup.get(originalID) : undefined
            let groupChildID = originalID
            if (!group && originalID) {
                let originalNode: Node | undefined = this.nodes.get(originalID)
                while (originalNode) {
                    const parentGroup = this.nodeGroup.get(originalNode.id)
                    if (parentGroup && parentGroup.id === visibleNode.id) {
                        group = parentGroup
                        groupChildID = originalNode.id
                        break
                    }
                    originalNode = originalNode.parent || undefined
                }
            }
            if (!group || group.id !== visibleNode.id || !group.wrapped.state.expanded || !this.isGroupContainerNode(d3node)) {
                return { x: d3node.x, y: d3node.y, node: visibleNode, embedded: false }
            }

            const layout = this.groupContainerDrilldownLayout(group.wrapped.children)
            const networkItem = originalID ? layout.networkItems.find(item => item.node.id === originalID) : undefined
            if (networkItem) {
                return {
                    x: d3node.x - groupContainerWidth / 2 + groupContainerPaddingX + networkItem.x + networkItem.width / 2,
                y: d3node.y + groupContainerGridOffsetY + networkItem.y + networkItem.height / 2,
                    node: visibleNode,
                    embedded: true
                }
            }

            const item = layout.items.find(item => item.node.id === groupChildID)
            if (!item) {
                return { x: d3node.x, y: d3node.y, node: visibleNode, embedded: false }
            }

            return {
                x: d3node.x - groupContainerWidth / 2 + groupContainerPaddingX + item.x + item.width / 2,
                y: d3node.y + groupContainerGridOffsetY + item.y + item.height / 2,
                node: visibleNode,
                embedded: true
            }
        }

        const isVisible = (d: any) => {
            let ok = visibleCache.has(d.id)
            if (ok) {
                return visibleCache.get(d.id)
            }

            let visible = this.isLinkVisible(d)
            visibleCache.set(d.id, visible)

            return visible
        }

        const shouldDrawLink = (d: Link) => {
            // Infrastructure proxy links can become visible on selection alone.
            // Retain their already-computed geometry while transparent: an
            // empty path would wait for the next layout/resize to appear.
            // Group links are excluded from visibleLinks below as before.
            if (this.nodeTagActive.toLowerCase() !== 'kubernetes') return true
            return !this.isContainerProxyLink(d) || this.linkDisplayOpacity(d) > 0
        }

        const linkPath = (d: Link) => {
            if (!paths.has(d.id)) paths.set(d.id, shouldDrawLink(d) ? linker(d) : '')
            return paths.get(d.id)
        }

        const vLinker = linkVertical()
            .x((d: any) => d.x)
            .y((d: any) => d.y)

        const hLinker = (d: any) => {
            var x1 = d.source.x
            var x2 = d.target.x
            var y = d.source.y

            if (Math.abs(x1 - x2) > nodeWidth) {
                let len = x2 - x1
                var points = [
                    { x: x1 - 13, y: y + 35 },
                    { x: x1 + len / 4, y: y + 50 + 0.05 * len },
                    { x: x2 - len / 4, y: y + 50 + 0.05 * len },
                    { x: x2 + 13, y: y + 35 }
                ]
            } else {
                var points = [
                    { x: x1, y: y },
                    { x: x2, y: y }
                ]
            }

            const liner = line()
                .x(d => d.x)
                .y(d => d.y)
                .curve(curveCatmullRom.alpha(0.01))

            return liner(points)
        }

        var wrapperLink = (d: Link, margin: number) => {
            const compact = this.infrastructureTrafficRoutes?.get(`relation:${d.id}`)
                || (this.topologyRouteFitsRenderedCards(d.source.id, d.target.id) ? this.infrastructureCompactPlan?.routes.get(`relation:${d.id}`) : undefined)
            if (compact) return compact.path
            var dSource = resolveEndpoint(d, "source")
            var dTarget = resolveEndpoint(d, "target")

            if (!dSource || !dTarget) {
                return
            }

            if (!dSource.embedded && !dTarget.embedded) {
                const source = this.d3nodes.get(dSource.node.id)!
                const target = this.d3nodes.get(dTarget.node.id)!
                return topologyCardEdge(
                    { x: dSource.x, y: dSource.y, width: this.topologyLayoutCardWidth(source), height: this.topologyRenderedCardHeight(source) },
                    { x: dTarget.x, y: dTarget.y, width: this.topologyLayoutCardWidth(target), height: this.topologyRenderedCardHeight(target) })
            }

            var line = linkerCache.get(d.id)
            if (line) {
                return line
            }

            let endpointMargin = dSource.embedded || dTarget.embedded ? 22 : margin

            let source = dSource
            let target = dTarget
            if (dSource.y === dTarget.y) {
                if (dSource.x > dTarget.x) {
                    source = dTarget, target = dSource
                }

                line = hLinker({
                    source: { x: source.x + endpointMargin, y: source.y, node: d.source },
                    target: { x: target.x - endpointMargin, y: target.y, node: d.target }
                })

                linkerCache.set(d.id, line)

                return line
            }

            if (dSource.y > dTarget.y || dSource.x > dTarget.x) {
                source = dTarget, target = dSource
            }

            if (source.y > target.y) {
                endpointMargin *= -1
            }

            line = vLinker({
                source: { x: source.x, y: source.y + endpointMargin, node: d.source },
                target: { x: target.x, y: target.y - endpointMargin, node: d.target }
            })

            linkerCache.set(d.id, line)

            return line
        }
        const linker = (d: Link) => wrapperLink(d, 55)

        // Prepare collected proxy paths too: selecting a bridge must reveal
        // them immediately, without a new layout or invented group totals.
        var visibleLinks = this.visibleLinks()
        if (this.updateInfrastructureTrafficRoutes(visibleLinks) === false) return

        const linkOverlayClass = (d: Link) => new Array<string>().concat("link-overlay",
            d.state.selected ? "link-overlay-selected" : "").join(" ")

        var linkOverlay = this.gLinkOverlays.selectAll('path.link-overlay')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)
        var linkOverlayEnter = linkOverlay.enter()
            .append('path')
            .attr("id", (d: Link) => "link-overlay-" + d.id)
            .attr("class", linkOverlayClass)
            .attr('d', linkPath)
            .style("opacity", 0)
        linkOverlay.exit().remove()

        linkOverlay = linkOverlay.merge(linkOverlayEnter)

        linkOverlay
            .style("opacity", (d: Link) => {
                const displayOpacity = this.linkDisplayOpacity(d)
                if (displayOpacity === 0) {
                    return 0
                }
                return d.state.selected || this.isLinkNodeSelected(d) || this.isActiveContainerMiniLink(d) ? 1 : 0
            })
            .transition('link-geometry')
            .duration(this.infrastructureLayoutTransition || this.startup?.loading ? 0 : animDuration)
            .attr("d", linkPath)

        var link = this.gLinks.selectAll('path.link')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)

        var linkEnter = link.enter()
            .append('path')
            .attr("id", (d: Link) => "link-" + d.id)
            .attr("class", "link")
            .attr('d', linkPath)
            .style("opacity", 0)
        linkEnter.append('title')
        link.exit().remove()

        link = link.merge(linkEnter)
        link.select('title').text((d: Link) => this.linkTrafficTooltip(d))
        link
            .attr("class", (d: Link) => isVisible(d) ? this.linkClass(d) : 'link')
            .attr('data-relationship-id', (d: Link) => this.relationshipExplorer ? d.id : null)
            .attr('data-source-id', (d: Link) => d.data?.KubernetesPodOwnershipGuide || d.data?.KubernetesStorageBindingLink ? d.source.id : null)
            .attr('data-target-id', (d: Link) => d.data?.KubernetesPodOwnershipGuide || d.data?.KubernetesStorageBindingLink ? d.target.id : null)
            .attr('data-storage-binding', (d: Link) => d.data?.KubernetesStorageBindingLink ? 'true' : null)
            .style("opacity", (d: Link) => this.linkDisplayOpacity(d))
            // Selection only changes opacity. Keep its default interrupt from
            // cancelling the endpoint animation halfway through an expansion.
            .transition('link-geometry')
            .duration(this.infrastructureLayoutTransition || this.startup?.loading ? 0 : animDuration)
            .attr("d", linkPath)

        const linkLabelClass = (d: Link) => new Array<string>().concat("link-label",
            this.renderedLinkAttrs(d).classes,
            this.isLinkNodeSelected(d) ? "link-label-priority" : "").join(" ")

        const branchLabelSlots = this.infrastructureTrafficLabelSlots(visibleLinks)
        const linkLabelPosition = (d: Link) => {
            const compact = this.infrastructureTrafficRoutes?.get(`relation:${d.id}`) || this.infrastructureCompactPlan?.routes.get(`relation:${d.id}`)
            if (compact) {
                const width = Math.max(76, (branchLabelSlots.get(d.id)?.text || this.renderedLinkAttrs(d).label || '').length * 18 + 22)
                const cards = Array.from(this.d3nodes.values()).filter(node => node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root)
                    .map(node => ({ id: node.data.id, group: node.data.type === WrapperType.Group, ...this.topologyEdgeBounds(node) }))
                const label = compactTrafficLabel(compact, width, cards, branchLabelSlots.get(d.id))
                if (label) return label
            }
            const dSource = resolveEndpoint(d, "source")
            const dTarget = resolveEndpoint(d, "target")

            if (!dSource || !dTarget) {
                return { x: 0, y: 0 }
            }

            const x1 = dSource.x
            const y1 = dSource.y
            const x2 = dTarget.x
            const y2 = dTarget.y
            const dx = x2 - x1
            const dy = y2 - y1
            const len = Math.sqrt(dx * dx + dy * dy) || 1
            const mx = (x1 + x2) / 2
            const my = (y1 + y2) / 2

            let ox = 0
            let oy = 0

            if (Math.abs(dx) < nodeWidth * 0.35) {
                ox = 36
            } else if (Math.abs(dy) < nodeHeight * 0.2) {
                oy = -34
            } else {
                ox = (-dy / len) * 34
                oy = (dx / len) * 34
            }

            const label = this.renderedLinkAttrs(d).label || ""
            const labelWidth = Math.max(76, label.length * 18 + 22)
            const labelHeight = 42
            const intersects = (
                ax: number,
                ay: number,
                aw: number,
                ah: number,
                bx: number,
                by: number,
                bw: number,
                bh: number
            ) => Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh

            const countOverlaps = (x: number, y: number) => {
                let count = 0
                for (const node of this.d3nodes.values()) {
                    if (node.data.type === WrapperType.Hidden) {
                        continue
                    }

                    const overlapsNodeCard = intersects(x, y, labelWidth, labelHeight, node.x, node.y,
                        this.topologyLayoutCardWidth(node) + 16, this.topologyLayoutCardHeight(node) + 16)
                    if (overlapsNodeCard) {
                        count++
                    }
                }
                return count
            }

            const isMostlyVertical = Math.abs(dx) < nodeWidth * 0.35
            const candidates = isMostlyVertical ? [
                { x: mx - 64, y: my },
                { x: mx + 64, y: my },
                { x: mx - 96, y: my },
                { x: mx + 96, y: my },
                { x: mx - 64, y: my + 42 },
                { x: mx + 64, y: my + 42 },
                { x: mx - 64, y: my - 42 },
                { x: mx + 64, y: my - 42 }
            ] : [
                { x: mx + ox, y: my + oy },
                { x: mx - ox, y: my - oy },
                { x: mx + ox * 1.6, y: my + oy * 1.6 },
                { x: mx - ox * 1.6, y: my - oy * 1.6 },
                { x: mx, y: my - 54 },
                { x: mx, y: my + 54 }
            ]

            // The old fixed offsets were sized for short cards. With resource
            // cards they can all remain underneath a node in the nodes layer.
            const sourceCard = this.d3nodes.get(dSource.node.id)!
            const targetCard = this.d3nodes.get(dTarget.node.id)!
            const outerX = Math.max(this.topologyLayoutCardWidth(sourceCard), this.topologyLayoutCardWidth(targetCard)) / 2 + labelWidth / 2 + 18
            const outerY = Math.max(this.topologyLayoutCardHeight(sourceCard), this.topologyLayoutCardHeight(targetCard)) / 2 + labelHeight / 2 + 18
            candidates.push(
                { x: mx, y: my - outerY }, { x: mx, y: my + outerY },
                { x: mx - outerX, y: my }, { x: mx + outerX, y: my }
            )

            let best = candidates[0]
            let bestOverlapCount = countOverlaps(best.x, best.y)
            for (const candidate of candidates.slice(1)) {
                const overlapCount = countOverlaps(candidate.x, candidate.y)
                if (overlapCount < bestOverlapCount) {
                    best = candidate
                    bestOverlapCount = overlapCount
                    if (bestOverlapCount === 0) {
                        break
                    }
                }
            }

            return best
        }

        const self = this
        var linkLabel = this.gLinkLabels.selectAll('g.link-label')
            .interrupt()
            // Selection updates opacity without rebuilding the scene. Keep
            // measured labels mounted so a click can reveal their actual rate.
            .data(visibleLinks.filter((d: Link) => shouldDrawLink(d) && this.renderedLinkAttrs(d).label && !branchLabelSlots.get(d.id)?.hidden), (d: Link) => d.id)

        if (this.raisedLinkLabelID && !visibleLinks.some((d: Link) => d.id === this.raisedLinkLabelID && this.hasInlineLinkLabel(d))) {
            this.clearRaisedLinkLabel()
        }

        var linkLabelEnter = linkLabel.enter()
            .append('g')
            .attr("class", linkLabelClass)
            .attr("id", (d: Link) => "link-label-" + d.id)
            .style("opacity", (d: Link) => this.linkLabelOpacity(d))
        linkLabelEnter.append('rect')
            .attr("class", "link-label-bg")
            .attr("rx", 7)
            .attr("ry", 7)
        linkLabelEnter.append('text')
            .attr("class", "link-label-text")
            .attr("text-anchor", "middle")
            .attr("dy", "0.35em")
            .text((d: Link) => branchLabelSlots.get(d.id)?.text || this.renderedLinkAttrs(d).label)
        linkLabelEnter.append('title')
        linkLabel.exit().remove()

        const labelPositions = new Map<string, { x: number; y: number }>()
        linkLabel = linkLabel.merge(linkLabelEnter)
        linkLabel
            .attr("class", linkLabelClass)
            .style("opacity", (d: Link) => this.linkLabelOpacity(d))
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d, true))
            .attr("transform", (d: Link) => {
                const position = linkLabelPosition(d)
                labelPositions.set(d.id, position)
                return `translate(${position.x},${position.y})`
            })
            .on("click", function (d: Link) {
                self.raiseLinkLabel(this as SVGGElement, d)
            })
        linkLabel.select('text').text((d: Link) => branchLabelSlots.get(d.id)?.text || this.renderedLinkAttrs(d).label)
        linkLabel.select('title').text((d: Link) => {
            const summary = branchLabelSlots.get(d.id)?.detail
            if (summary) return summary
            return this.linkTrafficTooltip(d)
        })
        const labelBounds: Array<{ element: SVGGElement; bb: DOMRect; link: Link }> = []
        linkLabel.each(function (d: Link) {
            const label = select(this)
            const text = label.select("text").node() as SVGTextElement | null
            if (!text) {
                return
            }

            const bb = text.getBBox()
            labelBounds.push({ element: this as SVGGElement, bb, link: d })
        })
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            const cards = Array.from(this.d3nodes.values())
                .filter(node => node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root)
                .map(node => ({ id: node.data.id, ...this.topologyEdgeBounds(node) }))
            // Selection can reveal a transparent label without rebuilding the
            // tree. Reserve its space now so that highlighting stays safe too.
            const separated = separateTrafficLabels(labelBounds
                .map(({ bb, link }) => ({ id: link.id,
                    x: labelPositions.get(link.id)!.x + bb.x + bb.width / 2,
                    y: labelPositions.get(link.id)!.y + bb.y + bb.height / 2,
                    width: bb.width + 20, height: bb.height + 12,
                    route: this.infrastructureTrafficRoutes.get(`relation:${link.id}`)
                        || this.infrastructureCompactPlan?.routes.get(`relation:${link.id}`) })), cards)
            labelBounds.forEach(({ element, bb, link }) => {
                const point = separated.get(link.id)
                if (point) select(element).attr('transform',
                    `translate(${point.x - bb.x - bb.width / 2},${point.y - bb.y - bb.height / 2})`)
            })
        }
        // Read all text bounds before changing any rects; interleaving them
        // forces the SVG layout to flush once per traffic label.
        labelBounds.forEach(({ element, bb }) => {
            select(element).select("rect")
                .attr("x", bb.x - 10)
                .attr("y", bb.y - 6)
                .attr("width", bb.width + 20)
                .attr("height", bb.height + 12)
        })

        var linkWrap = this.gLinkWraps.selectAll('path.link-wrap')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)
        linkWrap.exit().remove()
        let hoveredCompactLink: Link | undefined
        const compactHitLink = (fallback: Link): Link => {
            if (!this.infrastructureTrafficRoutes.size && !this.infrastructureCompactPlan?.wrappedVMs) return fallback
            const point = mouse(this.g.node())
            const candidates = visibleLinks.filter(link => isVisible(link) && shouldDrawLink(link))
                .map(link => ({ id: link.id, route: (this.infrastructureTrafficRoutes.get(`relation:${link.id}`) || this.infrastructureCompactPlan?.routes.get(`relation:${link.id}`))! })).filter(item => !!item.route)
            const id = nearestCompactEdge(candidates, { x: point[0], y: point[1] })
            return visibleLinks.find(link => link.id === id) || fallback
        }
        var linkWrapEnter = linkWrap.enter()
            .append('path')
            .attr("class", "link-wrap")
            .attr('d', linkPath)
        linkWrap = linkWrap.merge(linkWrapEnter)
        linkWrap
            .on("click", (d: Link) => this.linkClicked(compactHitLink(d)))
            .on("mouseover", (d: Link) => {
                const focused = compactHitLink(d)
                hoveredCompactLink = focused
                if (isVisible(focused)) {
                    select("#link-overlay-" + focused.id)
                        .style("opacity", 1)
                }
            })
            .on("mouseout", (d: Link) => {
                const focused = hoveredCompactLink || d
                hoveredCompactLink = undefined
                if (!focused.source.state.selected && !focused.target.state.selected) {
                    select("#link-overlay-" + focused.id)
                        .style("opacity", (link: Link) => link.state.selected ? 1 : 0)
                }
            })
        linkWrap
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d))
            .transition('link-geometry')
            .duration(this.infrastructureLayoutTransition || this.startup?.loading ? 0 : animDuration)
            .attr("d", linkPath)

        this.syncContainerMiniCardActiveClass()
    }

    private unmountNodeContent(element: Element) {
        const id = element.getAttribute('id')?.replace(/^node-/, '')
        if (id) this.hoverPreviewCards.delete(id)
        select(element).selectAll<Element, unknown>('g.node-object-content, g.node-exco, g.node-capture-status, div.node-group-navigator-root')
            .each((_d, index, elements) => {
                this.objectCardRenderKeys.delete(elements[index])
                this.reactRoots.unmount(elements[index])
            })
    }

    private pruneGroupState() {
        this.groupStateOwners.forEach((ownerID, groupID) => {
            const members = this.groupStateMembers.get(groupID)
            const hasOwner = ownerID === 'root' || this.nodes.has(ownerID)
            const hasMembers = !members || Array.from(members).some(id => this.nodes.has(id))
            if (hasOwner && hasMembers) return
            this.groupStateOwners.delete(groupID)
            this.groupStateMembers.delete(groupID)
            this.groupStates.delete(groupID)
            this.groupNavigatorFilters.delete(groupID)
            this.groupNavigatorRenderKeys.delete(groupID)
            this.kubernetesProblemsGroupSnapshot?.delete(groupID)
        })
    }

    private scheduleLLDPExpiry() {
        if (this.lldpExpiryTimer !== undefined) window.clearTimeout(this.lldpExpiryTimer)
        this.lldpExpiryTimer = undefined
        const delay = nextLLDPExpiryDelay(this.links.values())
        if (delay === undefined) return
        this.lldpExpiryTimer = window.setTimeout(() => {
            this.lldpExpiryTimer = undefined
            this.invalidated = true
            this.renderTree()
        }, delay)
    }

    private deferProblemViewportRender(): boolean {
        if (!this.problemViewportMoving && !this.viewportGestureActive) return false
        this.problemViewportRenderPending = true
        return true
    }

    private finishProblemViewportMove() {
        this.problemViewportMoving = false
        if (!this.problemViewportRenderPending || this.problemViewportRenderFrame) return
        this.problemViewportRenderFrame = window.requestAnimationFrame(() => {
            this.problemViewportRenderFrame = 0
            if (this.problemViewportMoving || this.viewportGestureActive) return
            this.problemViewportRenderPending = false
            this.renderTree()
        })
    }

    renderTree() {
        if (this.startup?.loading && this.topologySyncInProgress) return
        if (this.startup) this.reactRoots.setStaged(this.startup.loading)
        if (this.startup?.loading) this.startup.invalidate()
        // Keep receiving data during every pan/zoom, but paint the latest
        // scene once on release instead of rebuilding it beneath the gesture.
        if (this.deferProblemViewportRender()) return
        if (this.relationshipExplorer && !this.nodes.has(this.relationshipExplorer.anchorID)) {
            this.closeRelationshipExplorer(); return
        }
        if (this.relationshipExplorer) {
            if (!this.relationGraphCache) this.relationGraphCache = new TopologyRelationGraph(this.nodes, this.collectedRelations.values())
            const view = this.relationshipExplorer
            this.relationshipNeighborhood = this.relationGraphCache.neighborhood(view.anchorID, view.hops, view.types, view.limit, Date.now(), this.nodeTagActive.toLowerCase() === 'kubernetes' ? 'kubernetes' : 'infrastructure')
        }
        this.infrastructureGeometry?.beginFrame()
        // Preflight against a new hierarchy, keeping the last committed SVG
        // and its matching endpoints interactive until both worker passes are
        // ready. Never paint new cards with routes from an older scene.
        const presentation = {
            d3nodes: this.d3nodes, groups: new Map(this.groups), nodeGroup: new Map(this.nodeGroup),
            infrastructureCompactPlan: this.infrastructureCompactPlan,
            infrastructureCompactKey: this.infrastructureCompactKey,
            infrastructureCompactVMKey: this.infrastructureCompactVMKey,
            infrastructureCompactResultKey: this.infrastructureCompactResultKey,
            infrastructureSceneLayout: this.infrastructureSceneLayout,
            infrastructureTrafficRouteKey: this.infrastructureTrafficRouteKey,
            infrastructureTrafficRoutes: this.infrastructureTrafficRoutes,
            relocatedSwitchPorts: new Set(this.relocatedSwitchPorts)
        }
        const retainPresentation = () => { Object.assign(this, presentation); this.visibleLinksCache = undefined }
        this.scheduleLLDPExpiry()
        this.cardWidthCache = new WeakMap()
        this.cardHeightCache = new WeakMap()
        // Group expansion can replace a proxy group endpoint with an individual
        // child node, so visible links must follow the newly rendered tree.
        this.visibleLinksCache = undefined
        this.pruneGroupState()
        const resourceMetricsIndex = this.updateLayerCardLayouts()
        // Weights can change as resources are replaced. Historical weights
        // otherwise add redundant normalization passes on every refresh.
        this.weights = Array.from(new Set(Array.from(this.nodes.values(), node => node.getWeight())))
            .sort((a, b) => a - b)

        var normRoot = this.normalizeTree(this.root)

        var root = hierarchy(normRoot)
        // Reserve the width actually rendered, including secondary labels and
        // the stacked backplates of proxy groups, before flextree places cards.
        root.each((node: D3Node) => {
            if (this.nodeTagActive.toLowerCase() === 'kubernetes'
                ? this.relationshipExplorer || this.props.kubernetesNodeView === 'objects'
                : (this.relationshipExplorer || this.props?.infrastructureNodeView === 'objects') && !['k8s', 'kubernetes'].includes(String(node.data.wrapped.data?.Manager || '').toLowerCase())) {
                // One stable step for hidden alignment wrappers and visible
                // objects. Existing lane clearance still reserves traffic and
                // captions; zoom never changes these dimensions or relayouts.
                node.data.size[1] = 240
            }
            if (node.data.type === WrapperType.Hidden || node.data.wrapped === this.root) return
            const backplate = node.data.type === WrapperType.Group && !topologyGroupFullyExpanded(node.data.wrapped) ? topologyGroupStackOffset : 0
            node.data.size[0] = (this.relationshipExplorer || this.props?.infrastructureNodeView && this.props.infrastructureNodeView !== 'cards' || this.props?.kubernetesNodeView === 'objects') && this.usesCompactObjectNode(node)
                ? this.topologyLayoutCardWidth(node) + backplate + topologySiblingCardGap
                : Math.max(node.data.size[0], this.topologyLayoutCardWidth(node) + backplate + topologySiblingCardGap)
        })
        const layoutKey = this.infrastructureSceneLayoutKey(root)
        const retainedLayout = layoutKey && this.infrastructureSceneLayout?.key === layoutKey
            ? this.infrastructureSceneLayout.positions : undefined
        if (retainedLayout) {
            root.each(node => { const point = retainedLayout.get(node.data.id)!
                node.x = point.x; node.y = point.y })
        } else {
            this.tree(root)
            this.separateTopologyLanes(root)
            // Full-view VM centering assumes complete ownership subtrees. In a
            // filtered neighborhood a NIC and its VM can be peers. Keep their
            // disjoint flextree slots rather than centering a VM over that NIC.
            if (!this.relationshipExplorer) this.compactVmLayerLayout(root)
            this.compactHostSubtreeLayout(root)
            this.layoutKubernetesNamespaces(root)
            this.separateTopologyBranches(root)
        }

        // update d3nodes cache
        this.d3nodes = new Map<string, D3Node>()
        root.each(node => {
            this.d3nodes.set(node.data.id, node)
        })

        if (!retainedLayout) {
            if (this.applyInfrastructureCompactLayout(root) === false) { retainPresentation(); return }
            // Retain the base positions; connection sorting below may move
            // switch ports as automatic/manual mappings actually change.
            this.infrastructureSceneLayout = layoutKey ? { key: layoutKey,
                positions: new Map((root.descendants() as D3Node[]).map(node => [node.data.id, { x: node.x, y: node.y }])) } : undefined
        }
        this.layoutSwitchPortsByConnection(root)
        if (this.infrastructureGeometry && this.updateInfrastructureTrafficRoutes(this.visibleLinks()) === false) {
            retainPresentation(); return
        }
        this.infrastructureGeometry?.finishFrame()
        if (this.infrastructureGeometry && this.infrastructureCompactPlan
            && this.infrastructureCompactResultKey !== presentation.infrastructureCompactResultKey) {
            const { wrappedVMs, rowCount, reason } = this.infrastructureCompactPlan
            this.props.onInfrastructureVMLayoutResult?.({ wrappedVMs, rowCount, reason })
        }

        const previousTransition = this.infrastructureLayoutTransition
        const presentationChange = this.infrastructurePresentationChangePending
        if (this.branchViewportAnchor || presentationChange) this.infrastructureLayoutTransition = true
        this.g.classed('is-infrastructure-scene', this.nodeTagActive.toLowerCase() !== 'kubernetes')
        this.g.classed('is-relationship-explorer', !!this.relationshipExplorer)
        this.g.classed('is-kubernetes-scene', this.nodeTagActive.toLowerCase() === 'kubernetes')
        this.renderLevels()
        this.renderHieraLinks(root)
        this.renderNodes(root, false, resourceMetricsIndex)
        this.renderGroups()
        this.renderLinks()
        // A zero-duration D3 transition still starts on its next timer frame.
        // Commit those final SVG positions before moving the camera; otherwise
        // one frame combines the old cards with the new viewport translation.
        // The worker may resume after relayoutInfrastructureVMs returned.
        // Keep a view switch instant through that resume, so new card borders
        // never accompany paths still interpolating from the old dimensions.
        if (this.branchViewportAnchor || presentationChange) timerFlush()
        if (this.relationshipReturnViewport) {
            this.svg.call(this.zoom.transform, this.relationshipReturnViewport)
            this.relationshipReturnViewport = undefined
        }
        this.infrastructurePresentationChangePending = false
        this.infrastructureLayoutTransition = previousTransition
        if (this.branchViewportAnchor) this.restoreGroupViewport()
        this.refreshTopologyNodeFocus()
        this.applyTopologyNodeFocus()
        this.syncTopologyRelationEmphasis()

        this.syncResourceData()
        this.hoverPreview?.validate(id => this.d3nodes.has(id))
        this.invalidated = false
        if (this.infrastructureDeferredFit) this.zoomFit()
        else if (this.zoomFitPending) this.zoomFitAfterRender(this.zoomFitMinScale, this.zoomFitMaxScale, this.zoomFitAnchor)
        this.startup?.settle(async () => {
            await this.reactRoots.whenIdle()
            await document.fonts?.ready
        }, () => !this.topologySyncInProgress && !this.infrastructureGeometry?.waiting && !this.zoomFitPending
            && !(this.svg?.node() as any)?.__transition)
    }

    private createResourceMetricsIndex(allNodes = Array.from(this.nodes.values())) {
        return createTopologyResourceMetricsIndex(allNodes, resource => {
            const ref = this.resourceRefs.get(resource.id)
            return { detail: this.resourceData?.get(ref?.detail), summary: this.resourceData?.get(ref?.summary),
                wall: this.resourceData?.get(ref?.wall), nodeVM: ref?.nodeVM }
        }, resource => topologyKubernetesCluster(resource, this.props.kubernetesClusters)?.id)
    }

    private kubernetesMetricsLayoutSignature(index: ReturnType<typeof createTopologyResourceMetricsIndex>) {
        return Array.from(this.nodes.values()).filter(node => String(node.data?.Manager).toLowerCase() === 'k8s'
            && ['node', 'pod', 'deployment', 'statefulset', 'daemonset', 'job', 'cronjob'].includes(String(node.data?.Type).toLowerCase()))
            .map(node => `${node.id}:${String(node.data?.Type).toLowerCase() === 'node' ? index.nodeResourceRowHeight(node) : index.metricsAvailable(node) ? 1 : 0}`).join('|')
    }

    private updateLayerCardLayouts() {
        const allNodes = Array.from(this.nodes.values())
        const metricsIndex = this.createResourceMetricsIndex(allNodes)
        this.kubernetesMetricLayoutKey = this.kubernetesMetricsLayoutSignature(metricsIndex)
        const index = getMoldNetworkIndex(this.props.vmNetworkMap, this.props.vmDetailMap)
        this.layerCardLayouts = topologyLayerCardLayouts(allNodes.map(node => ({ node,
            name: this.topologyResourceDisplayName(node), networkSummary: this.topologyCardNetworkSummary(node),
            networkCount: moldVMNetworkCount(node, index),
            ...(String(node.data?.Manager).toLowerCase() === 'k8s' && String(node.data?.Type).toLowerCase() === 'node'
                ? { nodeResourceRowHeight: metricsIndex.nodeResourceRowHeight(node) } : {}),
            ...(String(node.data?.Manager).toLowerCase() === 'k8s' ? { kubernetesMetricsAvailable: metricsIndex.metricsAvailable(node) } : {}) })))
        return metricsIndex
    }

    render() {
        const explorer = this.relationshipExplorer, neighborhood = this.relationshipNeighborhood
        const selected = Array.from(this.nodes.values()).find(node => node.state.selected && !node.data?.IsTopologyGroup && node !== this.root)
        const relationshipInfos = explorer && neighborhood ? Array.from(neighborhood.linkIDs).reduce<RelationshipExplorerInfo[]>((infos, id) => {
            const relation = this.collectedRelations.get(id), info = relation && relationshipRelation(relation)
            if (relation && info) infos.push({ id, source: this.displayedNodeName(relation.source as Node), target: this.displayedNodeName(relation.target as Node),
                relation: String(relation.data.RelationType), label: info.label, evidence: info.evidence, directed: info.directed,
                ...(kubernetesRelationNode(relation.source) ? { sourceIdentity: kubernetesObjectIdentity(relation.source), targetIdentity: kubernetesObjectIdentity(relation.target) } : {}) })
            return infos
        }, []) : []
        const inspectedRelation = relationshipInfos.find(relation => relation.id === explorer?.relationID)
        const connectionFocus = this.topologyNodeFocus?.mode === 'connections' ? this.topologyNodeFocus : null
        const problemFocus = this.topologyNodeFocus?.mode === 'problem-navigation' ? this.topologyNodeFocus : null
        const emptyKubernetesLayer = this.nodeTagActive.toLowerCase() === 'kubernetes'
            && !Array.from(this.nodes.values()).some(node =>
                node.tags.some(tag => tag.toLowerCase() === 'kubernetes')
                && (!this.props.nodeVisible || this.props.nodeVisible(node)))
        return (
            <div
                className={`netdive-topology-canvas ${this.props.className || ''}`}
                data-canvas-pattern={this.props.canvasPattern || 'plain'} data-topology-theme={this.props.topologyTheme || 'light'}
                ref={node => this.svgDiv = node}
                style={{ ...topologyComponentVariables, position: 'relative' }}
            >
                <ResizeObserver
                    onResize={(rect) => { this.onResize(rect) }} />
                <TopologyStartup ref={startup => { this.startup = startup || undefined }} onReady={() => {
                    this.reactRoots.setStaged(false); this.forceUpdate()
                }} />
                <TopologyHoverPreview ref={preview => { this.hoverPreview = preview || undefined }}
                    getZoom={() => this.currentZoom()} onInspect={id => {
                        const node = this.d3nodes.get(id)
                        if (node) this.nodeClicked(node)
                    }} />
                {explorer && neighborhood && <RelationshipExplorerControls
                    kubernetes={this.nodeTagActive.toLowerCase() === 'kubernetes'} labels={relationshipLabels(this.nodeTagActive.toLowerCase() === 'kubernetes')}
                    name={this.displayedNodeName(this.nodes.get(explorer.anchorID)!)} hops={explorer.hops} types={explorer.types}
                    nodes={neighborhood.nodeIDs.size} edges={neighborhood.linkIDs.size} omitted={neighborhood.omittedNodes}
                    unknown={neighborhood.unknownRelations} truncated={neighborhood.truncated} relation={inspectedRelation}
                    relations={relationshipInfos} onRelation={id => this.selectLink(id, true)}
                    selectedName={selected && selected.id !== explorer.anchorID ? this.displayedNodeName(selected) : undefined}
                    onHops={hops => { explorer.hops = hops; explorer.relationID = undefined; this.refreshRelationshipExplorer() }}
                    onTypes={types => { explorer.types = types; explorer.relationID = undefined; this.refreshRelationshipExplorer() }}
                    onMore={() => { explorer.limit += 100; this.refreshRelationshipExplorer() }}
                    onAnchor={() => { if (selected) this.openRelationshipExplorer(selected.id) }}
                    onExit={() => this.closeRelationshipExplorer()} onFit={() => this.zoomFit()} />}
                {emptyKubernetesLayer && <div
                    className="topology-empty-layer"
                    role="status"
                    aria-live="polite">
                    {this.props.emptyKubernetesContent || <React.Fragment>
                        <strong>표시할 Kubernetes 리소스가 없습니다.</strong>
                        <span>클러스터가 연결되거나 수집되면 이 화면에 자동으로 표시됩니다.</span>
                    </React.Fragment>}
                </div>}
                {problemFocus && !this.props.problemPanelOpen && <TopologyProblemContext
                    name={String(this.nodes.get(problemFocus.focusedNodeID)?.data?.Name || problemFocus.focusedNodeName)}
                    typeLabel={problemFocus.problemContext?.typeLabel}
                    scope={problemFocus.problemContext?.scope}
                    clusterName={problemFocus.problemContext?.clusterName}
                    namespace={problemFocus.problemContext?.namespace}
                    status={problemFocus.problemContext?.status}
                    reason={problemFocus.problemContext?.reason}
                    collectedAt={this.nodes.has(problemFocus.focusedNodeID) ? lastCollectionTime(this.nodes.get(problemFocus.focusedNodeID)!) : '확인 불가'}
                    related={problemFocus.problemContext?.related || []}
                    onClear={() => this.clearTopologyNodeFocus()}
                    onCenter={() => {
                        const node = this.nodes.get(problemFocus.focusedNodeID)
                        if (node) this.centerNode(node)
                    }}
                    onReturn={() => this.props.onReturnToProblems?.()}
                    onInspect={() => {
                        const node = this.nodes.get(problemFocus.focusedNodeID)
                        if (node) this.props.onProblemResourceNavigate?.(node)
                    }}
                    onRelated={id => {
                        const node = this.nodes.get(id)
                        if (node) this.props.onProblemResourceNavigate?.(node)
                    }} />}
                {connectionFocus && <div
                    className="topology-connection-focus-status"
                    role="status"
                    aria-live="polite">
                    <NodeIndexOutlined
                        className="topology-connection-focus-status__icon"
                        aria-hidden="true" />
                    <span className="topology-connection-focus-status__label">연결 관계 강조</span>
                    <span className="topology-connection-focus-status__separator" aria-hidden="true" />
                    <span className="topology-connection-focus-status__name" title={connectionFocus.focusedNodeName}>
                        {connectionFocus.focusedNodeName}
                    </span>
                    <Segmented<ConnectionScope> size="small" aria-label="연결 관계 강조 범위"
                        value={connectionFocus.connectionScope || 'direct'} onChange={scope => this.setConnectionScope(scope)}
                        options={[{ value: 'direct', label: '직접 연결' }, { value: 'all', label: '전체 연결' }]} />
                    <span className="topology-connection-focus-status__count">{connectionEvidenceLabel(this.nodes.get(connectionFocus.focusedNodeID), (connectionFocus.canonicalNodeIDs?.size || 1) - 1)}{connectionFocus.truncated ? ' · 일부' : ''}</span>
                    <Tooltip title={<div>수집된 실제 관계를 강조합니다. 통신 경로나 장애 전파를 뜻하지 않습니다.
                        <div>{Math.max(0, (connectionFocus.canonicalNodeIDs?.size || 1) - 1)}개 관련 자원 · 화면에 숨겨진 자원 {connectionFocus.hiddenNodeCount || 0}개</div>
                        {!!connectionFocus.hiddenNodeCount && <div>접힌 그룹 강조는 그 안에 관련 자원이 있음을 뜻하며 그룹 전체가 관련되었다는 의미는 아닙니다.</div>}
                        {(connectionFocus.canonicalNodeIDs?.size || 1) === 1 && <div>현재 수집 그래프에 관계가 없습니다. 미수집·관계 미확인은 실제 연결 없음과 다릅니다.</div>}
                        {!!connectionFocus.unknownRelations && <div>미분류 관계는 직접 연결만 포함하고 더 확장하지 않습니다.</div>}
                        {connectionFocus.truncated && <div>큰 그래프의 안전 한도(500개 자원·10,000회 검사·32단계)에 도달해 일부 범위만 표시합니다.</div>}
                    </div>}><Button type="text" size="small" icon={<InfoCircleOutlined />} aria-label="연결 관계 강조 안내" /></Tooltip>
                    <span className="topology-connection-focus-status__actions">
                        <span className="topology-connection-focus-status__exit-hint">
                            <kbd className="topology-connection-focus-status__keycap">ESC</kbd>
                        </span>
                        <Button type="text" size="small" className="topology-connection-focus-status__release"
                            aria-label="연결 관계 강조 해제"
                            title="연결 관계 강조 해제"
                            onClick={() => this.clearTopologyNodeFocus()}>
                            해제
                        </Button>
                    </span>
                </div>}
            </div>
        )
    }
}
