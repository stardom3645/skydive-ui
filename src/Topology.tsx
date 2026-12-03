import { infrastructurePortLayoutTargets } from './InfrastructurePortMapping'
import { switchPortConnectionPositions, SwitchPortSlot } from './InfrastructureSwitchPortLayout'
import { astraVirtualRouterIconHref, virtualRouterIconHref, virtualRouterIconPath } from './VirtualRouterIcon'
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
import { topologyGroupRegions, topologyHostLaneOwner, topologyHostLanePath, TopologyGroupRegion, TopologyRegionBand } from './TopologyGroupRegions'
import { kubernetesNamespaceOffsets, kubernetesNamespaceRegions, KubernetesNamespaceRegionNode } from './KubernetesNamespaceRegions'
import { topologyGroupTileFamily, topologyLayerGlyph, topologyLayerSpotlightGlyph, topologyLayerTitleLines, WEIGHT_PHY_NIC, WEIGHT_SYSTEM_VMS } from './TopologyLayerIcons'
import { OpenNICCurve, OpenNICInk, topologyCollapsedFanoutEnabled, topologyCollapsedFanoutGeometry, topologyOpenNICCurves, topologySwitchBundleGeometry } from './TopologySwitchBundles'
import { topologyLayerGuide, LayerGuideLayout, layerGuideIconPixels, layerGuideCompactHeight,
    layerGuideStackedCompactHeight, layerGuideStackedIconPixels, layerGuideTickRowHeight } from './TopologyLayerGuide'
import { TopologyReactRoots } from './TopologyReactRoots'
import { TopologyStartup } from './TopologyStartup'
import { groupViewportTranslation } from './TopologyGroupViewport'
import { topologyObjectDensity, topologyObjectIconGeometry, topologyObjectEnclosures, topologyObjectLabelWidths,
    topologyInfrastructureOverviewScale, topologyOverviewNameFits, topologyStandaloneRole } from './TopologyObjectField'
import { topologyFieldLayout, topologyFieldConnection, topologyFieldRegionPath, TopologyFieldPlan, FieldMemberGrids } from './TopologyFieldLayout'
import { topologyFieldRelations } from './TopologyFieldRelations'
import { topologyUsesHostLanes, topologySpaceMode, topologyStructureLayoutKey, TopologyStructureMode } from './TopologyStructureCompare'
import type { SwitchPortGridColumns } from './TopologyStructureCompare'
import { topologyStructureFocus, StructureFocusIdentity } from './TopologyStructureFocus'
import type { StaggeredGroupResult } from './TopologyStaggeredGroups'
import { topologyCurveControlPoints, topologyLabelBottomAnchor, topologyLabelSafeCurve, TopologyLabelEndpoint, TopologyLabelTerminal, TopologyTextBounds } from './TopologyLabelConnection'
import { BundleBranch, topologyBundleBranches, topologyBundleBranchPath, topologyEdgePrimaryAction } from './TopologyEdgeBundle'
import { FanoutMember, FanoutScope, FanoutStroke, topologyFanoutJunctions, topologyFanoutPadding,
    topologyMoveFanoutJunctions, topologyDirectionalBranch, topologyFanoutTrunk, topologySharedFanout } from './TopologyEdgeFanout'
import { topologyAggregationBottomAnchor, topologyExpandedRelationPorts, topologyRepresentativeDirectFirstEnabled, TopologySmartRoutingScene, TopologyRoutingOptions } from './TopologySmartRouting'
import { timerFlush } from 'd3-timer'
import { animateBranchPaint, captureBranchPaint } from './TopologyBranchMotion'
import { TopologyCaptureIndicator } from './TopologyCaptureIndicator'
import { TopologyNodeCard } from './TopologyNodeCard'
import { topologyLinkTraffic } from './TopologyLinkTraffic'
import { TopologyObjectNode, InfrastructureNodeView, INFRASTRUCTURE_OBJECT_SIZE, infrastructureObjectNodeEnabled, infrastructureObjectNodeSize, infrastructureObjectLayoutSize, framedStack, harmonyStack } from './InfrastructureObjectNode'
import { topologyBadgeCollisionProbe, TopologySeparationEdge } from './TopologyEdgeSeparation'
import { topologyNearestOriginalStroke, TopologyRouteIcon } from './TopologyNodeAvoidance'
import { topologyDerivedRoutes } from './TopologyDerivedRouting'
import { topologyAstraIconDesign } from './TopologyAstraIcon'
import { topologyTokens, topologyComponentVariables, TopologyCanvasPattern } from './design-system/TopologyTokens'
import './design-system/TopologyCanvas.css'
import { TopologyHoverPreview, TopologyHoverPreviewCard, RelationshipPreviewOverview } from './TopologyHoverPreview'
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
import { TopologyRelationGraph, connectionEvidenceLabel, ConnectionScope, RelationEdge, RelationshipNeighborhood, topologySummaryNeighborhood } from './TopologyRelationTraversal'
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
import { topologyAsymmetricNICSummaryEnabled, topologyRelationPresentation, topologyRelationRevealPlan,
    RelationPresentationEdge, RelationPresentationEnd } from './TopologyRelationPresentation'
const flextree = require('d3-flextree').flextree;

import './Topology.css'
import './TopologyGraphInk.css'

// 토폴로지 노드/링크 전환 애니메이션 시간(ms)입니다.
const animDuration = 180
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
const fieldIdleLinkOpacity = .24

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
    guideY: number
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

interface RelationshipSummaryScope {
    derived?: boolean
    name: string
    originalIDs: string[]
    representedCount: number
}

interface EdgeInspection {
    link: Link
    originalIDs: string[]
    displayedIDs: Set<string>
    addedNodeIDs: Set<string>
    openedNodeIDs: Set<string>
    memberGrids?: FieldMemberGrids
    manual: Link[]
    tracedID?: string
    layoutBefore?: { key: string; plan: TopologyFieldPlan }
}

type FanoutRoutingInputs = {
    boxes: TopologyTextBounds[]
    branchInk: TopologyTextBounds[]
    columns: Map<number, number[]>
}

interface ExpandedEdgeBundle {
    trunk: Link
    path: string
    branches: Map<string, { branch: BundleBranch; link: Link; path: string; shared?: boolean }>
    byNode: Map<string, Set<string>>
}

interface EdgeDetails {
    link: Link
    anchorID: string
    note?: string
    manual: Link[]
}

type FieldBundleSegment = { path: string; bundleID: string; trim?: 'start' | 'end' }

interface RelationshipSelectionContext {
    items: Array<{ id: string; type: 'node' | 'link' }>
    panelOpen: boolean
}

interface Props {
    structureCompareMode?: TopologyStructureMode
    switchPortGridColumns?: SwitchPortGridColumns
    switchConnectionBundles?: boolean
    onStructureComparisonResult?: (result: StaggeredGroupResult | undefined) => void
    onClick: () => void
    sortNodesFnc: (node1: Node, node2: Node) => number
    onNodeSelected: (node: Node, isSelected: boolean, showDetails?: boolean) => void
    captureRelationshipSelection?: () => RelationshipSelectionContext
    restoreRelationshipSelection?: (selection: Array<Node | Link>, panelOpen: boolean) => void
    detailNodeID?: string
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
    onNodeClicked: (node: Node, showDetails?: boolean) => void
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
    private structureFocusListeners = new Set<() => void>()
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
    private compareLevelGuideTicks = false
    private compareSeamlessLayerGuide = false
    private levelSpotlightEnabled = false
    private comparePhase5DSpotlight = false
    private spotlightWeight: number | null = null
    private levelGuidePanelObserver?: globalThis.ResizeObserver
    private levelGuideVisibleBottom?: number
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
    private identityPreview?: TopologyHoverPreview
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
    private objectFieldPlan?: TopologyFieldPlan
    private objectFieldLayoutCache?: { key: string; plan: TopologyFieldPlan }
    private lastFanoutLayout?: EdgeInspection['layoutBefore']
    private structureComparisonResultKey = ''
    private objectFieldLabels?: {
        plan: TopologyFieldPlan; widths: Map<string, number>; paintWidths: Map<string, number>; overviewNameRooms: Map<string, number>
    }
    private infrastructureGeometry?: InfrastructureGeometryClient
    private infrastructureDeferredRelayout = false
    private infrastructureDeferredFit = false
    private infrastructureInitialPlanCache = new Map<string, InfrastructureCompactPlan>()
    private infrastructureTrafficRouteCache = new Map<string, Map<string, CompactRoute>>()
    private fieldHoveredLinkID?: string
    private traceHoveredID?: string
    private traceFocusedID?: string
    private fieldSummarizedLinkIDs = new Set<string>()
    private edgeInspection?: EdgeInspection
    private inspectedDetailLink?: Link
    private expandedEdgeBundle?: ExpandedEdgeBundle
    private fanoutJunctionCache?: { plan: TopologyFieldPlan; linkID: string; path: string; sourceX: number; targetX: number }
    private fanoutBranchPaths = new WeakMap<TopologySmartRoutingScene, Map<string, { key: string; path?: string }>>()
    private fanoutSharedPaths = new WeakMap<TopologySmartRoutingScene, Map<string, { key: string; strokes?: FanoutStroke[] }>>()
    private edgeOriginalReturnID?: string
    private edgeDetails?: EdgeDetails
    private edgeManualLinks: Link[] = []
    private edgeInspectionFocusID?: string
    private edgeControls?: HTMLDivElement
    private edgeInspector?: HTMLElement
    private edgeControlFrame = 0
    private paintedEdgeDetails?: EdgeDetails
    private edgeControlLinks: Link[] = []
    private edgeBadgeProbes = new Map<string, { path: string; probe: ReturnType<typeof topologyBadgeCollisionProbe> }>()
    private edgeBadgeCandidates = new WeakMap<SVGPathElement, { path: string; scale: number; length: number; points: DOMPoint[] }>()
    private edgeBadgeClearance = new WeakMap<DOMPoint, { radius: number; clear: boolean }>()
    private edgeBadgeScale = 0
    private fieldDirectFocusIDs = new Set<string>()
    private fieldRoutingScene?: TopologySmartRoutingScene
    private derivedRouteCache?: { scene: TopologySmartRoutingScene; routes: Map<string, Map<string, string>> }
    private fieldRoutingPlan?: TopologyFieldPlan
    private lastFanoutRouting?: { plan: TopologyFieldPlan; inkKey: string; scene: TopologySmartRoutingScene }
    private fieldLabelGeometry?: { nodes: Map<string, D3Node>; zoom: number; explorer: boolean; terminals: Map<string, TopologyLabelTerminal> }
    private fieldLabelFrame = 0
    private openNICCurveCache?: { plan: TopologyFieldPlan; key: string; paths: Map<string, string> }
    private fieldRelationContextActive = false
    private infrastructureTrafficRoutes = new Map<string, CompactRoute>()
    private relocatedSwitchPorts = new Set<string>()
    private infrastructureSceneLayout?: { key: string; positions: Map<string, { x: number; y: number }> }
    private infrastructureTrafficRouteKey = ''
    private infrastructureCompactKey = ''
    private infrastructureCompactVMKey = ''
    private infrastructureCompactResultKey = ''
    private infrastructureResizeTimer?: number
    private infrastructureLayoutViewport?: { width: number; height: number }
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
    private compareHierarchicalRelations = false
    private hierarchicalOverview?: {
        ownerID: string; group: boolean; coveredIDs: Set<string>; visibleEvidence: Map<string, string>; preview: RelationshipPreviewOverview
    }
    private relationshipExplorer?: { anchorID?: string; hops: number; types: Set<RelationshipRelationType>; limit: number; relationID?: string; summary?: RelationshipSummaryScope }
    private relationshipNeighborhood?: RelationshipNeighborhood
    private relationshipFullView?: { transform: typeof zoomIdentity; expanded: Map<string, boolean>;
        groups: Map<string, NodeState>; displayed: Set<string>; selection?: RelationshipSelectionContext;
        pinnedMember: string; expandedMembers: Set<string> }
    private relationshipReturnViewport?: typeof zoomIdentity
    private relationshipReturnSelection?: RelationshipSelectionContext
    private relationshipLastView?: { anchorID: string; hops: number; types: Set<RelationshipRelationType>; limit: number; transform: typeof zoomIdentity }
    private topologyNodeFocus: TopologyNodeFocus | null
    private problemViewportMoving = false
    private problemViewportRenderPending = false
    private problemViewportRenderFrame = 0
    private topologySyncInProgress: boolean
    private keyboardNodeID = ''
    private keyboardTabStopID = ''
    private keyboardInput = false
    private detailViewportAnchor?: { id: string; shift: number; rightOffset: number; retainedShift: number; widthAtSelection: number }
    private detailDockWasOpen = false
    private canvasSizeObserver?: globalThis.ResizeObserver
    private branchMotionGroup?: string
    private stopBranchMotion?: (finish?: boolean) => void
    private branchRefreshPending = false

    private motionDuration() {
        return this.startup?.loading || this.keyboardInput
            || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
            ? 0 : animDuration
    }

    private geometryDuration() {
        // Move the node, its frame and its Bézier endpoints in the same paint.
        // Independent D3 geometry tweens briefly detach large expanded groups.
        return this.infrastructureLayoutTransition || this.usesObjectFieldLayout() ? 0 : this.motionDuration()
    }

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
        const params = new URLSearchParams(window.location.search)
        this.compareHierarchicalRelations = process.env.NODE_ENV === 'development'
            && params.get('topologyRelationMode') === 'hierarchical'
        const guide = params.get('topologyLayerGuide')
        this.compareLevelGuideTicks = process.env.NODE_ENV === 'development' && guide === 'guide-ticks'
        this.compareSeamlessLayerGuide = process.env.NODE_ENV === 'development' && guide === 'vertical-seamless'
        const focus = process.env.NODE_ENV === 'development' ? params.get('topologyLayerFocus') : null
        this.comparePhase5DSpotlight = focus === 'row-spotlight-5d'
        this.levelSpotlightEnabled = focus === 'row-spotlight' || this.comparePhase5DSpotlight
            || (focus !== 'legacy' && !this.compareLevelGuideTicks)
        this.infrastructureGeometry = new InfrastructureGeometryClient(createInfrastructureGeometryWorker, () => {
            if (this.infrastructureDeferredRelayout) this.relayoutInfrastructureVMs()
            else this.renderTree()
        })
        select("body")
            .on("keydown.topology", () => {
                this.keyboardInput = true
                this.isCtrlPressed = event.ctrlKey || event.metaKey
                if (event.keyCode === 27) {
                    if (!this.relationshipExplorer && (this.edgeDetails || this.edgeInspection)) {
                        if (this.edgeDetails) this.closeEdgeDetails()
                        else this.closeEdgeInspection()
                        return
                    }
                    this.hideNodeContextMenu()
                    this.clearTopologyNodeFocus()
                    this.clearInfrastructureFocus()
                }
            })
            .on("keyup.topology", () => {
                this.isCtrlPressed = event.ctrlKey || event.metaKey
            })
            .on('pointerdown.topology', () => {
                this.keyboardInput = false
                this.isCtrlPressed = event.ctrlKey || event.metaKey
            })

        this.createSVG()
        if (this.svgDiv && typeof window.ResizeObserver === 'function') {
            const canvas = this.svgDiv
            const workspace = canvas.closest('.netdive-topology-workspace')
            const dock = workspace?.querySelector('[data-netdive-object-panel]')
            this.canvasSizeObserver = new window.ResizeObserver(entries => {
                const size = entries.find(entry => entry.target === canvas)?.contentRect
                if (size) this.onResize(size)
                else if (workspace && entries.some(entry => entry.target === workspace))
                    this.onResize({ width: canvas.clientWidth, height: canvas.clientHeight })
                // On wide screens the SVG reaches its maximum width before
                // the dock finishes closing. Keep following the dock itself.
                else if (this.detailDockWasOpen) this.syncDetailDockViewport(canvas.clientWidth)
            })
            this.canvasSizeObserver.observe(canvas)
            if (dock) this.canvasSizeObserver.observe(dock)
            if (workspace) this.canvasSizeObserver.observe(workspace)
        }
        if ((this.compareLevelGuideTicks || this.compareSeamlessLayerGuide || this.levelSpotlightEnabled)
            && this.svgDiv && typeof window.ResizeObserver === 'function') {
            const canvas = this.svgDiv
            const panel = document.querySelector('[data-netdive-recent-nodes="true"]')
            if (panel) {
                this.levelGuidePanelObserver = new window.ResizeObserver(() => {
                    const canvasBox = canvas.getBoundingClientRect()
                    const panelBox = panel.getBoundingClientRect()
                    this.levelGuideVisibleBottom = panelBox.height > 0 && panelBox.right > canvasBox.left
                        && panelBox.left < canvasBox.left + topologyLevelLabelSafeInset
                        ? panelBox.top - canvasBox.top - 4 : undefined
                    if (this.usesLevelGuideTicks() || this.usesSeamlessLayerGuide() || this.usesLevelSpotlight()) this.showAllLevelLabels()
                })
                this.levelGuidePanelObserver.observe(canvas)
                this.levelGuidePanelObserver.observe(panel)
            }
        }
        this.startResourceData()
        this.resourceRefreshTimer = window.setInterval(() => this.syncResourceData(), 60000)
    }

    componentDidUpdate(prevProps: Props) {
        const workspace = this.svgDiv?.closest<HTMLElement>('.netdive-topology-workspace')
        if (this.props.detailNodeID && prevProps.detailNodeID !== this.props.detailNodeID && this.detailIsDocked(workspace)) {
            const transform = (this.svg?.node() as any)?.__zoom || zoomIdentity
            const id = this.visibleNodeIDForID(this.props.detailNodeID)
            const node = this.d3nodes.get(id)
            const viewport = this.svg?.node().getBoundingClientRect()
            const width = viewport?.width || this.viewSize().width
            const x = node ? transform.x + node.x * transform.k : -1
            const ink = Array.from(document.getElementById('node-' + id)?.querySelectorAll('.topology-object-node__type, .topology-object-node__name') || [])
                .map(element => element.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0)
            const rightOffset = node && viewport && ink.length ? (Math.max(...ink.map(box => box.right)) - viewport.left - x) / transform.k
                : node ? this.topologyEdgeBounds(node).width / 2 : 0
            const shift = this.detailViewportAnchor?.shift || 0
            this.detailViewportAnchor = node && x >= 0 && x <= width
                ? { id, rightOffset, shift, retainedShift: prevProps.detailNodeID ? shift : 0, widthAtSelection: width } : undefined
            if (this.detailViewportAnchor) {
                this.cancelScheduledZoomFit()
                this.svg.interrupt()
                this.updateDetailViewport(width, workspace?.querySelector('[data-netdive-object-panel]')?.clientWidth || 0)
            }
        }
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
            || topologyStructureLayoutKey(prevProps.structureCompareMode) !== topologyStructureLayoutKey(this.props.structureCompareMode)
            || prevProps.switchPortGridColumns !== this.props.switchPortGridColumns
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
        if (prevProps.switchConnectionBundles !== this.props.switchConnectionBundles && this.objectFieldPlan) {
            this.renderLinks()
            this.syncTopologyRelationEmphasis(this.relationHoveredID)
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
        this.stopBranchMotion?.()
        this.canvasSizeObserver?.disconnect()
        this.levelGuidePanelObserver?.disconnect()
        if (this.viewportPaintFrame) window.cancelAnimationFrame(this.viewportPaintFrame)
        if (this.fieldLabelFrame) window.cancelAnimationFrame(this.fieldLabelFrame)
        if (this.edgeControlFrame) window.cancelAnimationFrame(this.edgeControlFrame)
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
            .on('pointerdown.topology', null)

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

    private detailIsDocked(workspace = this.svgDiv?.closest<HTMLElement>('.netdive-topology-workspace')) {
        return !!workspace && workspace.dataset.detailState !== 'timeline' && window.matchMedia('(min-width: 1050px)').matches
    }

    private updateDetailViewport(width: number, dockWidth: number) {
        const anchor = this.detailViewportAnchor
        if (!anchor) return false
        const node = this.d3nodes.get(anchor.id)
        if (!node) return false
        const camera = (this.svg.node() as any).__zoom || zoomIdentity
        const right = camera.x - anchor.shift + (node.x + anchor.rightOffset) * camera.k
        // Changing the selected object keeps the camera where it is. An
        // existing push is released only as the canvas actually grows again.
        const retainedShift = anchor.retainedShift + Math.max(0, width - anchor.widthAtSelection)
        // Keep the object's original viewport position when the dock reaches
        // zero, even if its original clearance was less than the dock margin.
        const shift = Math.max(-dockWidth, Math.min(0, width - 24 - right, retainedShift))
        if (shift === anchor.shift || dockWidth > 0 && Math.abs(shift - anchor.shift) < .1) return false
        const next = zoomIdentity.translate(camera.x + shift - anchor.shift, camera.y).scale(camera.k)
        anchor.shift = shift
        this.svg.call(this.zoom.transform, next)
        return true
    }

    private syncDetailDockViewport(width: number, workspace = this.svgDiv?.closest<HTMLElement>('.netdive-topology-workspace')) {
        const dockOpen = workspace?.dataset.detailState === 'open'
        if (this.detailIsDocked(workspace) && (dockOpen || this.detailDockWasOpen)) {
            const dockWidth = workspace?.querySelector('[data-netdive-object-panel]')?.clientWidth || 0
            this.detailDockWasOpen = dockOpen || dockWidth > 0
            if (!this.updateDetailViewport(width, dockWidth)) this.showAllLevelLabels()
            if (!this.detailDockWasOpen) this.detailViewportAnchor = undefined
            return true
        }
        this.detailDockWasOpen = false
        this.detailViewportAnchor = undefined
        return false
    }

    private onResize(rect: any) {
        if (!this.svg) {
            return
        }
        this.svg
            .attr("width", rect.width)
            .attr("height", rect.height)
        const dockResize = this.syncDetailDockViewport(rect.width)
        if (!dockResize && this.zoomFitPending) this.zoomFitAfterRender(this.zoomFitMinScale, this.zoomFitMaxScale, this.zoomFitAnchor)
        if (this.props.infrastructureVMLayout === 'compact' && this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            const size = this.infrastructureLayoutViewSize(rect)
            const previous = this.infrastructureLayoutViewport
            this.infrastructureLayoutViewport = size
            if (previous?.width === size.width && previous.height === size.height) return
            if (!previous && dockResize) return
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
        const displayedCount = currentChildren.filter(child => this.selectedGroupListNodeIDs.has(child.id)).length
        group.state.groupFullSize = displayedCount > 0 && displayedCount === currentChildren.length
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes') group.state.expanded = displayedCount > 0
    }

    private toggleGroupListNode(child: Node) {
        this.releaseEdgeInspection?.()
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
        this.releaseEdgeInspection?.()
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
                if (this.edgeInspection) this.clearExpandedEdgeTrace()
                if (this.edgeDetails) {
                    this.edgeDetails = undefined
                    this.scheduleEdgeControls()
                }
                this.clearRaisedLinkLabel()
                this.hideNodeContextMenu()
                this.hoverPreview?.hide()
                const unselectedNodes = this.unselectAllNodes().length
                const unselectedLinks = this.unselectAllLinks()
                if ((unselectedNodes || unselectedLinks) && this.objectFieldPlan) this.renderLinks()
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

        // Ports indicate attachment only. Arrowheads are applied exclusively
        // by the existing directed/directed-inv data presentation contract.
        for (const selected of [false, true]) {
            const suffix = selected ? '-selected' : ''
            const port = defs.append('marker').attr('id', `topology-edge-port${suffix}`)
                .attr('viewBox', '-5 -5 10 10')
                .attr('data-topology-terminal-px', selected ? topologyTokens.graph.selectedPortSize : topologyTokens.graph.portSize)
                .attr('markerUnits', 'userSpaceOnUse').attr('orient', 'auto')
            port.append('circle').attr('class', `topology-edge-port${suffix}`)
                .attr('r', 3.2).attr('stroke-width', 1.6)
            const arrow = defs.append('marker').attr('id', `topology-edge-arrow${suffix}`)
                .attr('viewBox', '-5 -5 10 10')
                .attr('data-topology-terminal-px', selected ? topologyTokens.graph.selectedArrowSize : topologyTokens.graph.arrowSize)
                .attr('markerUnits', 'userSpaceOnUse').attr('refX', 4).attr('orient', 'auto-start-reverse')
            arrow.append('path').attr('class', `topology-edge-arrow${suffix}`).attr('d', 'M-4,-3.5 L4,0 L-4,3.5 Z')
        }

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
                if (event.sourceEvent) this.cancelScheduledZoomFit()
                this.problemViewportMoving = this.topologyNodeFocus?.mode === 'problem-navigation'
            })
            .on("end", () => {
                this.flushViewportPaint()
                this.viewportGestureActive = false
                this.g?.classed('is-viewport-moving', false)
                if ((this.objectFieldPlan || this.relationshipExplorer) && this.fieldLabelGeometry?.zoom !== this.currentZoom()) this.scheduleFieldLabelGeometry()
                this.hoverPreview?.resume(); this.finishProblemViewportMove()
            })
            .on("zoom", () => {
                const previewTransform = event.transform.toString()
                // A pointer down alone (including a second click) is not a pan.
                if (this.hoverPreviewTransform !== previewTransform) this.hoverPreview?.suspend()
                this.hoverPreviewTransform = previewTransform
                // start also fires for a plain click; only an actual gesture
                // changing the transform should take over the viewport.
                if (['wheel', 'mousemove', 'touchmove'].includes(event.sourceEvent?.type)) {
                    this.detailViewportAnchor = undefined
                    this.branchViewportAnchor = undefined
                    this.viewportManuallyAdjusted = true
                    this.cancelScheduledZoomFit()
                }
                this.hideNodeContextMenu()
                this.absTransformX = event.transform.x * 1 / event.transform.k
                this.absTransformY = event.transform.y * 1 / event.transform.k
                this.scheduleViewportPaint(event.transform)
                // Panning moves the scene without notifying the React zoom control.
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

        // Guides are behind region surfaces. Neither layer can intercept an
        // actual edge; selected edge separation is painted above both.
        this.gLevels = this.g.append('g').attr('class', 'levels').attr('data-visual-role', 'layer-guide')
        if (this.levelSpotlightEnabled) this.appendLayerSpotlight(this.gLevels)

        // Background regions are independent of layout, selection and links.
        this.gGroupRegions = this.g.append("g")
            .attr("class", "topology-group-regions")
            .attr('data-visual-role', 'group-boundary')
            .attr("aria-hidden", "true")
            .attr("pointer-events", "none")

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
        this.g.append('g').attr('class', 'topology-derived-relations')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')
        this.gLinks = this.g.append("g")
            .attr("class", "links")
            .attr('data-visual-role', 'relationship-edge')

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
        if (this.comparePhase5DSpotlight) this.appendLayerSpotlight(this.gLevelLabels)

        // clicked link labels are copied here so they can be read above nodes.
        this.gRaisedLinkLabels = this.g.append("g")
            .attr("class", "raised-link-labels")

        this.edgeControls = select(this.svgDiv).append('div').attr('class', 'topology-edge-controls').node() as HTMLDivElement
        this.edgeInspector = select(this.edgeControls).append('section').attr('class', 'topology-edge-inspector')
            .attr('role', 'region').attr('aria-label', '관계 정보').attr('tabindex', -1).attr('hidden', '').node() as HTMLElement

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
        this.releaseEdgeInspection?.()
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
        this.relationshipLastView = undefined; this.relationshipReturnSelection = undefined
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
        this.releaseEdgeInspection?.()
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
        this.releaseEdgeInspection?.()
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
        if (tag !== this.nodeTagActive) {
            this.releaseEdgeInspection?.()
            this.relationshipReturnSelection = undefined
            if (this.relationshipExplorer) this.closeRelationshipExplorer(false)
        }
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
        const infrastructureField = this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.usesObjectFieldLayout()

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
                const state = wrapper.wrapped.state
                const hasListMembers = infrastructureField && !state.groupFullSize
                    && wrapper.wrapped.children.some(child => this.selectedGroupListNodeIDs.has(child.id))
                if (state.expanded || hasListMembers) {
                    const visibleChildren = state.groupFullSize
                        ? wrapper.children.filter(child => !isKubernetesPod(child.wrapped) || isCurrentKubernetesPod(child.wrapped))
                        : wrapper.children.filter(child => this.selectedGroupListNodeIDs.has(child.wrapped.id))
                    // Display filters can temporarily hide every member enabled in the group list.
                    // Fold the group visual then, while retaining the list choices for when it is visible again.
                    if (hasListMembers) state.expanded = visibleChildren.length > 0
                    children = children.concat(visibleChildren)
                    state.groupOffset = 0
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
        const inspection = this.edgeInspection
        const nestedGroup = isGroup && inspection && [inspection.link.source, inspection.link.target]
            .some(group => this.objectFieldPlan?.regions.get(group.id)?.nodeIDs.includes(node.id))
        if (inspection && (!isGroup || nestedGroup)) {
            inspection.memberGrids ??= this.captureEdgeMemberGrids(inspection.link)
            if (node.state.expanded) inspection.openedNodeIDs.delete(node.id)
            else inspection.openedNodeIDs.add(node.id)
        } else this.releaseEdgeInspection?.()
        // Every Infrastructure branch can move when sibling hosts are packed,
        // not just summary groups. Capture before changing the tree so the
        // final async layout keeps the clicked host/group and zoom in place.
        this.captureGroupViewport(node.id)
        this.branchMotionGroup = this.objectFieldPlan && this.branchViewportAnchor && this.motionDuration() ? node.id : undefined
        // Kubernetes clusters retain their existing automatic Fit behavior.
        let anchor: TopologyZoomFitAnchor | undefined
        if (!this.usesObjectFieldLayout() && !isGroup && node.data?.Manager === 'k8s' && node.data?.Type === 'cluster') {
            const current = this.d3nodes.get(node.id)
            const transform = (this.svg.node() as any).__zoom || zoomIdentity
            if (current) anchor = { nodeID: node.id, x: transform.x + current.x * transform.k, y: transform.y + current.y * transform.k }
        }
        if (node.state.expanded && (!isGroup || node.state.groupFullSize)) {
            this.setFullGroupDisplay(node, false)
            // A fold hides this branch; it must not reset the expansion or
            // selection of real members and nested groups inside that branch.
            if (this.usesObjectFieldLayout()) node.state.expanded = false
            else this.collapse(node)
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
            const bindingVisible = (node: Node) => this.usesObjectFieldLayout()
                ? this.displayBranchVisible(node) && (!this.props.nodeVisible || this.props.nodeVisible(node))
                    && !!findVisible(node) && findVisible(node)!.id !== 'root'
                : visible(node)
            links = mergeKubernetesRelationLinks(storageBindings.filter(pair => bindingVisible(pair.source) && bindingVisible(pair.target)
                && findVisible(pair.source) !== findVisible(pair.target)), links, {
                nodeID: node => node.id, sourceID: link => this.linkOriginalSourceID(link), targetID: link => this.linkOriginalTargetID(link),
                reuse: link => new Link(link.id, link.tags, link.source, link.target,
                    { ...link.data, KubernetesStorageBindingLink: true }, link.state),
                create: pair => new Link(`kubernetes-storage-binding-${pair.source.id}-${pair.target.id}`, [],
                    findVisible(pair.source)!, findVisible(pair.target)!,
                    { RelationType: 'persistentvolumeclaim', KubernetesStorageBindingLink: true,
                        __sourceNodeID: pair.source.id, __targetNodeID: pair.target.id }, { selected: false })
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

    private levelRect(levelNodes: LevelNodes, sceneX: number[]): LevelRect | null {
        if (!this.svgDiv) {
            return null
        }

        const bounds = topologyLaneBounds(levelNodes.nodes.map(node => this.topologyLaneItem(node)))
        const primary = this.objectFieldPlan && this.nodeTagActive.toLowerCase() !== 'kubernetes'
            ? levelNodes.nodes.filter(node => node.data.wrapped.parent?.getWeight() !== levelNodes.weight)
            : levelNodes.nodes
        // An expanded interface can inherit the VM's weight. Keep the guide by
        // the VM row while the full band still covers its displayed children.
        const guide = primary.length && primary.length < levelNodes.nodes.length
            ? topologyLaneBounds(primary.map(node => this.topologyLaneItem(node))) : bounds

        const width = this.svgDiv.clientWidth * 10

        return {
            weight: levelNodes.weight,
            guideY: (guide.top + guide.bottom) / 2,
            bb: {
                x: sceneX[0] - width,
                y: bounds.top,
                width: (sceneX[1] - sceneX[0]) + width * 2,
                height: bounds.bottom - bounds.top
            }
        }
    }

    private updateLevelRects(levels: Array<LevelNodes>) {
        const sceneX = this.sceneSizeX()
        const rects = levels.map(level => this.levelRect(level, sceneX))
            .filter((rect): rect is LevelRect => rect !== null)
        const separators = topologyLaneSeparators(rects)
        let nextTop = Infinity
        // A nested virtual port can appear higher than layers with lower weights.
        this.levelRects = rects.sort((a, b) => b.bb.y - a.bb.y || b.weight - a.weight)
        this.levelRects.forEach(rect => {
            // Clip the highlight at the next lane without introducing a separator inside a card.
            if (rect.bb.y + rect.bb.height > nextTop) {
                rect.bb.height = nextTop - rect.bb.y
            }
            nextTop = rect.bb.y
        })
        return separators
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
        if ((this.relationshipExplorer || this.props?.infrastructureNodeView && this.props.infrastructureNodeView !== 'cards' || this.props?.kubernetesNodeView === 'objects') && this.usesCompactObjectNode(node)) return this.isObjectFieldContainer(node) && !node.data.wrapped.state.expanded
            ? infrastructureObjectNodeSize(true, false).width : INFRASTRUCTURE_OBJECT_SIZE.width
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
        return this.usesCompactObjectNode(node) ? infrastructureObjectNodeSize(this.isObjectFieldContainer(node), !!node.data.wrapped.state.expanded).height
            : this.topologyLayoutCardHeight(node)
    }

    private topologyRouteFitsRenderedCards(sourceID: string, targetID: string): boolean {
        return [sourceID, targetID].every(id => {
            const node = this.d3nodes.get(id)
            return !node || this.topologyRenderedCardHeight(node) === this.topologyLayoutCardHeight(node)
        })
    }

    private usesObjectFieldLayout(): boolean {
        return !this.relationshipExplorer && (this.nodeTagActive.toLowerCase() === 'kubernetes'
            ? this.props?.kubernetesNodeView === 'objects' : this.props?.infrastructureNodeView === 'objects')
    }

    private layoutObjectField(root: any) {
        const visible = (root.descendants() as D3Node[]).filter(node => this.usesCompactObjectNode(node))
        const ids = new Set(visible.map(node => node.data.id))
        const bridgeOrder = this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.props.infrastructureVMLayout === 'compact'
            ? infrastructureVMBridgeIDs(Array.from(this.nodes.values()).map(node => ({ id: node.id, parentID: node.parent?.id,
                type: String(node.data?.Type || '').toLowerCase(), manager: String(node.data?.Manager || '').toLowerCase() })),
                Array.from(this.links.values()).filter(link => ['layer2', 'vlayer2'].includes(link.data?.RelationType)
                    && !link.data?.ManualPortMapping && !isExpiredLLDPLink(link))
                    .map(link => ({ id: link.id, sourceID: link.source.id, targetID: link.target.id }))) : undefined
        const input = visible.slice().sort((a, b) => {
            if (bridgeOrder && a.data.wrapped.parent === b.data.wrapped.parent
                && a.data.wrapped.getWeight() === b.data.wrapped.getWeight()
                && a.data.wrapped.data?.Type === 'libvirt' && b.data.wrapped.data?.Type === 'libvirt') {
                const order = (bridgeOrder.get(a.data.id) || []).join('|').localeCompare((bridgeOrder.get(b.data.id) || []).join('|'))
                if (order) return order
            }
            return a.x - b.x
        }).map(node => {
            let parent = node.parent
            while (parent && !ids.has(parent.data.id)) parent = parent.parent
            const type = String(node.data.wrapped.data?.Type || '').toLowerCase()
            const container = this.isObjectFieldContainer(node), expanded = !!node.data.wrapped.state.expanded
            const icon = this.objectFieldIconGeometry(node)
            const name = this.topologyNodeDisplayName(node)
            const nameWidth = [...name].reduce((width, char) => width + (/[^\x00-\xff]/.test(char) ? 34 : 18), 0)
            const labelWidth = this.topologyLayoutCardWidth(node) - 16
            return { id: node.data.id, parentID: parent?.data.id,
                groupID: this.nodeGroup.get(node.data.id)?.id, type,
                weight: node.data.wrapped.getWeight(), width: this.topologyLayoutCardWidth(node),
                // Optical circles use the existing 32-unit row gap. Enlarging
                // their paint box must not reduce Fit by growing every row.
                height: container ? expanded ? topologyTokens.fieldGroup.headerHeight : topologyTokens.layout.groupReservedHeight
                    : topologyTokens.node.height,
                container, expanded,
                port: container && expanded ? { width: this.topologyLayoutCardWidth(node), height: topologyTokens.fieldGroup.headerHeight, offsetY: 0 }
                    : { width: icon.iconRadius * 2, height: icon.iconRadius * 2, offsetY: icon.iconOffsetY },
                label: { width: Math.min(labelWidth, Math.max(36, nameWidth)), height: nameWidth > labelWidth ? 72 : 36 },
                region: node.data.type !== WrapperType.Group && ['host', 'cluster'].includes(type) }
        })
        const view = this.nodeTagActive.toLowerCase() === 'kubernetes' ? this.viewSize() : this.infrastructureLayoutViewSize()
        const aspect = Math.max(.8, Math.min(2.4, view.width / Math.max(1, view.height)))
        const groupWidth = Math.max(2400, Math.min(4400, (view.width - topologyLevelLabelSafeInset) / topologyInitialScale * 1.4))
        const domain = this.nodeTagActive.toLowerCase() === 'kubernetes' ? 'kubernetes' : 'infrastructure'
        const anchors = new Map<string, string | undefined>()
        const anchor = (id: string) => {
            if (anchors.has(id)) return anchors.get(id)
            let node = this.nodes.get(id), result: string | undefined
            const seen = new Set<string>()
            while (node && !seen.has(node.id)) {
                seen.add(node.id)
                if (ids.has(node.id)) { result = node.id; break }
                const group = this.nodeGroup.get(node.id)
                if (group && ids.has(group.id)) { result = group.id; break }
                node = node.parent || undefined
            }
            anchors.set(id, result); return result
        }
        const relations = topologyFieldRelations(this.collectedRelations.values(), anchor, domain)
        const hostLanes = domain === 'infrastructure' && topologyUsesHostLanes(this.props.structureCompareMode)
        const orientation = domain === 'infrastructure' && this.props.structureCompareMode === 'horizontal' ? 'horizontal' : 'vertical'
        const staggered = domain === 'infrastructure' && this.props.structureCompareMode === 'staggered'
        const spaceMode = domain === 'infrastructure' ? topologySpaceMode(this.props.structureCompareMode) : undefined
        const switchPortGridColumns = domain === 'infrastructure' ? this.props.switchPortGridColumns : undefined
        const spaceAspectRatio = spaceMode ? Math.max(320, view.width - topologyLevelLabelSafeInset) / Math.max(1, view.height) : undefined
        const fanout = domain === 'infrastructure' && orientation === 'vertical' && !staggered ? this.expandedFanoutScope(anchor) : undefined
        const memberGrids = domain === 'infrastructure' && orientation === 'vertical' ? this.edgeInspection?.memberGrids : undefined
        // Counters, hover, selected IDs, pan and zoom are deliberately absent.
        const key = JSON.stringify([domain, groupWidth, aspect, input, relations, hostLanes, orientation, staggered, spaceMode, spaceAspectRatio, switchPortGridColumns, fanout,
            memberGrids && [...memberGrids]])
        // Closing the scope restores its previous layout. Keep just the most
        // recent disclosed layout for reopening when every layout input matches.
        if (fanout && this.lastFanoutLayout?.key === key) this.objectFieldLayoutCache = this.lastFanoutLayout
        if (this.objectFieldLayoutCache?.key !== key) this.objectFieldLayoutCache = {
            key, plan: topologyFieldLayout(input, domain, groupWidth, aspect, relations,
                { hostLanes, orientation, staggered, spaceMode, spaceAspectRatio, switchPortGridColumns, memberGrids,
                    fanoutPadding: fanout ? plan => topologyFanoutPadding(plan, input, [fanout]) : undefined }) }
        if (fanout) this.lastFanoutLayout = this.objectFieldLayoutCache
        this.objectFieldPlan = this.objectFieldLayoutCache!.plan
        if (key !== this.structureComparisonResultKey) {
            this.structureComparisonResultKey = key
            this.props.onStructureComparisonResult?.(this.objectFieldPlan.staggered)
        }
        root.each((node: D3Node) => {
            const point = this.objectFieldPlan!.positions.get(node.data.id)
            if (point) { node.x = point.x; node.y = point.y }
        })
        // Invisible alignment wrappers remain in the original hierarchy but do
        // not consume a lane or become a remote endpoint after packing.
        root.eachAfter((node: D3Node) => {
            if (node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root) return
            const children = node.children || []
            if (children.length) {
                node.x = children.reduce((sum, child) => sum + child.x, 0) / children.length
                node.y = Math.min(...children.map(child => child.y)) - 80
            }
        })
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            const vms = visible.filter(node => node.data.type === WrapperType.Normal
                && node.data.wrapped.data?.Type === 'libvirt' && node.data.wrapped.getWeight() === 7080)
            const rows = new Set(vms.map(node => node.y)).size
            const key = `field:${vms.length}:${rows}:${this.props.infrastructureVMLayout}`
            if (key !== this.infrastructureCompactResultKey) {
                this.infrastructureCompactResultKey = key
                this.props.onInfrastructureVMLayoutResult?.({ wrappedVMs: rows > 1 ? vms.length : 0, rowCount: Math.max(1, rows), reason: rows > 1 ? 'compact' : 'space' })
            }
        }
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
        const region = this.objectFieldPlan?.regions.get(node.data.id)
        if (region && this.isObjectFieldContainer(node)) return { x: region.left + Math.min(420, region.right - region.left) / 2,
            y: region.top + topologyTokens.fieldGroup.headerHeight / 2,
            width: Math.min(420, region.right - region.left), height: topologyTokens.fieldGroup.headerHeight }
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
        const view = this.infrastructureLayoutViewSize(), viewport = { width: Math.max(320, view.width - topologyLevelLabelSafeInset), height: Math.max(240, view.height) }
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
        const view = compact ? this.infrastructureLayoutViewSize() : undefined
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

    private unselectAllNodes(exceptVisibleID?: string, notify: boolean = true, exceptResourceID?: string): Node[] {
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
            node.select('.topology-object-node__type[role="button"]').attr('aria-pressed', 'false')
            if (node.attr('role') === 'button') node.attr('aria-pressed', 'false')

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

        if (this.objectFieldPlan) {
            // Folded descendants retain selection until another selection is
            // made; their absent DOM must not leave a stale traffic focus.
            const candidates = [...this.nodes.values(), ...Array.from(this.groups.values(), group => group.wrapped)]
            candidates.forEach(node => {
                if (!node.state.selected || this.d3nodes.has(node.id) || node.id === exceptResourceID) return
                node.state.selected = false; unselectedNodes.push(node)
                if (notify) this.props.onNodeSelected?.(node, false)
            })
        }
        this.hideLinks()
        // selectNode publishes the refined guide after replacing the selection.
        // Painting the intermediate empty selection restarts a same-row fade.
        if (notify || !this.usesSeamlessLayerGuide() && (!this.usesLevelSpotlight() || this.comparePhase5DSpotlight)) {
            this.updateLevelLabelActiveClass()
        }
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
            const opacity = self.linkDisplayOpacity(d)
            select(this).style("opacity", opacity).attr('aria-hidden', opacity <= 0 ? 'true' : null)
        })

        selectAll("g.link-label").each(function (d: Link) {
            select(this).style("opacity", self.linkLabelOpacity(d))
                .style("pointer-events", self.linkHitPointerEvents(d, true))
        })
        this.gLinkWraps?.selectAll("path.link-wrap")
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d))
        this.syncCollapsedGroupCounts()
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

    selectNode(id: string, active: boolean = true, keepExisting: boolean = false, deferRender: boolean = false, showDetails = true) {
        if (active && !deferRender && this.relationshipExplorer && this.nodes.has(id) && !this.relationshipNeighborhood?.nodeIDs.has(id)) this.openRelationshipExplorer(id)
        let n = this.nodeByID(id)
        if (!n) {
            return
        }
        const currentVisibleID = this.visibleNodeIDForID(id)
        let unselectedNodes: Node[] = []
        let shouldUnselectLinks = false
        if (!this.isCtrlPressed && active && !keepExisting) {
            unselectedNodes = this.unselectAllNodes(currentVisibleID, false, id)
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

        const selectedElement = select("#node-" + visibleID).classed("node-selected", active)
        selectedElement.select('.topology-object-node__type[role="button"]').attr('aria-pressed', String(active))
        if (selectedElement.node() && selectedElement.attr('role') === 'button') selectedElement.attr('aria-pressed', String(active))
        if (active) {
            // Keep selected node (including its name label) above overlapping nodes.
            select("#node-" + visibleID).raise()
        }

        // Re-clicking the selected node should reopen the panel without first
        // dispatching an unselect that briefly empties the selection.
        if ((selectionChanged || active) && this.props.onNodeSelected) {
            this.props.onNodeSelected(n, active, showDetails)
        }
        if (this.props.onNodeSelected) {
            unselectedNodes.forEach((node) => this.props.onNodeSelected!(node, false))
        }
        if (shouldUnselectLinks) {
            this.unselectAllLinks()
        }
        if (this.objectFieldPlan || active && ['bridge', 'ovsbridge', 'openvswitch'].includes(String(n.data?.Type || '').toLowerCase())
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
        let changed = !!this.inspectedDetailLink && this.closeInspectedLinkDetail()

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
            changed = true

            select("#link-overlay-" + id).style("opacity", self.isLinkVisible(l) ? 1 : 0)
            select("#link-" + id).style("opacity", self.isLinkVisible(l) ? 1 : 0)

            if (self.props.onLinkSelected) {
                self.props.onLinkSelected(l, false)
            }
        })
        return changed
    }

    selectLink(id: string, active: boolean) {
        if (!active && this.inspectedDetailLink?.id === id) {
            this.closeInspectedLinkDetail()
            if (this.edgeInspection?.tracedID === id) {
                this.edgeInspection.tracedID = undefined
                this.syncExpandedEdgeTracePressed()
                this.paintExpandedEdgeTrace()
            }
            if (this.relationshipExplorer?.relationID === id) {
                this.relationshipExplorer.relationID = undefined
                this.gLinks.selectAll('path.link').classed('relationship-edge-selected', false)
                this.forceUpdate()
            }
            return
        }
        if (this.relationshipExplorer?.summary && !this.relationshipNeighborhood?.linkIDs.has(id)) return
        if (this.relationshipExplorer && this.relationshipNeighborhood?.linkIDs.has(id)) {
            this.relationshipExplorer.relationID = active ? id : undefined
            this.gLinks.selectAll('path.link').classed('relationship-edge-selected', (link: Link) => active && link.id === id)
            if (active && this.relationshipExplorer.summary && this.nodeTagActive.toLowerCase() !== 'kubernetes')
                this.openInspectedLinkDetail(id)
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
        if (this.objectFieldPlan) this.renderLinks()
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

    private infrastructureLayoutViewSize(view = this.viewSize()): { width: number; height: number } {
        const canvas = this.svgDiv
        const container = canvas?.parentElement
        const workspace = container?.closest<HTMLElement>('.netdive-topology-workspace')
        if (!canvas || !container || !workspace?.clientWidth) return view
        // Match the undocked MUI container's cap and gutters. The sidebar
        // only changes the visible SVG column, including during its animation.
        const style = getComputedStyle(container)
        const maxWidth = Number.parseFloat(style.maxWidth) || Infinity
        const gutters = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
        return { width: Math.max(0, Math.min(workspace.clientWidth, maxWidth) - gutters), height: canvas.clientHeight || view.height }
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

        // Expanded frames are real occupied space, including their header and
        // inner padding. Exiting DOM and long edge detours do not affect Fit.
        this.objectFieldPlan?.regions.forEach(region => {
            if (!nodeIDs.has(region.id)) return
            minX = Math.min(minX, region.left); maxX = Math.max(maxX, region.right)
            minY = Math.min(minY, region.top); maxY = Math.max(maxY, region.bottom)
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
        if (this.relationshipExplorer?.anchorID && (this.relationshipNeighborhood?.nodeIDs.size || 0) > 30) {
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
        if (this.relationshipExplorer || this.usesObjectFieldLayout()) {
            const svg = this.svg.node().getBoundingClientRect()
            const controls = this.svgDiv?.querySelector('.relationship-explorer')?.getBoundingClientRect()
            if (controls) left = Math.max(left, controls.right - svg.left + 16)
            document.querySelectorAll('[data-netdive-object-panel="true"]').forEach(panel => {
                if (this.detailIsDocked() && panel.parentElement?.classList.contains('netdive-topology-workspace')) return
                const rect = panel.getBoundingClientRect()
                const paper = panel.querySelector(':scope > .MuiPaper-root')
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
        const fitPadding = this.relationshipExplorer || this.usesObjectFieldLayout() ? .9 : .65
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
            .duration(this.motionDuration())
            .call(this.zoom.transform, t)
    }

    zoomFit() {
        this.detailViewportAnchor = undefined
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
        const node = this.d3nodes.get(groupID)
        if (this.startup?.loading || !this.usesObjectFieldLayout() && this.nodeTagActive?.toLowerCase() === 'kubernetes'
            && (!node || !this.usesCompactObjectNode(node) || node.data.wrapped.data?.Type === 'cluster')) return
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
            const element = panel.querySelector(':scope > .MuiPaper-root') || panel
            const style = getComputedStyle(element), rect = element.getBoundingClientRect()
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
        }, this.motionDuration())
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
        if (manual) { this.viewportManuallyAdjusted = true; this.branchViewportAnchor = undefined; this.detailViewportAnchor = undefined }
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
            this.svg.transition().duration(this.motionDuration()).call(this.zoom.transform, nextTransform)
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

    structureFocusSnapshot(id: string) {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') return
        const node = this.nodeByID(id)
        if (!node) return
        const identity = (resource: { id: string; data: any }): StructureFocusIdentity => {
            const rendered = this.d3nodes.get(resource.id)
            const canonical = this.nodeByID(resource.id)
            return { id: resource.id, name: rendered ? this.topologyNodeDisplayName(rendered)
                : canonical ? this.nodeDisplayNameForGroupList(canonical) : String(resource.data?.Name || resource.id),
                kind: rendered ? this.hoverPreviewCards.get(resource.id)?.model.kind || String(resource.data?.Type || '')
                    : String(resource.data?.Type || '') }
        }
        const group = !!node.data?.IsTopologyGroup
        const seeds = group ? new Set(node.children.filter(child => !child.data?.IsTopologyGroup).map(child => child.id)) : new Set([id])
        return topologyStructureFocus(identity(node), seeds, this.collectedRelations.values(), { group, identity,
            available: targetID => { const target = this.nodes.get(targetID); return !!target && this.displayBranchVisible(target)
                && (!this.props.nodeVisible || this.props.nodeVisible(target)) },
            visible: targetID => this.d3nodes.has(targetID), groupOf: targetID => {
                const owner = this.nodeGroup.get(targetID)
                return owner ? identity(owner.wrapped) : undefined
            } })
    }

    subscribeStructureFocus(listener: () => void): () => void {
        this.structureFocusListeners.add(listener)
        const unsubscribe = this.subscribeNodeResources(listener)
        return () => { unsubscribe(); this.structureFocusListeners.delete(listener) }
    }

    inspectStructureFocusTarget(id: string) {
        const node = this.nodes.get(id)
        if (!node || this.nodeTagActive.toLowerCase() === 'kubernetes' || !this.displayBranchVisible(node)
            || this.props.nodeVisible && !this.props.nodeVisible(node)) return
        // Visible targets use selection only. Revealing a hidden member is an
        // explicit row action, unlike opening/closing the Focus disclosure.
        if (!this.d3nodes.has(id)) this.setGroupChildrenDisplay([node], true)
        this.selectNode(id, true)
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
        if (this.inspectedDetailLink?.id === id) this.closeInspectedLinkDetail()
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

    private captureRelationshipFullView() {
        if (this.relationshipExplorer) return
        this.relationshipFullView = {
            transform: this.relationshipReturnViewport || (this.svg.node() as any).__zoom || zoomIdentity,
            expanded: new Map(Array.from(this.nodes, ([id, node]) => [id, !!node.state.expanded])),
            groups: new Map(Array.from(this.groupStates, ([id, state]) => [id, { ...state }])),
            displayed: new Set(this.selectedGroupListNodeIDs),
            selection: this.relationshipReturnSelection || this.props.captureRelationshipSelection?.(),
            pinnedMember: this.pinnedContainerMiniNodeID,
            expandedMembers: new Set(this.expandedContainerMiniNodeIDs)
        }
        this.relationshipReturnViewport = undefined
        this.relationshipReturnSelection = undefined
    }

    private openRelationshipSummary(link: Link) {
        this.openRelationshipSummaryScope({
            name: this.collapsedTrunkName(link) || this.relationshipSummaryName(link),
            originalIDs: [...link.data.__summaryOriginalIDs],
            representedCount: link.data.__summaryMemberIDs.length
        })
    }

    private edgeOriginalIDs(link: Link): string[] {
        return [...topologySummaryNeighborhood(link.data.__summaryOriginalIDs || [link.id],
            this.collectedRelations, this.nodes, false).linkIDs]
    }

    private edgeInspectionName(link: Link): string {
        return link.data.__relationSummary ? this.relationshipSummaryName(link)
            : `${this.displayedNodeName(link.source)} ↔ ${this.displayedNodeName(link.target)}`
    }

    private matchingManualEdges(link: Link): Link[] {
        return this.edgeManualLinks.filter(other => (other.source.id === link.source.id && other.target.id === link.target.id)
            || (other.source.id === link.target.id && other.target.id === link.source.id))
    }

    private captureEdgeMemberGrids(link: Link): FieldMemberGrids | undefined {
        const plan = this.objectFieldPlan
        if (!plan || plan.orientation === 'horizontal' || plan.staggered) return
        const grids = new Map<string, { order: string[]; columns: number }>()
        for (const group of [link.source, link.target]) {
            if (!group.data?.IsTopologyGroup) continue
            const bands = new Map<number, { id: string; x: number; y: number }[]>()
            for (const member of group.children) {
                const point = plan.positions.get(member.id)
                if (!point) continue
                const weight = member.getWeight(), band = bands.get(weight) ?? []
                band.push({ id: member.id, ...point })
                bands.set(weight, band)
            }
            bands.forEach((members, weight) => {
                const rows: typeof members[] = []
                // Expanded members can sit a few units below their row's top.
                // A half-row tolerance is enough to recover the rendered slots.
                for (const member of members.sort((a, b) => a.y - b.y)) {
                    const row = rows[rows.length - 1]
                    if (row && member.y - row[0].y < topologyTokens.node.height / 2) row.push(member)
                    else rows.push([member])
                }
                const order = ([] as string[]).concat(...rows.map(row => row.sort((a, b) => a.x - b.x).map(member => member.id)))
                grids.set(JSON.stringify([group.id, weight]), { order, columns: rows[0].length })
            })
        }
        return grids
    }

    private toggleInspectedEdge(link: Link) {
        if (this.edgeInspection?.link.id === link.id) {
            this.closeEdgeInspection()
            return
        }
        const originalIDs = this.edgeOriginalIDs(link)
        const manual = this.matchingManualEdges(link)
        // Reuse the existing topology expansion budget as the conservative
        // guard until Phase 7E measures large edge scopes.
        if (originalIDs.length > defaultMaxExpandSize) {
            this.openEdgeDetails(link, '이 범위의 관계는 원본 보기에서 탐색할 수 있습니다.', true)
            return
        }
        const plan = topologyRelationRevealPlan(originalIDs, id => this.edgeRevealNodes(id))
        if (!plan || plan.addedNodes.length > defaultMaxExpandSize) {
            this.openEdgeDetails(link, '일부 끝점은 이 화면에서 함께 펼칠 수 없습니다.', true)
            return
        }

        const prior = this.edgeInspection
        const layoutBefore = prior?.layoutBefore ?? this.objectFieldLayoutCache
        const relayout = this.releaseEdgeInspection()
        const addedNodeIDs = new Set<string>()
        for (const node of plan.addedNodes) {
            if (this.selectedGroupListNodeIDs.has(node.id)) continue
            addedNodeIDs.add(node.id)
        }
        // A different investigation may already have exposed required
        // endpoints. Keep only its additions on the new originals' paths.
        for (const id of originalIDs) {
            const edge = this.collectedRelations.get(id)!
            for (const end of [edge.source, edge.target]) {
                for (let node = this.nodes.get(end.id); node && node !== this.root; node = node.parent || undefined) {
                    if (prior?.addedNodeIDs?.has(node.id)) addedNodeIDs.add(node.id)
                }
            }
        }
        const groups = new Set<Node>()
        for (const id of addedNodeIDs) {
            const node = this.nodes.get(id)
            if (!node) continue
            this.selectedGroupListNodeIDs.add(id)
            const group = this.nodeGroup.get(id)?.wrapped
            if (group) groups.add(group)
        }
        this.edgeInspection = { link, originalIDs, manual, displayedIDs: plan.displayedIDs, addedNodeIDs,
            openedNodeIDs: new Set(), layoutBefore }
        groups.forEach(group => this.syncGroupDisplaySize(group))
        this.edgeInspectionFocusID = link.id
        if (relayout || addedNodeIDs.size || [link.source, link.target].some(node => node.data?.IsTopologyGroup)) {
            this.cancelScheduledZoomFit()
            this.renderTree()
        } else this.renderLinks()
        this.scheduleEdgeControls()
    }

    private releaseEdgeInspection(): boolean {
        const inspection = this.edgeInspection
        if (inspection && this.inspectedDetailLink && !this.relationshipExplorer) this.closeInspectedLinkDetail()
        const added = inspection?.addedNodeIDs
        // Carry only still-open deliberate drill-downs out of the scope.
        // A VM opened and folded during the scope remains temporary.
        if (inspection && added?.size) for (const id of inspection.openedNodeIDs) {
            const owners: string[] = []
            let node = this.nodes.get(id)
            const seen = new Set<string>()
            while (node && node !== this.root && node.state.expanded && !seen.has(node.id)) {
                seen.add(node.id)
                owners.push(node.id)
                node = node.parent || undefined
            }
            if (node === this.root) owners.forEach(id => added.delete(id))
        }
        const hadScopedLayout = !!this.objectFieldPlan?.fanoutPadding?.size || !!inspection?.memberGrids?.size
        const layoutBefore = inspection?.layoutBefore
        this.expandedEdgeBundle = undefined
        this.fanoutJunctionCache = undefined
        if (this.edgeInspection) this.clearExpandedEdgeTrace()
        this.edgeInspection = undefined
        this.edgeDetails = undefined
        this.edgeOriginalReturnID = undefined
        // Only the normal layout cache may reuse this plan; the complete
        // layout key still validates dimensions, membership and relations.
        if (hadScopedLayout && layoutBefore) this.objectFieldLayoutCache = layoutBefore
        if (!added?.size) return hadScopedLayout
        const groups = new Set<Node>()
        for (const id of added) {
            this.selectedGroupListNodeIDs.delete(id)
            const group = this.nodeGroup.get(id)?.wrapped
            if (group) groups.add(group)
        }
        groups.forEach(group => this.syncGroupDisplaySize(group))
        return true
    }

    private closeEdgeInspection() {
        this.edgeInspectionFocusID = this.edgeInspection?.link.id
        const relayout = this.releaseEdgeInspection()
        if (relayout) this.renderTree()
        else this.renderLinks()
        this.scheduleEdgeControls()
    }

    private traceableOriginal(link: Link) {
        if (this.relationshipExplorer || !this.edgeInspection?.displayedIDs.has(link.id)) return undefined
        const original = this.collectedRelations.get(link.id)
        return original?.source.id === this.linkOriginalSourceID(link)
            && original.target.id === this.linkOriginalTargetID(link) ? original : undefined
    }

    private expandedFanoutScope(anchor: (id: string) => string | undefined): FanoutScope | undefined {
        const inspection = this.edgeInspection
        if (!inspection || this.relationshipExplorer || this.nodeTagActive.toLowerCase() === 'kubernetes'
            || ![inspection.link.source, inspection.link.target].some(node => node.data?.IsTopologyGroup)) return
        const originals: FanoutScope['originals'] = []
        for (const id of inspection.originalIDs) {
            const edge = this.collectedRelations.get(id)
            if (!edge) return
            const sourceID = anchor(edge.source.id), targetID = anchor(edge.target.id)
            if (!sourceID || !targetID || sourceID === targetID) return
            originals.push({ id, sourceID, targetID })
        }
        return { source: inspection.link.source.id, target: inspection.link.target.id, originals,
            directed: !!inspection.link.data.__summaryDirected, corridors: true }
    }

    private expandedFanoutJunctions(trunk: Link, path: string, branches: BundleBranch[], peers: () => { source: number[]; target: number[] }) {
        const plan = this.objectFieldPlan, ink = this.fieldRoutingScene?.fanoutInk()
        if (!plan || !ink || plan.orientation === 'horizontal' || plan.staggered) return
        const cached = this.fanoutJunctionCache
        if (cached?.plan === plan && cached.linkID === trunk.id && cached.path === path) return cached
        const side = (name: 'source' | 'target') => {
            const members = branches.filter(branch => branch.side === name)
            const bounds = plan.regions.get(trunk[name].id)
            if (!bounds || !members.length) return
            const targets = members.map(branch => plan.positions.get(branch.nodeID)!)
            return { bounds, branch: members[0], targets }
        }
        const result = topologyFanoutJunctions(path, side('source'), side('target'), ink,
            new Set([trunk.source.id, trunk.target.id]), peers())
        if (result) return this.fanoutJunctionCache = { ...result, plan, linkID: trunk.id, path }
    }

    private fanoutRoutingInputs(groupID: string, inputs: Map<string, FanoutRoutingInputs>) {
        const scene = this.fieldRoutingScene, region = this.objectFieldPlan?.regions.get(groupID)
        if (!region || !scene) return
        let routing = inputs.get(groupID)
        if (!routing) {
            const ink = scene.fanoutInk(), members = new Set(region.nodeIDs)
            const belongs = (box: TopologyTextBounds) => members.has(box.nodeID) && box.nodeID !== groupID
            const icons = ink.icons.filter(belongs)
            const columns = new Map<number, number[]>()
            for (const peer of this.d3nodes.get(groupID)?.data.wrapped.children || []) {
                const point = this.d3nodes.get(peer.id)
                if (!point) continue
                const weight = peer.getWeight()
                const xs = columns.get(weight)
                if (xs) xs.push(point.x)
                else columns.set(weight, [point.x])
            }
            for (const [weight, xs] of columns) columns.set(weight, [...new Set(xs)])
            routing = { boxes: [...ink.labels.filter(belongs), ...icons], branchInk: [...ink.branchLabels.filter(belongs), ...icons], columns }
            inputs.set(groupID, routing)
        }
        return routing
    }

    private expandedFanoutBranch({ branch, terminal, icon }: FanoutMember, groupID: string, inputs: Map<string, FanoutRoutingInputs>) {
        const scene = this.fieldRoutingScene, region = this.objectFieldPlan?.regions.get(groupID)
        if (!region || !scene || (branch.port !== 'top' && branch.port !== 'bottom')) return
        const paths = this.fanoutBranchPaths.get(scene) ?? new Map<string, { key: string; path?: string }>()
        this.fanoutBranchPaths.set(scene, paths)
        const id = JSON.stringify([groupID, branch.side, branch.nodeID])
        const key = JSON.stringify([branch.port, branch.join, terminal, icon])
        const prior = paths.get(id)
        if (prior?.key === key) return prior.path
        const routing = this.fanoutRoutingInputs(groupID, inputs)!
        const member = this.d3nodes.get(branch.nodeID)?.data.wrapped
        const path = topologyDirectionalBranch(branch, terminal, icon, region, routing.boxes,
            member && routing.columns.get(member.getWeight()), routing.branchInk)
        paths.set(id, { key, path })
        return path
    }

    private prepareExpandedEdgeBundle(trunk: Link, path: string, originals: Link[], canonical: string,
        peers: () => { source: number[]; target: number[] }): ExpandedEdgeBundle | undefined {
        const plan = this.objectFieldPlan
        if (!plan || originals.length !== this.edgeInspection?.originalIDs.length) return
        const end = (node: Node) => {
            const group = this.d3nodes.get(node.id)
            const region = group?.data.type === WrapperType.Group && node.state.expanded ? plan.regions.get(node.id) : undefined
            return { id: node.id, region: region && { ...region, nodeIDs: new Set(region.nodeIDs) } }
        }
        const branches = topologyBundleBranches(path, end(trunk.source), end(trunk.target),
            originals.map(edge => ({ id: edge.id, sourceID: edge.source.id, targetID: edge.target.id })),
            !!trunk.data.__summaryDirected)
        if (!branches) return
        const junction = this.expandedFanoutJunctions(trunk, canonical || path, branches, peers)
        const controls = topologyCurveControlPoints(path)
        const hasSide = (side: 'source' | 'target') => branches.some(branch => branch.side === side)
        const sourceX = junction && hasSide('source') ? junction.sourceX : controls[0].x
        const targetX = junction && hasSide('target') ? junction.targetX : controls[controls.length - 1].x
        const moved = topologyMoveFanoutJunctions(path, sourceX, targetX)
        const ink = this.fieldRoutingScene?.fanoutInk()
        const endPoint = controls[controls.length - 1]
        const longCurve = controls.length === 4
            && Math.hypot(controls[0].x - endPoint.x, controls[0].y - endPoint.y) >= topologyTokens.fieldEdge.cornerRadius * 38
        const bundle: ExpandedEdgeBundle = { trunk,
            path: ink && (junction || longCurve) ? topologyFanoutTrunk(moved, ink, new Set([trunk.source.id, trunk.target.id])) : moved,
            branches: new Map(), byNode: new Map() }
        bundle.path = this.fieldRoutingScene?.avoidObjectInk(bundle.path, new Set([trunk.source.id, trunk.target.id]), trunk.state) ?? bundle.path
        const inputs = new Map<string, FanoutRoutingInputs>()
        const members: { source: FanoutMember[]; target: FanoutMember[] } = { source: [], target: [] }
        for (const branch of branches) {
            branch.join = { ...branch.join, x: branch.side === 'source' ? sourceX : targetX }
            const node = this.d3nodes.get(branch.nodeID)
            if (!node || !this.usesCompactObjectNode(node)
                || this.isObjectFieldContainer(node) && node.data.wrapped.state.expanded) return
            const { iconOffsetY, iconRadius } = this.objectFieldIconGeometry(node)
            const y = node.y + iconOffsetY
            const bottom = this.reservedFieldTerminal(branch.nodeID)
            const terminal = branch.port === 'bottom' ? { x: node.x, y: bottom ? topologyLabelBottomAnchor(bottom, 7) : y + iconRadius }
                : branch.port === 'top' ? { x: node.x, y: y - iconRadius }
                    : { x: node.x + (branch.port === 'left' ? -iconRadius : iconRadius), y }
            members[branch.side].push({ branch, terminal, icon: { x: node.x, y, radius: iconRadius } })
        }
        // The inspected summary owns the compatible original set. Its two
        // faces can share strokes independently, preserving each member's IDs.
        for (const side of ['source', 'target'] as const) {
            const group = trunk[side], rows = members[side]
            if (!rows.length) continue
            const region = plan.regions.get(group.id)
            let shared: FanoutStroke[] | undefined
            const scene = this.fieldRoutingScene
            if (region && scene && rows.length > 1) {
                const cache = this.fanoutSharedPaths.get(scene) ?? new Map<string, { key: string; strokes?: FanoutStroke[] }>()
                this.fanoutSharedPaths.set(scene, cache)
                const id = `${trunk.id}-${side}`, key = JSON.stringify(rows)
                const prior = cache.get(id)
                if (prior?.key === key) shared = prior.strokes
                else {
                    const routing = this.fanoutRoutingInputs(group.id, inputs)
                    if (routing) shared = topologySharedFanout(rows, region, routing.branchInk, ([] as number[]).concat(...routing.columns.values()))
                    cache.set(id, { key, strokes: shared })
                }
            }
            const strokes = shared ?? rows.map(member => {
                const { branch, terminal } = member
                const geometry = topologyBundleBranchPath(branch, terminal)
                const endpoints = new Set([branch.nodeID, trunk.source.id, trunk.target.id])
                const state = this.d3nodes.get(branch.nodeID)!.data.wrapped.state
                const path = this.expandedFanoutBranch(member, group.id, inputs)
                    ?? this.fieldRoutingScene?.avoidNodeInk(geometry, endpoints, state) ?? geometry
                return { key: branch.nodeID, member, path, originalIDs: branch.originalIDs }
            })
            for (const stroke of strokes) {
                const branch = stroke.member?.branch ?? { ...rows[0].branch, nodeID: group.id, originalIDs: stroke.originalIDs }
                const node = this.d3nodes.get(branch.nodeID)!.data.wrapped
                const source = side === 'source' ? node : trunk.source
                const target = side === 'target' ? node : trunk.target
                const key = stroke.member ? encodeURIComponent(stroke.key) : 'shared-' + stroke.key
                const id = `${trunk.id}-${side}-${key}`
                const link = new Link(id, trunk.tags, source, target, {
                    ...trunk.data, __edgeInspection: undefined,
                    __summaryMemberIDs: stroke.originalIDs, __summaryOriginalIDs: stroke.originalIDs
                }, { selected: false })
                bundle.branches.set(id, { branch, link, path: stroke.path, shared: !stroke.member })
            }
        }
        const groupedMembers = new Set([
            ...(plan.regions.get(trunk.source.id)?.nodeIDs || []),
            ...(plan.regions.get(trunk.target.id)?.nodeIDs || [])
        ])
        for (const original of originals) for (const endpoint of [original.source, original.target]) {
            for (let node: Node | null = endpoint; node; node = node.parent) {
                const ids = bundle.byNode.get(node.id) || new Set<string>()
                ids.add(original.id)
                bundle.byNode.set(node.id, ids)
                if (!node.parent || !groupedMembers.has(node.parent.id)) break
            }
        }
        return bundle
    }

    private paintExpandedEdgeTrace() {
        const inspection = this.relationshipExplorer ? undefined : this.edgeInspection
        const scene = this.g?.node()
        if (!scene) return
        const bundle = inspection ? this.expandedEdgeBundle : undefined
        const requested = inspection ? this.traceHoveredID || this.traceFocusedID : undefined
        const branch = requested && bundle?.branches.get(requested)?.branch
        const nodeIDs = this.relationHoveredID && bundle?.byNode.get(this.relationHoveredID)
        const exactID = requested || inspection?.tracedID
        const path = exactID && document.getElementById('link-' + exactID)
        const originalIDs = branch ? branch.originalIDs
            : bundle && requested === bundle.trunk.id ? inspection!.originalIDs : nodeIDs ? [...nodeIDs]
            : exactID && (bundle?.trunk.data.__summaryOriginalIDs.includes(exactID)
                || path && path.hasAttribute('data-edge-trace')) ? [exactID] : []
        const originals = originalIDs.map(id => this.collectedRelations.get(id))
            .filter((original): original is RelationEdge => !!original)
        if (!originals.length && !scene.classList.contains('has-edge-trace')) return
        scene.querySelectorAll('.is-edge-traced, .is-edge-trace-endpoint').forEach(element => {
            element.classList.remove('is-edge-traced', 'is-edge-trace-endpoint')
        })
        scene.classList.toggle('has-edge-trace', originals.length > 0)
        if (!originals.length) return
        const paint = (id: string) => {
            document.getElementById('link-' + id)?.classList.add('is-edge-traced')
            document.getElementById('link-overlay-' + id)?.classList.add('is-edge-traced')
        }
        if (bundle) {
            const traced = new Set(originalIDs)
            paint(bundle.trunk.id)
            for (const [id, { branch }] of bundle.branches) if (branch.originalIDs.some(id => traced.has(id))) paint(id)
        }
        const visibleEndpoints = new Set<string>()
        for (const original of originals) {
            if (!bundle) paint(original.id)
            for (const endpoint of [original.source, original.target]) {
                const node = this.nodes.get(endpoint.id)
                if (node) visibleEndpoints.add(this.closestVisibleNodeID(node))
            }
        }
        for (const id of visibleEndpoints) document.getElementById('node-' + id)?.classList.add('is-edge-trace-endpoint')
        this.gGroupRegions.selectAll('path.topology-object-enclosure')
            .classed('is-edge-trace-endpoint', (region: TopologyGroupRegion) => visibleEndpoints.has(region.id))
    }

    private clearExpandedEdgeTrace() {
        const inspection = this.edgeInspection
        if (!inspection?.tracedID && !this.traceHoveredID && !this.traceFocusedID && !this.expandedEdgeBundle) return
        if (inspection) inspection.tracedID = undefined
        this.traceHoveredID = this.traceFocusedID = undefined
        this.syncExpandedEdgeTracePressed()
        this.paintExpandedEdgeTrace()
    }

    private selectExpandedEdgeTrace(link: Link) {
        const branch = this.expandedEdgeBundle?.branches.get(link.id)?.branch
        const id = branch?.originalIDs[0] || this.traceableOriginal(link)?.id
        if (!id) return
        const inspection = this.edgeInspection!
        if (inspection.tracedID === id) {
            inspection.tracedID = undefined
            this.closeInspectedLinkDetail()
        } else if (this.openInspectedLinkDetail(id)) inspection.tracedID = id
        this.syncExpandedEdgeTracePressed()
        this.paintExpandedEdgeTrace()
    }

    private openInspectedLinkDetail(id: string): boolean {
        const edge = this.collectedRelations.get(id)
        const original = this.links.get(id)
        if (!edge || original && isExpiredLLDPLink(original)) return false
        // Ownership edges may exist only in the collected graph. Preserve the
        // real pair and metadata, including interface samples on the endpoints.
        const link = original ?? new Link(id, [], edge.source as Node, edge.target as Node, edge.data, { selected: false })
        const previous = this.inspectedDetailLink
        this.inspectedDetailLink = link
        this.hoverPreview?.hide()
        this.props.onLinkSelected?.(link, true)
        if (previous && previous.id !== id) this.props.onLinkSelected?.(previous, false)
        return true
    }

    private closeInspectedLinkDetail(): boolean {
        const link = this.inspectedDetailLink
        if (!link) return false
        this.inspectedDetailLink = undefined
        this.props.onLinkSelected?.(link, false)
        return true
    }

    private syncExpandedEdgeTracePressed() {
        this.gLinkWraps?.selectAll<SVGPathElement, Link>('path.link-wrap[data-edge-trace]')
            .attr('aria-pressed', link => {
                const branch = this.expandedEdgeBundle?.branches.get(link.id)?.branch
                return link.id === this.expandedEdgeBundle?.trunk.id || branch && (branch.originalIDs.length > 1
                    || this.expandedEdgeBundle?.branches.get(link.id)?.shared) ? null
                    : String(this.edgeInspection?.tracedID === (branch?.originalIDs[0] || link.id))
            })
    }

    private nearestEdgeHit(input: MouseEvent): Link | undefined {
        const wraps = this.gLinkWraps.node()
        if (!wraps) return
        const candidates: Array<{ edge: Link; path: string }> = []
        for (const element of document.elementsFromPoint(input.clientX, input.clientY)) {
            if (element.parentElement !== wraps || !element.classList.contains('link-wrap')) continue
            const edge = select<SVGPathElement, Link>(element as SVGPathElement).datum()
            const path = element.getAttribute('d')
            if (path && this.linkHitPointerEvents(edge) !== 'none') candidates.push({ edge, path })
        }
        const [x, y] = mouse(this.g.node())
        return topologyNearestOriginalStroke({ x, y }, candidates, .25 / this.currentZoom())
    }

    private expandedBranchName(link: Link) {
        const stroke = this.expandedEdgeBundle?.branches.get(link.id)
        if (!stroke) return
        const { branch } = stroke
        if (stroke.shared) return `공통 경로 · 원본 관계 ${branch.originalIDs.length}건`
        const original = branch.originalIDs.length === 1 ? this.links.get(branch.originalIDs[0]) : undefined
        if (original) return `${this.edgeControlName(original)} · 관계 상세`
        const node = branch.side === 'source' ? link.source : link.target
        return `${this.displayedNodeName(node)} · 원본 관계 ${branch.originalIDs.length}건 · 관계 요약`
    }

    private edgeRevealNodes(id: string): Node[] | undefined {
        const edge = this.collectedRelations.get(id)
        if (!edge) return
        const reveal: Node[] = []
        for (const endpoint of [edge.source, edge.target]) {
            const seen = new Set<string>()
            let found = false
            for (let node = this.nodes.get(endpoint.id); node && node !== this.root && !seen.has(node.id); node = node.parent || undefined) {
                seen.add(node.id)
                if (this.props.nodeVisible && !this.props.nodeVisible(node)
                    || this.props.displayNodeVisible && !this.props.displayNodeVisible(node)) return
                if (this.d3nodes.get(node.id)?.data.type === WrapperType.Normal) {
                    found = true
                    break
                }
                const group = this.nodeGroup.get(node.id)
                if (group && this.d3nodes.has(group.id)) {
                    // A group can expose its own member. Objects below that
                    // member stay folded until their owner is opened.
                    reveal.push(node)
                    found = true
                    break
                }
            }
            if (!found) return
        }
        return reveal
    }

    private openEdgeDetails(link: Link, note?: string, includeManual = false) {
        const manual = !includeManual ? [] : this.edgeInspection?.link.id === link.id
            ? this.edgeInspection.manual : this.matchingManualEdges(link)
        this.edgeDetails = { link, note, anchorID: link.id, manual: manual.filter(other => other.id !== link.id) }
        this.scheduleEdgeControls()
    }

    private closeEdgeDetails() {
        this.edgeInspectionFocusID = this.edgeDetails?.anchorID
        this.edgeDetails = undefined
        this.scheduleEdgeControls()
    }

    private inspectEdgeOriginals(link: Link, anchorID = link.id) {
        const originalIDs = this.edgeOriginalIDs(link)
        if (!originalIDs.length) { this.closeEdgeDetails(); return }
        this.edgeDetails = undefined
        this.edgeOriginalReturnID = anchorID
        this.openRelationshipSummaryScope({ name: this.edgeInspectionName(link),
            originalIDs, representedCount: originalIDs.length })
    }

    private updateEdgeControlLinks(links: Link[]) {
        if (!this.edgeControls) return
        const enabled = this.objectFieldPlan && !this.relationshipExplorer && !this.topologyNodeFocus
            && this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const summaries = enabled ? links.filter(link => link.data?.__edgeInspection && this.linkDisplayOpacity(link) > 0) : []
        this.edgeManualLinks = enabled ? links.filter(link => {
            if (link.data?.__relationSummary || this.linkDisplayOpacity(link) <= 0) return false
            const original = this.collectedRelations.get(link.id)
            return !!original && /^수동/.test(relationshipRelation(original)?.evidence || '') && this.edgeOriginalIDs(link).length === 1
        }) : []
        this.edgeControlLinks = summaries
        const details = this.edgeDetails
        if (!this.relationshipExplorer && details) {
            const current = this.expandedEdgeBundle?.branches.get(details.link.id)?.link
                ?? links.find(link => link.id === details.link.id)
            if (!current || this.linkDisplayOpacity(current) <= 0
                || this.edgeOriginalIDs(current).slice().sort().join() !== this.edgeOriginalIDs(details.link).slice().sort().join()) {
                this.edgeDetails = undefined
            }
        }
        const inspection = this.edgeInspection
        if (inspection && !this.relationshipExplorer) {
            const byID = new Map(links.map(link => [link.id, link]))
            const invalid = !enabled || this.edgeOriginalIDs(inspection.link).length !== inspection.originalIDs.length
                || inspection.originalIDs.some(id => {
                    const link = byID.get(id)
                    return !link || !this.traceableOriginal(link)
                })
            if (invalid) {
                const relayout = this.releaseEdgeInspection()
                window.requestAnimationFrame(() => {
                    if (!this.svgDiv?.isConnected || this.relationshipExplorer) return
                    if (relayout) this.renderTree()
                    else this.renderLinks()
                })
            }
        }
        this.scheduleEdgeControls?.()
    }

    private setFieldEdgeHover(link: Link, active: boolean) {
        if (active ? this.fieldHoveredLinkID === link.id : this.fieldHoveredLinkID !== link.id) return
        this.fieldHoveredLinkID = active ? link.id : undefined
        if (this.nodeTagActive.toLowerCase() === 'kubernetes') {
            this.renderLinks()
            this.syncTopologyRelationEmphasis(this.relationHoveredID)
            return
        }
        if (link.data?.__edgeInspection) {
            // This link is already a projection. Hover only changes its ink
            // and badge, and cannot change the collected members or routes.
            const button = Array.from(this.edgeControls?.querySelectorAll<HTMLElement>('.topology-edge-badge') || [])
                .find(candidate => candidate.dataset.edgeId === link.id)
            if (button) {
                const muted = !active && button.dataset.edgeExpanded !== 'true'
                    && this.linkDisplayOpacity(link) < fieldIdleLinkOpacity
                if (muted) button.dataset.edgeMuted = 'true'
                else delete button.dataset.edgeMuted
            }
        }
        document.getElementById('link-' + link.id)?.classList.toggle('is-edge-pointer-hovered', active)
        select<SVGGElement, Link>(document.getElementById('link-label-' + link.id) as unknown as SVGGElement)
            .style('opacity', item => this.linkLabelOpacity(item))
            .style('pointer-events', item => this.linkHitPointerEvents(item, true))
    }

    private scheduleEdgeControls() {
        if (!this.edgeControls || this.edgeControlFrame) return
        this.edgeControlFrame = window.requestAnimationFrame(() => {
            this.edgeControlFrame = 0
            if (this.edgeControls?.isConnected) this.paintEdgeControls()
        })
    }

    private paintEdgeControls() {
        const overlay = this.edgeControls!, bounds = overlay.getBoundingClientRect()
        const inspection = this.relationshipExplorer ? undefined : this.edgeInspection
        const visible = this.edgeControlLinks.filter(link => link.id !== inspection?.link.id)
            .filter(link => this.linkDisplayOpacity(link) > 0)
            .sort((a, b) => a.id.localeCompare(b.id))
        if (inspection?.displayedIDs) visible.unshift(inspection.link)
        const occupied = visible.length && this.svgDiv ? Array.from(this.svgDiv.querySelectorAll(
            'g.node:not(.topology-node-exiting) .topology-object-node__type, g.node:not(.topology-node-exiting) .topology-object-node__name, ' +
            '.topology-node-count, .topology-object-node__stack-count, .topology-node-status, ' +
            'g.link-label:not([style*="opacity: 0;"]), .level-label'))
            .filter(element => getComputedStyle(element).visibility === 'visible')
            .map(element => element.getBoundingClientRect())
            .filter(rect => rect.width && rect.height && rect.right > bounds.left && rect.left < bounds.right
                && rect.bottom > bounds.top && rect.top < bounds.bottom) : []
        const placements: { link: Link; x: number; y: number; width: number; height: number; label: string; expanded: boolean }[] = []
        const pathFor = (id: string) => document.getElementById('link-' + id) as unknown as SVGPathElement | null
        const groupClearanceReach = 160
        let moving = false
        const candidateCache = this.edgeBadgeCandidates
        function* points(path: SVGPathElement | null, withinOverlay: boolean, reach: number, searchFraction: number) {
            const geometry = path?.getAttribute('d')
            if (!path || !geometry) return
            const transitions = (path as SVGPathElement & { __transition?: Record<string, { name: string }> }).__transition
            moving ||= !!transitions && Object.values(transitions).some(t => t.name === 'link-geometry')
            // A badge cannot fit if the entire path lies outside the overlay.
            // Check again each paint so panning and in-flight paths can enter it.
            if (withinOverlay) {
                const pathBounds = path.getBoundingClientRect()
                if (pathBounds.right < bounds.left || pathBounds.left > bounds.right
                    || pathBounds.bottom < bounds.top || pathBounds.top > bounds.bottom) return
            }
            const matrix = path.getScreenCTM()
            if (!matrix) return
            const prior = candidateCache.get(path)
            const cache = prior?.path === geometry && prior.scale === scale
                ? prior : { path: geometry, scale, length: path.getTotalLength(), points: [] }
            // Memoize only the candidates actually requested. A repeated pan
            // projects the same local points through the current screen matrix.
            if (cache !== prior) candidateCache.set(path, cache)
            const { length, points: local } = cache
            if (!length || !scale) return
            const midpoint = length / 2
            const candidate = (index: number, at: number) => local[index] || (local[index] = path.getPointAtLength(at))
            const project = (point: DOMPoint) => ({ point: point.matrixTransform(matrix), local: point })
            yield project(candidate(0, midpoint))
            let index = 1
            // Search outward from the midpoint in screen pixels and stay
            // clear of either terminal. Badge placement never alters d.
            for (let pixels = 2; pixels <= Math.min(reach, length * scale * searchFraction); pixels += 2) {
                yield project(candidate(index++, midpoint - pixels / scale))
                yield project(candidate(index++, midpoint + pixels / scale))
            }
        }
        const overlaps = (x: number, y: number, width: number, height: number) => x - width / 2 < bounds.left
            || x + width / 2 > bounds.right || y - height / 2 < bounds.top || y + height / 2 > bounds.bottom
            || occupied.some(box => x + width / 2 > box.left && x - width / 2 < box.right
                && y + height / 2 > box.top && y - height / 2 < box.bottom)
        const anchorPoint = (link: Link, fits: (point: DOMPoint, local: DOMPoint) => boolean, withinOverlay = true, reach = 64, searchFraction = .42) => {
            const expanded = link.id === inspection?.link.id && inspection.displayedIDs
            const bundle = expanded && this.expandedEdgeBundle
            const representative = pathFor(link.id)
            for (const id of bundle ? [bundle.trunk.id] : expanded && !representative?.getAttribute('d') ? expanded : [link.id]) {
                for (const { point, local } of points(pathFor(id), withinOverlay, reach, searchFraction)) {
                    if (fits(point, local)) return { point, local }
                }
            }
        }
        const badgeInk = new Map<string, NonNullable<ReturnType<typeof topologyBadgeCollisionProbe>>>()
        const transform = (this.g.node() as SVGGElement | null)?.getScreenCTM()
        const scale = transform ? Math.hypot(transform.a, transform.b) : 0
        const groupFrames = visible.length && scale ? Array.from(this.objectFieldPlan?.regions.values() ?? []).filter(region => {
            const node = this.d3nodes.get(region.id)
            return node?.data.type === WrapperType.Group && node.data.wrapped.state.expanded && this.isObjectFieldContainer(node)
        }) : []
        let changedInk = scale !== this.edgeBadgeScale
        if (scale) {
            const active = new Set<string>()
            if (visible.length) this.gLinks.selectAll<SVGPathElement, Link>('path.link').each(function (link) {
                if (Number(this.style.opacity) > 0 && this.getAttribute('d')) active.add(link.id)
            })
            for (const id of this.edgeBadgeProbes.keys()) if (!active.has(id)) {
                this.edgeBadgeProbes.delete(id)
                changedInk = true
            }
            for (const id of active) {
                const path = pathFor(id)?.getAttribute('d')
                if (!path) {
                    changedInk = this.edgeBadgeProbes.delete(id) || changedInk
                    continue
                }
                let cached = this.edgeBadgeProbes.get(id)
                if (!cached || cached.path !== path) {
                    changedInk = true
                    cached = { path, probe: topologyBadgeCollisionProbe(path) }
                    this.edgeBadgeProbes.set(id, cached)
                }
                if (cached.probe) badgeInk.set(id, cached.probe)
            }
        }
        if (changedInk) this.edgeBadgeClearance = new WeakMap()
        this.edgeBadgeScale = scale
        const clearOfOtherStrokes = (id: string, local: DOMPoint, radius: number) => {
            if (!scale) return true
            const prior = this.edgeBadgeClearance.get(local)
            if (prior?.radius === radius) return prior.clear
            let clear = true
            for (const [other, probe] of badgeInk) {
                if (other === id || !probe(local.x, local.y, radius / scale)) continue
                clear = false
                break
            }
            this.edgeBadgeClearance.set(local, { radius, clear })
            return clear
        }
        for (const link of visible) {
            const expanded = link.id === inspection?.link.id && !!inspection.displayedIDs
            const label = expanded ? '−' : String(link.data.__summaryOriginalIDs.length)
            const width = label.length <= 2 ? 28 : label.length * 8 + 14
            const fits = (point: DOMPoint, local: DOMPoint, height: number) =>
                !overlaps(point.x, point.y, width, height) && clearOfOtherStrokes(link.id, local, Math.max(height / 2, width / 2))
            const standard = anchorPoint(link, (candidate, local) => fits(candidate, local, 28))
                || anchorPoint(link, (candidate, local) => fits(candidate, local, 28), true, groupClearanceReach)
                || (!expanded && this.collapsedGroupIngressEnd(link, this.d3nodes.get(link.source.id)?.y, this.d3nodes.get(link.target.id)?.y)
                    ? anchorPoint(link, (candidate, local) => fits(candidate, local, 28), true, groupClearanceReach * 2, .46)
                    : undefined)
            const height = standard ? 28 : 24
            const fallback = standard
                || anchorPoint(link, (candidate, local) => fits(candidate, local, height), true, groupClearanceReach)
            if (!fallback) continue
            const halfWidth = (width / 2 + 1) / scale, halfHeight = (height / 2 + 1) / scale
            const coversFrame = (point: DOMPoint, frame: typeof groupFrames[number]) =>
                point.x + halfWidth > frame.left && point.x - halfWidth < frame.right
                && point.y + halfHeight > frame.top && point.y - halfHeight < frame.bottom
            let placement = fallback
            if (groupFrames.some(frame => coversFrame(fallback.local, frame))) {
                const ends = new Set([link.source.id, link.target.id, this.linkOriginalSourceID(link), this.linkOriginalTargetID(link)])
                for (const id of link.data.__summaryOriginalIDs) {
                    const original = this.collectedRelations.get(id)
                    if (original) { ends.add(original.source.id); ends.add(original.target.id) }
                }
                const unrelated = groupFrames.filter(frame => !ends.has(frame.id) && !frame.nodeIDs.some(id => ends.has(id)))
                if (unrelated.some(frame => coversFrame(fallback.local, frame))) {
                    const fitsOutside = (point: DOMPoint, local: DOMPoint) => fits(point, local, height)
                        && !unrelated.some(frame => coversFrame(local, frame))
                    // Only widen the search for a blocked badge. Keep its usual
                    // placement when no clear spot is available on the same path.
                    placement = anchorPoint(link, fitsOutside, true, groupClearanceReach) || fallback
                }
            }
            const { x, y } = placement.point
            occupied.push(new DOMRect(x - width / 2, y - height / 2, width, height))
            placements.push({ link, x: x - bounds.left, y: y - bounds.top, width, height, label, expanded })
        }
        const byID = new Map(placements.map(item => [item.link.id, item]))
        const buttons = select(overlay).selectAll<HTMLButtonElement, typeof placements[number]>('button.topology-edge-badge')
            .data(placements, item => item.link.id)
        buttons.exit().remove()
        buttons.enter().insert('button', '.topology-edge-inspector')
            .attr('type', 'button').attr('class', 'topology-edge-badge')
            .merge(buttons)
            .attr('data-edge-id', item => item.link.id)
            .attr('data-edge-count', item => item.link.data.__summaryOriginalIDs?.length ?? 1)
            .attr('data-edge-expanded', item => item.expanded ? 'true' : null)
            .attr('data-edge-muted', item => !item.expanded && this.fieldHoveredLinkID !== item.link.id
                && this.linkDisplayOpacity(item.link) < fieldIdleLinkOpacity ? 'true' : null)
            .attr('data-edge-tight', item => item.height < 28 ? 'true' : null)
            .attr('aria-expanded', item => String(item.expanded))
            .attr('aria-keyshortcuts', 'Shift+Enter Shift+F10')
            .attr('aria-label', item => `${this.edgeControlName(item.link)} · ${item.expanded ? '이 관계 접기' : '관계 펼치기'}`)
            .attr('title', item => `${this.edgeControlName(item.link)}\n원본 보기 · 우클릭 또는 Shift+Enter`)
            .style('left', item => `${item.x}px`).style('top', item => `${item.y}px`)
            .style('width', item => `${item.width}px`)
            .text(item => item.label)
            .on('click', item => this.toggleInspectedEdge(item.link))
            .on('contextmenu', item => { event.preventDefault(); this.openEdgeDetails(item.link, undefined, true) })
            .on('keydown.edge-details', item => this.onEdgeDetailsKey(item.link, event))
        const details = this.relationshipExplorer ? undefined : this.edgeDetails
        const anchor = details && (byID.get(details.anchorID) || (() => {
            const point = anchorPoint(details.link, () => true, false)?.point
            return point && { x: point.x - bounds.left, y: point.y - bounds.top }
        })())
        this.paintEdgeInspector(details, anchor, bounds)
        if (this.edgeInspectionFocusID && !this.relationshipExplorer) {
            const id = this.edgeInspectionFocusID
            const badge = Array.from(overlay.querySelectorAll<HTMLButtonElement>('.topology-edge-badge'))
                .find(button => button.dataset.edgeId === id)
            const wrap = this.gLinkWraps.selectAll<SVGPathElement, Link>('path.link-wrap')
                .filter(link => link.id === id).node()
            const target = badge || wrap
            if (target) {
                target.focus({ preventScroll: true })
                this.edgeInspectionFocusID = undefined
            } else if (!moving && !inspection?.displayedIDs) this.edgeInspectionFocusID = undefined
        }
        if (moving) this.scheduleEdgeControls()
    }

    private edgeControlName(link: Link) {
        const ids: string[] = link.data.__summaryOriginalIDs || [link.id]
        const original = this.collectedRelations.get(ids[0])
        const info = original && relationshipRelation(original)
        return `${this.edgeInspectionName(link)} · ${info?.label || link.data.RelationType || '관계'}` +
            `${info?.evidence ? ' · ' + info.evidence : ''} · 원본 ${ids.length}건`
    }

    private onEdgeDetailsKey(link: Link, input: KeyboardEvent) {
        if (!input.shiftKey || !['Enter', 'F10'].includes(input.key)) return
        input.preventDefault()
        input.stopPropagation()
        if (input.repeat) return
        if (input.key === 'Enter') this.inspectEdgeOriginals(link)
        else this.openEdgeDetails(link, undefined, true)
    }

    private paintEdgeInspector(details: EdgeDetails | undefined, anchor: { x: number; y: number } | undefined, bounds: DOMRect) {
        const panel = this.edgeInspector!
        if (!details) {
            panel.hidden = true
            this.paintedEdgeDetails = undefined
            return
        }
        const update = this.paintedEdgeDetails !== details
        panel.hidden = false
        if (update) {
            this.paintedEdgeDetails = details
            const content = select(panel)
            content.selectAll('*').remove()
            const title = content.append('div').attr('class', 'topology-edge-inspector-header')
            title.append('strong').text(this.edgeInspectionName(details.link))
            title.append('button').attr('type', 'button').attr('aria-label', '관계 정보 닫기')
                .text('×').on('click', () => this.closeEdgeDetails())
            const originalIDs = this.edgeOriginalIDs(details.link)
            const original = this.collectedRelations.get(originalIDs[0])
            const info = original && relationshipRelation(original)
            content.append('p').text(`${info?.label || details.link.data.RelationType || '관계'} · 원본 관계 ${originalIDs.length}개`)
            if (details.note) content.append('p').text(details.note)
            else if (!originalIDs.length) content.append('p').text('확인할 수 있는 원본 관계가 없습니다.')
            const actions = content.append('div').attr('class', 'topology-edge-inspector-actions')
            if (originalIDs.length) actions.append('button').attr('type', 'button').text(`원본 관계 ${originalIDs.length}개 보기`)
                .on('click', () => this.inspectEdgeOriginals(details.link, details.anchorID))
            for (const link of details.manual) {
                const count = this.edgeOriginalIDs(link).length
                if (!count) continue
                actions.append('button').attr('type', 'button').text(`수동 매핑 ${count}건 보기`)
                    .attr('aria-label', this.edgeControlName(link))
                    .on('click', () => this.inspectEdgeOriginals(link, details.anchorID))
            }
        }
        const x = anchor?.x ?? bounds.width / 2, y = anchor?.y ?? bounds.height / 2
        const width = panel.offsetWidth, height = panel.offsetHeight
        panel.style.left = `${Math.max(8, Math.min(x + 19 + width <= bounds.width ? x + 19 : x - width - 19, bounds.width - width - 8))}px`
        panel.style.top = `${Math.max(8, Math.min(y - 28, bounds.height - height - 8))}px`
        if (update) panel.focus({ preventScroll: true })
    }

    private openRelationshipSummaryScope(summary: RelationshipSummaryScope) {
        this.captureRelationshipFullView()
        this.closeInspectedLinkDetail()
        if (this.edgeInspection) this.clearExpandedEdgeTrace()
        // A display group is not a real anchor. Keep the previous selection and
        // project only the original endpoints into the existing explorer.
        this.relationshipExplorer = { hops: 1, types: new Set(), limit: Number.MAX_SAFE_INTEGER, summary }
        this.clearTopologyNodeFocus(); this.clearInfrastructureFocus()
        this.refreshRelationshipExplorer()
    }

    /** A scoped presentation of the same collected graph. Canonical parents,
     * expansion, grouping and relation data are never rewritten for exploration. */
    openRelationshipExplorer(id: string, resume = false): boolean {
        const node = this.nodes.get(id)
        if (!node || node.data?.IsTopologyGroup || kubernetesRelationNode(node) !== (this.nodeTagActive.toLowerCase() === 'kubernetes')) return false
        this.releaseEdgeInspection?.()
        this.captureRelationshipFullView()
        const previous = resume && this.relationshipLastView?.anchorID === id ? this.relationshipLastView : undefined
        this.relationshipExplorer = previous ? { anchorID: id, hops: previous.hops, types: new Set(previous.types), limit: previous.limit }
            : { anchorID: id, hops: 1, types: new Set(Object.keys(relationshipLabels(this.nodeTagActive.toLowerCase() === 'kubernetes')) as RelationshipRelationType[]), limit: this.nodeTagActive.toLowerCase() === 'kubernetes' ? Number.MAX_SAFE_INTEGER : 200 }
        this.clearTopologyNodeFocus(); this.clearInfrastructureFocus(); this.hoverPreview?.hide()
        this.selectNode(id, true, false, true)
        if (previous) this.relationshipReturnViewport = previous.transform
        this.refreshRelationshipExplorer(!previous)
        return true
    }

    closeRelationshipExplorer(restoreSelection = true) {
        if (!this.relationshipExplorer) return
        this.closeInspectedLinkDetail()
        const saved = this.relationshipFullView
        const view = this.relationshipExplorer
        if (view.anchorID) this.relationshipLastView = { anchorID: view.anchorID, hops: view.hops, types: new Set(view.types), limit: view.limit,
            transform: (this.svg.node() as any).__zoom || zoomIdentity }
        this.relationshipExplorer = undefined; this.relationshipNeighborhood = undefined; this.relationshipFullView = undefined
        if (this.edgeOriginalReturnID) this.edgeInspectionFocusID = this.edgeOriginalReturnID
        this.edgeOriginalReturnID = undefined
        if (saved) {
            saved.expanded.forEach((expanded, id) => { const node = this.nodes.get(id); if (node) node.state.expanded = expanded })
            this.groupStates = new Map(Array.from(saved.groups, ([id, state]) =>
                [id, { ...state, selected: false, mouseover: false }]))
            this.selectedGroupListNodeIDs = new Set([...saved.displayed].filter(id => this.nodes.has(id)))
            this.pinnedContainerMiniNodeID = this.nodes.has(saved.pinnedMember) ? saved.pinnedMember : ''
            this.expandedContainerMiniNodeIDs = new Set([...saved.expandedMembers].filter(id => this.nodes.has(id)))
            this.relationshipReturnViewport = saved.transform
            this.relationshipReturnSelection = restoreSelection ? saved.selection : undefined
        }
        this.refreshRelationshipExplorer(false)
    }

    private applyRelationshipSelectionRestore() {
        const saved = this.relationshipReturnSelection
        if (!saved) return
        const selectedNodes = new Set(saved.items.filter(item => item.type === 'node').map(item => item.id))
        const selectedLinks = new Set(saved.items.filter(item => item.type === 'link').map(item => item.id))
        this.nodes.forEach((node, id) => { node.state.selected = selectedNodes.has(id) })
        this.groupStates.forEach((state, id) => { state.selected = selectedNodes.has(id) })
        this.links.forEach((link, id) => { link.state.selected = selectedLinks.has(id) && !isExpiredLLDPLink(link) })
    }

    private finishRelationshipSelectionRestore() {
        const saved = this.relationshipReturnSelection
        if (!saved) return
        this.relationshipReturnSelection = undefined
        // Group wrappers are rebuilt from the full view and may now have
        // different objects or no longer exist. Resolve only committed IDs.
        const selection: Array<Node | Link> = []
        for (const { id, type } of saved.items) {
            const element = type === 'node' ? this.nodeByID(id) : this.links.get(id)
            if (element?.state.selected) selection.push(element)
        }
        this.props.restoreRelationshipSelection?.(selection, saved.panelOpen && selection.length > 0)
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
        this.relationshipReturnSelection = undefined
        if (this.relationshipExplorer) this.closeRelationshipExplorer(false)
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
        if (hadFocus && this.objectFieldPlan && !this.relationshipExplorer) this.renderLinks()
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
        if (storedFocus && this.hierarchicalOverview) this.renderLinks()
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

    private syncKeyboardTabStops(all = false) {
        const previous = this.keyboardTabStopID
        this.keyboardTabStopID = this.keyboardNodeID
        this.gNodes?.selectAll<SVGGElement, D3Node>('g.node:not(.topology-node-exiting)')
            .filter(d => all || d.data.id === previous || d.data.id === this.keyboardNodeID).each((d, index, elements) => {
            const element = elements[index]
            const compact = this.usesCompactObjectNode(d)
            element.setAttribute('role', compact ? 'group' : 'button')
            if (compact) {
                element.removeAttribute('tabindex')
                element.removeAttribute('aria-pressed')
                element.removeAttribute('aria-label')
            }
            else {
                element.setAttribute('tabindex', d.data.id === this.keyboardNodeID ? '0' : '-1')
                element.setAttribute('aria-label', this.topologyNodeDisplayName(d))
                element.setAttribute('aria-pressed', String(element.classList.contains('node-selected')))
            }
            element.querySelectorAll('.topology-object-node__type[role="button"], .topology-object-node__toggle')
                .forEach(target => {
                    target.setAttribute('tabindex', d.data.id === this.keyboardNodeID ? '0' : '-1')
                    if (target.matches('.topology-object-node__type')) target.setAttribute('aria-pressed', String(element.classList.contains('node-selected')))
                })
        })
    }

    private focusTopologyNode(id: string) {
        const element = this.gNodes?.selectAll<SVGGElement, D3Node>('g.node:not(.topology-node-exiting)')
            .filter(d => d.data.id === id).node()
        if (!element?.isConnected) return
        const target = element.querySelector<HTMLElement>('.topology-object-node__type[role="button"]') || element
        const ink = [target, ...Array.from(element.querySelectorAll('.topology-object-node__name, .topology-object-node__badge, .topology-object-node__toggle'))]
            .map(part => part.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0)
        const rect = { left: Math.min(...ink.map(box => box.left)), right: Math.max(...ink.map(box => box.right)),
            top: Math.min(...ink.map(box => box.top)), bottom: Math.max(...ink.map(box => box.bottom)) }
        const viewport = this.svg.node().getBoundingClientRect()
        const left = viewport.left + Math.min(topologyLevelLabelSafeInset, viewport.width / 4)
        let right = viewport.right - 24
        document.querySelectorAll('[data-netdive-object-panel="true"]').forEach(panel => {
            const surface = panel.querySelector(':scope > .MuiPaper-root') || panel
            const style = getComputedStyle(surface), box = surface.getBoundingClientRect()
            if (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0'
                && box.width > 180 && box.height > 100 && box.left > left && box.right >= viewport.right - 24) right = Math.min(right, box.left - 16)
        })
        const top = viewport.top + 24, bottom = viewport.bottom - 24
        const dx = rect.left < left ? left - rect.left : rect.right > right ? right - rect.right : 0
        const dy = rect.top < top ? top - rect.top : rect.bottom > bottom ? bottom - rect.bottom : 0
        this.keyboardNodeID = id
        this.syncKeyboardTabStops()
        if (dx || dy) {
            const current = (this.svg.node() as any).__zoom || zoomIdentity
            this.cancelScheduledZoomFit()
            this.viewportManuallyAdjusted = true
            this.svg.interrupt().call(this.zoom.transform, zoomIdentity.translate(current.x + dx, current.y + dy).scale(current.k))
        }
        ;(target as HTMLElement).focus({ preventScroll: true })
    }

    private onNodeKeyDown(d: D3Node, input: KeyboardEvent) {
        // The group's native toggle and other controls own their own keys.
        if ((input.target as Element)?.closest('button, input, select, textarea, a') || input.altKey || input.metaKey || input.ctrlKey) return
        this.keyboardInput = true
        if (input.key === 'Enter' || input.key === ' ') {
            input.preventDefault(); input.stopPropagation()
            if (!input.repeat) this.nodeClicked(d, input, this.usesCompactObjectNode(d))
            return
        }
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(input.key)) return
        input.preventDefault(); input.stopPropagation()
        const nodes = this.gNodes.selectAll<SVGGElement, D3Node>('g.node:not(.topology-node-exiting)').data()
        let next: D3Node | undefined
        if (input.key === 'Home' || input.key === 'End') {
            nodes.sort((a, b) => a.y - b.y || a.x - b.x)
            next = nodes[input.key === 'Home' ? 0 : nodes.length - 1]
        }
        else {
            const horizontal = input.key === 'ArrowLeft' || input.key === 'ArrowRight'
            const sign = input.key === 'ArrowLeft' || input.key === 'ArrowUp' ? -1 : 1
            const distance = (node: D3Node) => {
                const primary = (horizontal ? node.x - d.x : node.y - d.y) * sign
                const secondary = Math.abs(horizontal ? node.y - d.y : node.x - d.x)
                return primary > 1 ? primary + secondary * 3 : Infinity
            }
            let best = Infinity
            nodes.forEach(node => { const score = distance(node); if (score < best) { best = score; next = node } })
        }
        if (next) this.focusTopologyNode(next.data.id)
    }

    private nodeClicked(d: D3Node, input = event, preview = false) {
        if (this.edgeInspection) this.clearExpandedEdgeTrace()
        this.closeInspectedLinkDetail()
        this.keyboardNodeID = d.data.id
        this.syncKeyboardTabStops()
        this.branchViewportAnchor = undefined
        input?.stopPropagation()
        if (!preview || this.nodeTagActive.toLowerCase() === 'kubernetes') this.hoverPreview?.hide()
        // Selection must never be followed by an older scene Fit, in either layer.
        this.cancelScheduledZoomFit()
        this.svg.interrupt()
        this.clearRaisedLinkLabel()
        this.hideNodeContextMenu()

        if (this.props.onNodeClicked) {
            this.props.onNodeClicked(d.data.wrapped, !preview)
        }
        if (preview) {
            const card = this.hoverPreviewCards.get(d.data.id)
            const anchor = document.getElementById('node-' + d.data.id)
            if (card && anchor) this.hoverPreview?.show(card, anchor, 'selection',
                this.hierarchicalOverview?.ownerID === d.data.id ? this.hierarchicalOverview.preview : undefined)
            else this.hoverPreview?.hide()
        }
        // Both D3's mousedown pan handling and raising the selected SVG group
        // discard default focus. Restore it after selection, without a new Fit.
        this.reactRoots.whenIdle().then(() => {
            if (!this.gNodes?.node()?.isConnected || this.keyboardNodeID !== d.data.id) return
            const element = this.gNodes.selectAll<SVGGElement, D3Node>('g.node').filter(node => node.data.id === d.data.id).node()
            const target = element?.querySelector<HTMLElement>('.topology-object-node__type[role="button"]') || element
            ;(target as HTMLElement | undefined)?.focus({ preventScroll: true })
        })
    }

    private nodeDoubleClicked(d: D3Node, input = event) {
        input?.stopPropagation()
        if (this.usesCompactObjectNode(d)) {
            if (!this.relationshipExplorer && !this.isObjectFieldContainer(d) && !d.data.wrapped.children.length) return
            this.hoverPreview?.hide()
        }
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
            .duration(this.motionDuration())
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
        this.svg.transition().duration(this.motionDuration()).call(this.zoom.transform, transform)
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
            select("#node-pinned-" + id).classed("is-active", true).style("opacity", 1)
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
        if (this.objectFieldPlan?.orientation === 'horizontal') return nodeBounds as DOMRect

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
            .duration(this.motionDuration())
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
            .classed("is-active", active)
            .style("opacity", active ? 1 : 0)

        if (!active) {
            return
        }

        this.moveTo(d.x, d.y)
    }

    unpinNodes() {
        selectAll("g.node-pinned").classed("is-active", false).style("opacity", 0)
    }

    private isLinkNodeSelected(link: Link): boolean {
        if (link.data?.__relationSummary) return link.source.state.selected || link.target.state.selected
            || link.data.__summaryMemberIDs.some((id: string) => {
                const member = this.links.get(id)
                return !!member && (member.source.state.selected || member.target.state.selected)
            })
        const focus = this.infrastructureFieldRelationFocus(link)
        if (focus) return focus.source || focus.target
        const originalSource = this.nodes.get(this.linkOriginalSourceID(link))
        const originalTarget = this.nodes.get(this.linkOriginalTargetID(link))

        // visibleLinks() can replace a grouped endpoint with its visible group
        // node. Keep the original endpoint selection in the decision so a
        // selected switch port or host still reveals its physical links.
        const selectedOwner = (node?: Node) => {
            if (!this.objectFieldPlan) return false
            const seen = new Set<string>()
            while (node && !seen.has(node.id)) {
                seen.add(node.id)
                if (this.nodeGroup.get(node.id)?.wrapped.state.selected) return true
                const rendered = this.d3nodes.get(node.id)
                if (rendered && this.isObjectFieldContainer(rendered) && node.state.selected) return true
                node = node.parent || undefined
            }
            return false
        }
        return link.source.state.selected || link.target.state.selected ||
            !!originalSource?.state.selected || !!originalTarget?.state.selected
            || selectedOwner(originalSource) || selectedOwner(originalTarget)
    }

    private infrastructureFieldRelationFocus(link: Link) {
        if (!this.objectFieldPlan || this.nodeTagActive.toLowerCase() === 'kubernetes'
            || this.relationshipExplorer || this.topologyNodeFocus || link.data?.__relationSummary) return
        const source = this.nodes.get(this.linkOriginalSourceID(link))
        const target = this.nodes.get(this.linkOriginalTargetID(link))
        if (!source || !target) return { source: false, target: false, sourceDirect: false, targetDirect: false }
        const selectedGroups = (endpoint: Node) => {
            const groups: string[] = [], seen = new Set<string>()
            for (let node: Node | null = endpoint; node && !seen.has(node.id); node = node.parent) {
                seen.add(node.id)
                const group = this.nodeGroup.get(node.id)
                if (group?.wrapped.state.selected) groups.push(group.id)
            }
            return groups
        }
        const sourceGroups = selectedGroups(source), targetGroups = selectedGroups(target)
        // A selected group contributes only if exactly one original endpoint
        // belongs to it. An explicitly selected resource still owns its direct edges.
        const sourceGroupID = sourceGroups.find(id => !targetGroups.includes(id))
        const targetGroupID = targetGroups.find(id => !sourceGroups.includes(id))
        const viaID = this.hierarchicalOverview?.visibleEvidence.get(link.id)
        const sourceDirect = source.state.selected || viaID === source.id
        const targetDirect = target.state.selected || viaID === target.id
        return {
            source: sourceDirect || !!sourceGroupID, target: targetDirect || !!targetGroupID,
            sourceDirect, targetDirect, sourceGroupID, targetGroupID
        }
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
        // Every hidden path, including a summarized original, must be inert.
        return (label ? this.linkLabelOpacity(link) : this.linkDisplayOpacity(link)) <= 0 ? 'none' : 'auto'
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
        if (this.expandedEdgeBundle?.trunk.id === link.id || this.expandedEdgeBundle?.branches.has(link.id)) return 1
        const inspection = this.edgeInspection
        if (inspection?.displayedIDs && inspection.originalIDs.includes(link.id)) {
            return this.traceableOriginal(link) ? 1 : 0
        }
        const overview = this.hierarchicalOverview
        if (overview?.coveredIDs.has(link.id) && !link.state.selected
            && (overview.group || link.source.id === overview.ownerID || link.target.id === overview.ownerID)) return 0
        if (link.data?.__fieldBundle) return link.data.__fieldBundle.opacity
        if (this.objectFieldPlan && this.fieldSummarizedLinkIDs.has(link.id)) return 0
        // Group selection alone never selects its children. A real, explicitly
        // selected bridge may reveal each collected relation to a collapsed
        // endpoint; the group is only its drawing anchor, never a measurement.
        if (this.isInfrastructureGroupLink(link) && !this.objectFieldPlan) {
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
        if (this.isContainerProxyLink(link) && !this.renderedLinkAttrs(link).label) return 0
        return this.objectFieldPlan ? this.fieldRelationContextActive ? .12 : fieldIdleLinkOpacity : 1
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
        this.syncCollapsedGroupCounts()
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
        if (link.data?.__relationSummary) return 0
        if (this.objectFieldPlan && !(link.state?.selected || this.links.get(link.id)?.state?.selected
            || this.fieldHoveredLinkID === link.id)) return 0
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
            if (this.expandedEdgeBundle) this.paintExpandedEdgeTrace()
        })
    }

    private isLinkVisible(link: Link): boolean {
        if (link.data?.__fieldBundle) return link.data.__fieldBundle.opacity > 0
        if (link.data?.__relationSummary) return !!link.data.__edgeInspection || this.isLinkNodeSelected(link)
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

    private prepareLevelLabel(d: LevelRect, seamless = false) {
        const fullTitle = this.weightTitles.get(d.weight) || 'Level ' + d.weight
        const key = `${fullTitle}:${this.levelLabelIcon(fullTitle, d.weight)}:${seamless}`
        const cached = this.levelGuideMetrics.get(d.weight)
        if (cached?.key === key) return cached
        const label = this.gLevelLabels.selectAll<SVGGElement, LevelRect>('g.level-label').filter(level => level.weight === d.weight)
        const previousDisplay = label.style('display')
        label.style('display', null)
        const title = label.select(seamless ? 'text.level-spotlight-title' : 'text.level-label-title')
            .style('font-size', '13px').attr('x', topologyLevelLabelSafeInset / 2).attr('y', 0)
        this.wrapLevelLabelTitle(title, fullTitle, topologyLevelLabelSafeInset - 32, 3, 17,
            topologyLevelLabelSafeInset / 2, topologyLayerTitleLines(fullTitle))
        // Measure once per title/glyph, not once per zoom frame. Geometry is in screen pixels.
        const titleBox = (title.node() as SVGTextElement).getBBox()
        const icon = label.select('text.level-label-icon').style('font-size', `${layerGuideIconPixels}px`).attr('y', 0)
        let iconBox = seamless ? { x: 0, y: 0, width: 0, height: 0 } : (icon.node() as SVGTextElement).getBBox()
        const size = Math.max(iconBox.width, iconBox.height)
        const iconFont = size > layerGuideIconPixels ? layerGuideIconPixels * layerGuideIconPixels / size : layerGuideIconPixels
        icon.style('font-size', `${iconFont}px`)
        if (!seamless) iconBox = (icon.node() as SVGTextElement).getBBox()
        const metrics = { key, titleY: titleBox.y, titleHeight: titleBox.height,
            iconY: iconBox.y, iconHeight: iconBox.height, iconFont }
        label.style('display', previousDisplay)
        this.levelGuideMetrics.set(d.weight, metrics)
        return metrics
    }

    private showLevelLabel(d: LevelRect, ticks: boolean, seamless: boolean, stacked = seamless) {
        const label = this.gLevelLabels.selectAll<SVGGElement, LevelRect>('g.level-label').filter(level => level.weight === d.weight)
        if (label.empty()) return
        const layout = this.levelGuideLayout.get(d.weight)
        if (!layout) return
        const metrics = !ticks || stacked ? this.prepareLevelLabel(d, stacked) : undefined
        if (layout.visible) {
            const scale = this.levelLabelScale()
            const centerY = layout.y * scale - this.absTransformY
            label.attr('transform', `translate(${-this.absTransformX},${centerY}) scale(${scale})`)
        }
        const title = this.weightTitles.get(d.weight) || 'Level ' + d.weight
        const names = layout.members.map(weight => this.weightTitles.get(weight) || 'Level ' + weight).join(' · ')
        const paintKey = JSON.stringify([ticks, stacked, layout.visible, layout.compact, layout.expandedHeight, names, layout.members, metrics?.key])
        const element = label.node()!
        // Pan changes position, not icon/title content or accessibility text.
        // Key by element so a newly mounted lane is always fully initialized.
        if (this.levelGuidePaintKeys.get(element) === paintKey) return
        this.levelGuidePaintKeys.set(element, paintKey)
        label.interrupt().style('opacity', 1).style('display', layout.visible ? null : 'none')
            .classed('level-label-compact', layout.compact).attr('aria-hidden', layout.visible ? null : 'true')
        if (!layout.visible) return
        const height = ticks && !stacked ? layerGuideTickRowHeight : layout.compact
            ? (stacked ? layerGuideStackedCompactHeight(layout.expandedHeight) : layerGuideCompactHeight) : layout.expandedHeight
        const hitInset = seamless ? 12 : 0
        label.select('rect.level-label-hit-area').attr('x', hitInset).attr('y', -height / 2)
            .attr('width', topologyLevelLabelSafeInset - 2 * hitInset).attr('height', height)
        label.attr('aria-label', names).attr('data-collapsed-weights', layout.members.join(','))
        label.select('title.level-label-tooltip').text(names)
        if (stacked && metrics) {
            const iconX = topologyLevelLabelSafeInset / 2
            const contentTop = -(layerGuideStackedIconPixels + 4 + metrics.titleHeight) / 2
            label.select('g.level-spotlight-icon')
                .attr('transform', `translate(${iconX},${contentTop + layerGuideStackedIconPixels / 2}) scale(${layerGuideStackedIconPixels / 32})`)
            const titleTop = layout.compact ? -metrics.titleHeight / 2 : contentTop + layerGuideStackedIconPixels + 4
            label.select('text.level-spotlight-title').attr('y', titleTop - metrics.titleY)
            return
        }
        if (!metrics) {
            label.select('text.level-label-tick-title').text(title)
            label.select('text.level-spotlight-title').text(title)
            return
        }
        const contentHeight = layerGuideIconPixels + 8 + metrics.titleHeight
        const iconCenterY = layout.compact ? 0 : -contentHeight / 2 + layerGuideIconPixels / 2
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

    private selectedLevelWeight(requireSingleLayer = false): number | null {
        if (!this.d3nodes) {
            return null
        }
        let weight: number | null = null
        for (const d3node of this.d3nodes.values()) {
            if (d3node.data.wrapped.state.selected) {
                const currentWeight = d3node.data.wrapped.getWeight()
                if (!requireSingleLayer) return currentWeight
                if (weight !== null && weight !== currentWeight) return null
                weight = currentWeight
            }
        }
        return weight
    }

    private updateLevelLabelActiveClass() {
        if (!this.gLevelLabels || !this.d3nodes) {
            return
        }
        const spotlight = this.usesLevelSpotlight()
        const selectedWeight = this.selectedLevelWeight(spotlight)
        this.spotlightWeight = spotlight ? selectedWeight : null
        if (this.levelSpotlightEnabled) {
            for (const layer of [this.gLevels, this.gLevelLabels]) {
                layer.selectAll('rect.level-spotlight-band')
                    .classed('is-active', (d: LevelRect) => d.weight === this.spotlightWeight)
            }
        }
        this.gLevelLabels.selectAll('g.level-label')
            .classed("level-label-active", (d: LevelRect) => selectedWeight !== null && d.weight === selectedWeight)
            .attr('aria-current', (d: LevelRect) => (spotlight || this.usesLevelGuideTicks() || this.usesSeamlessLayerGuide())
                && d.weight === selectedWeight ? 'true' : null)
        this.showAllLevelLabels()
        this.scheduleEdgeControls?.()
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

    private usesLevelGuideTicks(): boolean {
        return this.compareLevelGuideTicks && this.nodeTagActive.toLowerCase() !== 'kubernetes'
    }

    private usesSeamlessLayerGuide(): boolean {
        return this.compareSeamlessLayerGuide && this.nodeTagActive.toLowerCase() !== 'kubernetes'
    }

    private usesLevelSpotlight(): boolean {
        return this.levelSpotlightEnabled && this.nodeTagActive?.toLowerCase() !== 'kubernetes'
            && this.objectFieldPlan?.orientation !== 'horizontal'
    }

    private appendLayerSpotlight(layer: Selection<any, any, any, any>) {
        layer.append('g').attr('class', 'level-spotlight-bands')
            .classed('level-spotlight-bands--refined', !this.comparePhase5DSpotlight)
            .attr('pointer-events', 'none').attr('aria-hidden', 'true')
    }

    private renderLayerSpotlight() {
        if (!this.levelSpotlightEnabled) return
        // Phase 5D also paints a full-height slice over the rail mask.
        const layers = this.comparePhase5DSpotlight ? [this.gLevels, this.gLevelLabels] : [this.gLevels]
        for (const layer of layers) {
            const bands = layer.select('g.level-spotlight-bands').selectAll('rect')
                .data(this.usesLevelSpotlight() ? this.levelRects : [], (d: LevelRect) => d.weight)
            bands.exit().remove()
            bands.enter().append('rect').attr('class', 'level-spotlight-band')
                .attr('width', 1).merge(bands)
                .attr('y', (d: LevelRect) => d.bb.y)
                .attr('height', (d: LevelRect) => Math.max(0, d.bb.height))
        }
    }

    private showAllLevelLabels() {
        if (!this.gLevelLabels || !this.svgDiv) return
        if (this.objectFieldPlan?.orientation === 'horizontal') { this.renderHorizontalLevels(); return }
        const spotlight = this.usesLevelSpotlight()
        const seamless = this.usesSeamlessLayerGuide()
        const ticks = !seamless && (spotlight || this.usesLevelGuideTicks())
        const stackedSpotlight = spotlight && !seamless && !this.comparePhase5DSpotlight
        const stacked = seamless || stackedSpotlight
        const tickRows = ticks && !stacked
        this.gLevelLabels.classed('level-labels--ticks', ticks)
            .classed('level-labels--spotlight', spotlight && !seamless)
            .classed('level-labels--stacked-spotlight', stackedSpotlight)
            .classed('level-labels--seamless', seamless)
        const scale = this.currentZoom()
        const items = this.levelRects.map(d => {
            const expandedHeight = tickRows ? layerGuideTickRowHeight : stacked
                ? layerGuideStackedIconPixels + this.prepareLevelLabel(d, true).titleHeight + 8
                : layerGuideIconPixels + 8 + this.prepareLevelLabel(d).titleHeight + 12
            const top = d.bb.y, bottom = top + d.bb.height
            const center = stacked ? Math.max(top, Math.min(bottom, d.guideY)) : (top + bottom) / 2
            const project = (y: number) => (y + this.absTransformY) * scale
            const span: [number, number] | undefined = stacked ? [project(top), project(bottom)] : undefined
            return { weight: d.weight, y: project(center), expandedHeight, span }
        })
        this.levelGuideLayout = topologyLayerGuide(items, this.svgDiv.clientHeight,
            spotlight ? this.spotlightWeight : this.selectedLevelWeight(), this.levelGuideLayout,
            tickRows || stacked ? { ticks: tickRows || undefined, stacked: stacked || undefined, visibleBottom: this.levelGuideVisibleBottom } : undefined)
        this.gLevelLabels.selectAll('g.level-label').each((d: LevelRect) => this.showLevelLabel(d, ticks, seamless, stacked))
        this.updateLevelLabelBackdrop()
        if (spotlight) {
            const x = -this.absTransformX
            // Only the historical comparison paints separate rail and canvas bands.
            const inset = this.comparePhase5DSpotlight && !seamless ? topologyLevelLabelSafeInset / scale : 0
            const width = Math.max(0, this.svgDiv.clientWidth / scale - inset)
            this.gLevels.select('g.level-spotlight-bands').attr('transform', `translate(${x + inset},0) scale(${width},1)`)
            if (this.comparePhase5DSpotlight) {
                this.gLevelLabels.select('g.level-spotlight-bands').attr('transform', `translate(${x},0) scale(${inset},1)`)
            }
        }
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
        this.g.classed('is-object-field-overview', transform.k <= 0.38)
        this.g.classed('is-object-field-distant', transform.k < 0.22)
        this.g.classed('is-object-field-detail', transform.k >= 0.65)
        this.g.classed('is-infrastructure-overview', !!this.objectFieldPlan
            && this.nodeTagActive.toLowerCase() !== 'kubernetes' && transform.k < topologyInfrastructureOverviewScale)
        this.g.style('--topology-field-scale', String(transform.k))
        this.showAllLevelLabels()
        if (this.viewportCaptionScale !== transform.k) {
            this.g.classed('is-topology-overview', transform.k <= 0.2)
            this.updateTopologyEdgeMarkers(transform.k)
            this.updateTopologyHostCaptions()
        } else if (this.objectFieldPlan && this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            this.updateInfrastructureHostCaptions(transform)
        }
        if (this.edgeControls?.isConnected && (this.edgeControlLinks.length || this.edgeInspection || this.edgeDetails)) {
            if (this.edgeControlFrame) window.cancelAnimationFrame(this.edgeControlFrame)
            this.edgeControlFrame = 0
            // The path and its controls must use the same viewport frame.
            this.paintEdgeControls()
        }
    }

    /** SVG non-scaling-stroke keeps paths readable, but does not counter-scale
     * markers. Keep only the four terminal viewports fixed in screen pixels;
     * the real path endpoints and node coordinates remain untouched. */
    private updateTopologyEdgeMarkers(scale: number) {
        if (!this.svg || !Number.isFinite(scale) || scale <= 0) return
        this.svg.selectAll<SVGMarkerElement, unknown>('marker[data-topology-terminal-px]')
            .attr('markerWidth', function() { return Number(this.getAttribute('data-topology-terminal-px')) / scale })
            .attr('markerHeight', function() { return Number(this.getAttribute('data-topology-terminal-px')) / scale })
    }

    private levelLabelScale(): number {
        return 1 / this.currentZoom()
    }

    private updateLevelLabelBackdrop() {
        if (!this.gLevelLabels || !this.svgDiv || this.usesSeamlessLayerGuide()) return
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
        if (!this.relationshipExplorer) this.closeInspectedLinkDetail()
        this.selectLink(d.id, true)
    }

    private renderLevels() {
        var self = this
        const horizontal = this.objectFieldPlan?.orientation === 'horizontal'
        this.gLevelLabels.style('display', horizontal ? 'none' : null)
        if (horizontal) {
            this.gLevels.selectAll('g.level').interrupt().remove()
            this.renderLayerSpotlight()
            this.renderHorizontalLevels()
            return
        }
        this.gLevels.selectAll('g.topology-horizontal-layer').remove()
        // The detail list can change the packed row positions without invalidating the graph.
        const separators = this.updateLevelRects(this.levelNodes())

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
        if (this.compareLevelGuideTicks) {
            const tickLength = 28
            const tickX = topologyLevelLabelSafeInset - tickLength
            levelLabelEnter.append('text').attr('class', 'level-label-tick-title')
                .attr('text-anchor', 'end').attr('dominant-baseline', 'central').attr('x', tickX - 6)
            levelLabelEnter.append('line').attr('class', 'level-label-tick')
                .attr('aria-hidden', 'true').attr('x1', tickX).attr('x2', topologyLevelLabelSafeInset)
        }
        if (this.usesLevelSpotlight() || this.usesSeamlessLayerGuide()) {
            if (this.comparePhase5DSpotlight && !this.usesSeamlessLayerGuide()) {
                levelLabelEnter.append('rect').attr('class', 'level-spotlight-accent')
                    .attr('x', 4).attr('y', -8).attr('width', 2).attr('height', 16).attr('rx', 1)
                    .attr('pointer-events', 'none').attr('aria-hidden', 'true')
            }
            levelLabelEnter.append('g').attr('class', 'level-spotlight-icon')
                .attr('transform', 'translate(19,0) scale(.45)').attr('aria-hidden', 'true')
                .each(function(d: LevelRect) {
                    const glyph = topologyLayerSpotlightGlyph(d.weight, self.usesSeamlessLayerGuide())
                    const icon = select(this)
                    if (!glyph) {
                        icon.append('text').attr('class', 'level-spotlight-icon-fallback')
                            .attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
                            .text(self.levelLabelIcon(self.weightTitles.get(d.weight) || '', d.weight))
                        return
                    }
                    icon.append('path').attr('class', 'level-spotlight-icon-outline').attr('d', glyph.outline)
                    if (glyph.detail) icon.append('path').attr('d', glyph.detail)
                })
            levelLabelEnter.append('text').attr('class', 'level-spotlight-title')
                .attr('dominant-baseline', 'central').attr('x', 32)
        }
        levelLabelEnter.append("title")
            .attr("class", "level-label-tooltip")
        const allLevelLabels = levelLabelEnter.merge(levelLabel)
        allLevelLabels.classed("level-label-switch", (d: LevelRect) => self.isSwitchLevelLabel(self.weightTitles.get(d.weight) || 'Level ' + d.weight))
        allLevelLabels.select("title.level-label-tooltip")
            .text((d: LevelRect) => self.weightTitles.get(d.weight) || 'Level ' + d.weight)
        levelLabel.exit().each((d: LevelRect) => this.levelGuideMetrics.delete(d.weight)).remove()
        this.updateLevelLabelBackdrop()

        this.renderLayerSpotlight()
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
        levelEnter.merge(level).select('line.infrastructure-level-separator')
            .style('display', (d: LevelRect) => separators.has(d.weight) ? 'inline' : 'none')
            .attr('x1', 0).attr('x2', (d: LevelRect) => d.bb.width)
            .attr('y1', (d: LevelRect) => (separators.get(d.weight) ?? d.bb.y) - d.bb.y)
            .attr('y2', (d: LevelRect) => (separators.get(d.weight) ?? d.bb.y) - d.bb.y)

        levelEnter.transition()
            .duration(this.motionDuration())
            .style("opacity", 1)
            .on('end', () => this.showAllLevelLabels())

        level.transition()
            .duration(this.motionDuration())
            .style("opacity", 1)
            .on('end', () => this.showAllLevelLabels())
            .attr("transform", (d: LevelRect) => `translate(${d.bb.x},${d.bb.y})`)
            .select('rect.level-zone')
            .attr("height", (d: LevelRect) => d.bb.height)
    }

    /** The comparison's layer guides follow its real columns. Do not leave
     * the vertical rail/horizontal separators over a left-to-right graph. */
    private renderHorizontalLevels() {
        const plan = this.objectFieldPlan
        if (plan?.orientation !== 'horizontal' || !plan.bounds) return
        const byWeight = new Map<number, { left: number; right: number; weights: number[] }>()
        this.d3nodes.forEach(node => {
            if (!this.usesCompactObjectNode(node)) return
            const weight = node.data.wrapped.getWeight(), width = this.topologyLayoutCardWidth(node)
            const region = this.isObjectFieldContainer(node) && node.data.wrapped.state.expanded ? plan.regions.get(node.data.id) : undefined
            const left = region?.left ?? node.x - width / 2, right = region?.right ?? node.x + width / 2
            const column = byWeight.get(weight)
            if (column) { column.left = Math.min(column.left, left); column.right = Math.max(column.right, right) }
            else byWeight.set(weight, { left, right, weights: [weight] })
        })
        const columns: Array<{ left: number; right: number; weights: number[] }> = []
        Array.from(byWeight.values()).sort((a, b) => a.left - b.left).forEach(column => {
            const previous = columns[columns.length - 1]
            // A nested member subtree can span multiple local grids. One
            // combined guide is more truthful than overlapping fake columns.
            if (previous && column.left < previous.right - 1) {
                previous.right = Math.max(previous.right, column.right); previous.weights.push(...column.weights)
            } else columns.push({ ...column, weights: [...column.weights] })
        })
        columns.forEach(column => column.weights.sort((a, b) => a - b))
        const scale = this.currentZoom(), selected = this.selectedLevelWeight()
        const layer = this.gLevels.selectAll<SVGGElement, typeof columns[number]>('g.topology-horizontal-layer')
            .data(columns, column => column.weights.join('-'))
        layer.exit().remove()
        const enter = layer.enter().append('g').attr('class', 'topology-horizontal-layer').attr('pointer-events', 'none')
        enter.append('line').attr('class', 'topology-horizontal-layer__guide')
        enter.append('text').attr('class', 'topology-horizontal-layer__title').attr('text-anchor', 'middle')
        enter.append('title')
        const all = enter.merge(layer)
        all.classed('is-selected', column => selected !== null && column.weights.includes(selected))
        const title = (column: typeof columns[number]) => column.weights
            .map(weight => this.weightTitles.get(weight) || `Level ${weight}`).join(' / ')
        all.select('title').text(title)
        all.select('text').attr('x', column => (column.left + column.right) / 2)
            .attr('y', 40).style('font-size', `${Math.max(24, 12 / Math.max(.26, scale))}px`).text(title)
        all.select('line').attr('x1', column => column.left - 24).attr('x2', column => column.left - 24)
            .attr('y1', 80).attr('y2', plan.bounds.bottom)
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
        const edges = this.relationshipExplorer || this.nodeTagActive.toLowerCase() === 'kubernetes' ? []
            : this.objectFieldPlan ? (root.descendants() as D3Node[]).filter(node => this.usesCompactObjectNode(node))
                .map(target => {
                    let source = target.parent
                    while (source && source.data.type === WrapperType.Hidden) source = source.parent
                    return source && source.data.wrapped !== this.root ? { source, target } : undefined
                }).filter(Boolean) : root.links()
        const hieraLinker = ({ source, target }: { source: D3Node; target: D3Node }) => {
            const sourceID = source.data.id, targetID = target.data.id
            const incumbent = this.topologyRouteFitsRenderedCards(sourceID, targetID)
                && !this.relocatedSwitchPorts.has(sourceID) && !this.relocatedSwitchPorts.has(targetID)
                && this.infrastructureCompactPlan?.routes.get(`hierarchy:${sourceID}->${targetID}`)?.path
            const path = this.objectFieldConnection(incumbent || topologyCardEdge(
                this.topologyEdgeBounds(source), this.topologyEdgeBounds(target), true), source, target)
            return this.labelSafeFieldPath(path, sourceID, targetID)
        }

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
            .duration(this.motionDuration())
            .style("opacity", 1)

        hieraLink.transition()
            .duration(this.geometryDuration())
            .attr("d", hieraLinker)
            .style("opacity", 1)
    }

    private renderTopologyGroupRegions(cardWidth: (node: D3Node) => number, cardHeight: (node: D3Node) => number) {
        const infrastructure = this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const isPhysicalHost = (node?: D3Node) => node?.data.type === WrapperType.Normal && node.data.wrapped !== this.root
            && String(node.data.wrapped.data?.Type).toLowerCase() === 'host'
        // Host frames reuse the disjoint envelopes already reserved by packing.
        // Kubernetes keeps its existing row-following silhouette.
        const regions: TopologyGroupRegion[] = this.objectFieldPlan ? Array.from(this.objectFieldPlan.regions.values())
            .filter(region => { const node = this.d3nodes.get(region.id)
                return node && node.data.type !== WrapperType.Group
                    && ['host', 'cluster'].includes(String(node.data.wrapped.data?.Type || '').toLowerCase()) })
            .map(region => ({ id: region.id, nodeIDs: region.nodeIDs, path: topologyFieldRegionPath(region), bounds: region, variant: 0 }))
            : topologyGroupRegions(Array.from(this.d3nodes.values()).map(node => {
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
        const hasHostLane = (region: TopologyGroupRegion) =>
            infrastructure && !!region.bounds && isPhysicalHost(this.d3nodes.get(region.id))
        // The region contains the laid-out descendants before viewport clipping.
        // A folded group still counts as a displayed descendant of its host.
        const paintedRegions = regions.filter(region => !hasHostLane(region) || region.nodeIDs.some(id => {
            const member = this.d3nodes.get(id)
            return id !== region.id && member && member.data.type !== WrapperType.Hidden
        }))
        const group = this.gGroupRegions.selectAll('g.topology-group-region')
            .data(paintedRegions, (region: any) => region.id)
        group.exit().remove()
        const entered = group.enter().append('g').attr('class', 'topology-group-region')
        entered.append('clipPath').attr('class', 'topology-group-region__clip').attr('clipPathUnits', 'userSpaceOnUse').append('path')
        entered.append('path').attr('class', 'topology-group-region__base').attr('transform', 'translate(0,4)')
        entered.append('path').attr('class', 'topology-group-region__shade')
        entered.append('path').attr('class', 'topology-group-region__pattern')
        entered.append('line').attr('class', 'topology-region-header-rule').attr('pointer-events', 'none')
        const caption = entered.append('g').attr('class', 'topology-host-caption')
            .attr('aria-hidden', 'true').attr('pointer-events', 'none')
        caption.append('foreignObject').attr('height', 24).attr('y', -26)
            .append('xhtml:div').attr('class', 'topology-host-caption__name')
        const merged = entered.merge(group)
            .classed('topology-group-region--infrastructure', infrastructure)
            .classed('topology-host-lane', hasHostLane)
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
        const rails = merged.filter(hasHostLane)
            .selectAll<SVGPathElement, TopologyRegionBand>('path.topology-host-lane__rails')
            .data(region => region.bounds ? [region.bounds] : [])
        rails.enter().insert('path', '.topology-region-header-rule').attr('class', 'topology-host-lane__rails')
            .attr('aria-hidden', 'true').merge(rails)
            .attr('d', topologyHostLanePath)
        merged.select('line.topology-region-header-rule')
            .style('display', region => this.hasInternalRegionCaption(region) ? null : 'none')
            .attr('x1', region => (region.bounds?.left || 0) + topologyTokens.canvas.regionHeaderInset)
            .attr('x2', region => (region.bounds?.right || 0) - topologyTokens.canvas.regionHeaderInset)
            .attr('y1', region => (region.bounds?.top || 0) + topologyTokens.canvas.regionHeaderHeight)
            .attr('y2', region => (region.bounds?.top || 0) + topologyTokens.canvas.regionHeaderHeight)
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
        entered.style('opacity', 0).transition().duration(this.motionDuration()).style('opacity', 1)
    }

    private renderKubernetesNamespaceRegions() {
        const regions = this.nodeTagActive.toLowerCase() === 'kubernetes' && this.props.kubernetesNodeView !== 'objects'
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

    private hasInternalRegionCaption(region: TopologyGroupRegion) {
        return this.nodeTagActive.toLowerCase() === 'kubernetes' && !!region.bounds
            && !!this.objectFieldPlan?.regions.has(region.id)
    }

    /** Counter-scale captions without changing the layout slots. */
    private updateTopologyHostCaptions() {
        if (!this.gGroupRegions) return
        const scale = this.currentZoom()
        this.viewportCaptionScale = scale
        this.gGroupRegions.selectAll('g.topology-host-caption')
            .attr('data-placement', (region: TopologyGroupRegion) => this.hasInternalRegionCaption(region) ? 'internal' : 'external')
            .style('display', (region: TopologyGroupRegion) => region.bounds
                && (region.bounds.right - region.bounds.left) * scale >= 128 ? 'inline' : 'none')
            .attr('transform', (region: TopologyGroupRegion) => region.bounds
                ? this.hasInternalRegionCaption(region)
                    ? `translate(${region.bounds.left + Math.max(12 / scale, topologyTokens.canvas.regionHeaderInset)},${region.bounds.top + topologyTokens.canvas.regionHeaderHeight / 2}) scale(${1 / scale})`
                    : `translate(${region.bounds.left + Math.max(16 / scale, 96)},${region.bounds.top}) scale(${1 / scale})` : null)
            .select('foreignObject').attr('y', (region: TopologyGroupRegion) => this.hasInternalRegionCaption(region) ? -12 : -26)
        this.gGroupRegions.selectAll('g.topology-host-caption')
            .select('foreignObject').attr('width', (region: TopologyGroupRegion) => region.bounds
                ? Math.max(0, (region.bounds.right - region.bounds.left) * scale
                    - (this.hasInternalRegionCaption(region) ? Math.max(12, topologyTokens.canvas.regionHeaderInset * scale) + 12 : Math.max(16, 96 * scale) + 16)) : 0)
        if (this.objectFieldPlan && this.nodeTagActive.toLowerCase() !== 'kubernetes') {
            this.updateInfrastructureHostCaptions((this.svg.node() as any).__zoom || zoomIdentity)
        }
    }

    /** Use the current camera to label the visible part of a host frame only
     * when the physical host's own identity is outside the graph viewport. */
    private updateInfrastructureHostCaptions(camera: { x: number; y: number; k: number }) {
        const { width, height } = this.viewSize()
        const projectX = (x: number) => x * camera.k + camera.x
        const projectY = (y: number) => y * camera.k + camera.y
        this.gGroupRegions.selectAll<SVGGElement, TopologyGroupRegion>(
            '.topology-group-region--infrastructure[data-shape="host-rectangle"] > .topology-host-caption'
        ).each((region, index, captions) => {
            const host = this.d3nodes.get(region.id), bounds = region.bounds
            if (!host || !bounds) return
            const hostX = projectX(host.x), nameY = projectY(host.y) + 8
            const hostVisible = hostX >= topologyLevelLabelSafeInset && hostX < width
                && nameY >= 0 && nameY < height
            const left = Math.max(topologyLevelLabelSafeInset, projectX(bounds.left))
            const right = Math.min(width, projectX(bounds.right))
            const top = Math.max(0, projectY(bounds.top))
            const bottom = Math.min(height, projectY(bounds.bottom))
            const caption = select(captions[index])
            const x = left + 12
            const labelWidth = 104
            let y: number | undefined
            if (region.nodeIDs.length && !hostVisible && right - left >= 128 && bottom - top >= 32) {
                // Use the existing layout slots so a caption never sits on a
                // visible object when the viewport cuts through a host column.
                const occupied: { top: number; bottom: number }[] = []
                for (const id of region.nodeIDs) {
                    const node = this.d3nodes.get(id)
                    if (!node) continue
                    const frame = this.objectFieldPlan?.regions.get(id)
                    const isHeader = frame && this.isObjectFieldContainer(node) && node.data.wrapped.state.expanded
                    const halfWidth = (this.objectFieldLabels?.widths.get(id) ?? topologyTokens.fieldNode.labelWidth) / 2
                    const nodeLeft = projectX(isHeader ? frame.left : node.x - halfWidth)
                    const nodeRight = projectX(isHeader ? frame.right : node.x + halfWidth)
                    if (nodeLeft >= x + labelWidth || nodeRight <= x) continue
                    const nodeTop = projectY(isHeader ? frame.top : node.y - topologyTokens.fieldNode.paintHeight / 2)
                    const nodeBottom = projectY(isHeader ? frame.top + topologyTokens.canvas.regionHeaderHeight
                        : node.y + topologyTokens.layout.groupReservedHeight / 2)
                    if (nodeBottom > top && nodeTop < top + 112) occupied.push({ top: nodeTop, bottom: nodeBottom })
                }
                // Use the first clear line near the clipped edge, if present.
                for (let candidate = top + 6; candidate <= Math.min(top + 88, bottom - 26); candidate += 6) {
                    if (occupied.every(slot => candidate + 24 <= slot.top || candidate >= slot.bottom)) {
                        y = candidate
                        break
                    }
                }
            }
            caption.style('display', y === undefined ? 'none' : 'inline')
            if (y === undefined) return
            caption.attr('data-placement', 'ownership')
                .attr('transform', `translate(${(x - camera.x) / camera.k},${(y - camera.y) / camera.k}) scale(${1 / camera.k})`)
                .select('foreignObject').attr('y', 0).attr('width', labelWidth)
        })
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
                    .duration(this.motionDuration())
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
                    .duration(this.motionDuration())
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
                    .duration(this.motionDuration())
                    .style("opacity", 0)
            } else {
                brace.style("opacity", 0)
            }
            brace.attr("d", "M " + x1 + " " + y1 + " " + left)

            brace = g.select("path.group-brace-right")
            if (animated) {
                brace = brace.transition()
                    .duration(this.motionDuration())
                    .style("opacity", 0)
            } else {
                brace.style("opacity", 0)
            }
            brace.attr("d", "M " + x2 + " " + y2 + " " + right)

            brace = g.select("path.group-brace-bg")
            if (animated) {
                brace = brace.transition()
                    .duration(this.motionDuration())
            }

            brace
                .attr("d", "")

            brace = g.select("path.group-brace-owner-bg")

            if (animated && d.wrapped.state.expanded) {
                brace = brace.transition()
                    .duration(this.motionDuration())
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
            .duration(this.motionDuration())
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

    private isObjectFieldContainer(node: D3Node): boolean {
        return this.usesCompactObjectNode(node) && (node.data.type === WrapperType.Group
            || String(node.data.wrapped.data?.Manager || '').toLowerCase() === 'k8s'
            && ['namespace', 'deployment', 'statefulset', 'daemonset', 'replicaset', 'replicationcontroller', 'job', 'cronjob']
                .includes(String(node.data.wrapped.data?.Type || '').toLowerCase())
            && node.data.wrapped.children.length > 0)
    }

    private objectFieldConnection(path: string, source: D3Node, target: D3Node, useFieldPorts = true, relation?: Link, canonical = false, natural = false): string {
        const ink = (node: D3Node) => {
            const group = this.isObjectFieldContainer(node)
            return { icon: this.usesCompactObjectNode(node) && (!group || !node.data.wrapped.state.expanded),
                ...this.objectFieldIconGeometry(node) }
        }
        if (this.objectFieldPlan || this.usesCompactObjectNode(source) || this.usesCompactObjectNode(target)) {
            const a = { ...this.topologyEdgeBounds(source), ...ink(source) }, b = { ...this.topologyEdgeBounds(target), ...ink(target) }
            return useFieldPorts && this.objectFieldPlan && this.fieldRoutingPlan === this.objectFieldPlan && this.fieldRoutingScene
                ? this.routeFieldRelationship({ ...a, id: source.data.id }, { ...b, id: target.data.id }, relation, undefined, canonical, natural)
                : topologyFieldConnection(a, b)
        }
        return path
    }

    private directFieldConnection(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, options?: TopologyRoutingOptions) {
        return this.fieldRoutingScene!.route(source, target, options)
    }

    private usesCollapsedGroupAggregation() {
        return !!this.objectFieldPlan && this.objectFieldPlan.orientation !== 'horizontal' && !this.relationshipExplorer
            && this.nodeTagActive.toLowerCase() !== 'kubernetes'
    }

    private collapsedAggregationEnds(link: Link): [boolean, boolean] {
        const collapsed = (node: Node) => !!node.data?.IsTopologyGroup && !node.state.expanded
        const source = collapsed(link.source), target = collapsed(link.target)
        if (!source && !target) return [false, false]
        if (link.data?.__relationSummary) {
            const ids = link.data.__summaryOriginalIDs
            return ids?.length && ids.length === link.data.__summaryMemberIDs.length ? [source, target] : [false, false]
        }
        const original = this.collectedRelations.get(link.id)
        if (!original || original.source.id !== this.linkOriginalSourceID(link) || original.target.id !== this.linkOriginalTargetID(link))
            return [false, false]
        return [source && original.source.id !== link.source.id, target && original.target.id !== link.target.id]
    }

    private collapsedGroupIngressEnd(link: Link, sourceY?: number, targetY?: number) {
        if (sourceY === undefined || targetY === undefined || !link.data?.__edgeInspection
            || link.data.__fieldBundle || !this.usesCollapsedGroupAggregation()) return
        // Undirected summaries can be stored in either orientation. Use the
        // lower end of the visual flow as the receiving group.
        const end = !link.data.__summaryDirected && sourceY > targetY ? 'source' : 'target'
        const group = link[end]
        if (group.data?.IsTopologyGroup && !group.state.expanded) return end
    }

    private fieldRouteRequest(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, link?: Link, memberIDs?: string[], canonical = false, natural = false) {
        const options: TopologyRoutingOptions = { id: link?.id, memberIDs, natural }
        if (link && this.usesCollapsedGroupAggregation()) {
            const [sourceGroup, targetGroup] = this.collapsedAggregationEnds(link)
            const from = sourceGroup ? topologyAggregationBottomAnchor(source, target) : undefined
            const to = targetGroup ? topologyAggregationBottomAnchor(target, source) : undefined
            if (from !== undefined) { source = { ...source, bottomAnchorY: (canonical ? undefined : this.labelBottomAnchor(source.id)) ?? from }; options.sourcePorts = ['bottom'] }
            if (to !== undefined) { target = { ...target, bottomAnchorY: (canonical ? undefined : this.labelBottomAnchor(target.id)) ?? to }; options.targetPorts = ['bottom'] }
            const ingress = this.collapsedGroupIngressEnd(link, source.y, target.y)
            if (ingress) {
                const endpoint = ingress === 'source' ? source : target
                if (endpoint.icon) {
                    const radius = endpoint.iconRadius ?? topologyTokens.fieldGroup.infrastructureIcon / 2
                    const framed = this.g.attr('data-topology-astra-framed-icons') !== null
                    const stack = process.env.NODE_ENV === 'development'
                        && new URLSearchParams(window.location.search).get('topologyGroupIcon') === 'five-layer' ? framedStack : harmonyStack
                    const inset = framed ? stack.y : 0
                    const x = endpoint.x + (framed ? stack.x + stack.width / 2 - radius : 0)
                    const y = endpoint.y + (endpoint.iconOffsetY ?? -28) - radius + inset
                    const receiving = { ...endpoint, groupIngress: { x, y } }
                    if (ingress === 'source') source = receiving
                    else target = receiving
                    options[`${ingress}Ports`] = ['top']
                    options.natural = true
                }
            }
        }
        return { id: link?.id ?? '', source, target, options }
    }

    private routeFieldRelationship(source: TopologyLabelEndpoint, target: TopologyLabelEndpoint, link?: Link, memberIDs?: string[], canonical = false, natural = false) {
        const request = this.fieldRouteRequest(source, target, link, memberIDs, canonical, natural)
        ;({ source, target } = request)
        const { options } = request
        const path = this.directFieldConnection(source, target, options)
        if (!link || options.sourcePorts || options.targetPorts || this.isContainerProxyLink(link)
            || !this.edgeInspection?.displayedIDs.has(link.id)) return path
        const ports = topologyExpandedRelationPorts(path, source, target)
        return ports ? this.directFieldConnection(source, target, { ...options, ...ports }) : path
    }

    private syncCollapsedGroupCounts() {
        if (!this.usesCollapsedGroupAggregation()) {
            if (this.objectFieldPlan || this.relationshipExplorer) this.scheduleFieldLabelGeometry()
            return
        }
        const groups = new Set<string>()
        this.gLinks.selectAll<SVGPathElement, Link>('path.link').each((link, index, paths) => {
            if (!(Number(paths[index].style.opacity) > 0) || !paths[index].getAttribute('d')) return
            const [source, target] = this.collapsedAggregationEnds(link)
            if (source) groups.add(link.source.id)
            if (target) groups.add(link.target.id)
        })
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node-field-container:not(.node-field-open)')
            .classed('has-visible-aggregation', node => groups.has(node.data.id))
        this.scheduleFieldLabelGeometry()
    }

    private scheduleFieldLabelGeometry() {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes' || this.fieldLabelFrame
            || !this.gNodes?.node()?.isConnected || this.viewportGestureActive || this.stopBranchMotion) return
        this.fieldLabelFrame = window.requestAnimationFrame(() => {
            void this.reactRoots.whenIdle().then(() => {
                this.fieldLabelFrame = 0
                const nodes = this.d3nodes, zoom = this.currentZoom()
                if ((!this.objectFieldPlan && !this.relationshipExplorer) || this.nodeTagActive.toLowerCase() === 'kubernetes' || this.viewportGestureActive
                    || this.stopBranchMotion || !this.gNodes?.node()?.isConnected) return
                const terminals = new Map<string, TopologyLabelTerminal>()
                const quarter = (value: number) => Math.round(value * 4) / 4
                const same = (a: TopologyTextBounds | undefined, b: TopologyTextBounds) =>
                    !!a && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom
                this.gNodes.selectAll<SVGGElement, D3Node>('g.node-field-icon:not(.topology-node-exiting)').each((node, index, elements) => {
                    const element = elements[index], matrix = element.getScreenCTM()
                    if (!matrix || !matrix.a || !matrix.d) return
                    const id = node.data.id
                    const name = element.querySelector('.topology-object-node__name')
                    const count = element.querySelector('.topology-object-node__count-row .topology-node-count')
                    const boxes: Array<Pick<TopologyTextBounds, 'left' | 'right' | 'top' | 'bottom'>> = []
                    for (const text of [name, count]) {
                        if (!text || getComputedStyle(text).visibility !== 'visible') continue
                        const outer = text.getBoundingClientRect()
                        if (!outer.width || !outer.height) continue
                        const ink = text.querySelector('.topology-object-node__name-text')?.getBoundingClientRect() ?? outer
                        boxes.push({ left: Math.max(outer.left, ink.left), right: Math.min(outer.right, ink.right),
                            top: outer.top, bottom: outer.bottom })
                    }
                    const { iconRadius: radius, iconOffsetY } = this.objectFieldIconGeometry(node)
                    const iconY = node.y + iconOffsetY
                    const x = (value: number) => quarter(node.x + (value - matrix.e) / matrix.a)
                    const y = (value: number) => quarter(node.y + (value - matrix.f) / matrix.d)
                    const label = boxes.length ? { nodeID: id, left: x(Math.min(...boxes.map(box => box.left))),
                        right: x(Math.max(...boxes.map(box => box.right))), top: y(Math.min(...boxes.map(box => box.top))),
                        bottom: y(Math.max(...boxes.map(box => box.bottom))) }
                        : { nodeID: id, left: node.x, right: node.x, top: iconY + radius, bottom: iconY + radius }
                    const surroundingInk: TopologyTextBounds[] = []
                    element.querySelectorAll('.topology-node-status, .topology-object-node__stack-count').forEach(badge => {
                        if (getComputedStyle(badge).visibility !== 'visible') return
                        const rect = badge.getBoundingClientRect()
                        if (rect.width && rect.height) surroundingInk.push({ nodeID: id,
                            left: x(rect.left), right: x(rect.right), top: y(rect.top), bottom: y(rect.bottom) })
                    })
                    terminals.set(id, { id, x: node.x, y: iconY, radius, label, labelVisible: !!boxes.length, surroundingInk })
                })
                const previous = this.fieldLabelGeometry
                const changed = !previous || previous.nodes !== nodes || previous.zoom !== zoom
                    || previous.terminals.size !== terminals.size || [...terminals].some(([id, terminal]) => {
                        const old = previous.terminals.get(id)
                        const badges = terminal.surroundingInk ?? []
                        return !same(old?.label, terminal.label) || old?.labelVisible !== terminal.labelVisible
                            || old?.surroundingInk?.length !== badges.length || badges.some((badge, i) => !same(old?.surroundingInk?.[i], badge))
                    })
                if (!changed) return
                this.fieldLabelGeometry = { nodes, zoom, explorer: !!this.relationshipExplorer, terminals }
                this.renderLinks()
                const root = nodes.get('root')
                if (this.objectFieldPlan && root) this.renderHieraLinks(root)
                if (this.topologyNodeFocus) this.applyTopologyNodeFocus()
                this.syncTopologyRelationEmphasis(this.relationHoveredID)
            })
        })
    }

    private carryFieldLabelGeometry() {
        const previous = this.fieldLabelGeometry!
        const explorer = !!this.relationshipExplorer
        if (this.nodeTagActive.toLowerCase() === 'kubernetes' || (!this.objectFieldPlan && !explorer)
            || previous.explorer !== explorer) {
            this.fieldLabelGeometry = undefined
            return
        }
        // Live updates rebuild the D3 node map before React paints the labels.
        // Carry measured offsets onto surviving icons until the next DOM read.
        const terminals = new Map<string, TopologyLabelTerminal>()
        previous.terminals.forEach((terminal, id) => {
            const node = this.d3nodes.get(id)
            if (!node || !this.usesCompactObjectNode(node)
                || this.isObjectFieldContainer(node) && node.data.wrapped.state.expanded) return
            const { iconRadius: radius, iconOffsetY } = this.objectFieldIconGeometry(node)
            if (terminal.radius !== radius) return
            const y = node.y + iconOffsetY
            const dx = node.x - terminal.x, dy = y - terminal.y
            const move = (box: TopologyTextBounds) => ({ ...box, left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy })
            terminals.set(id, dx || dy ? { ...terminal, x: node.x, y,
                label: move(terminal.label), surroundingInk: terminal.surroundingInk?.map(move) }
                : terminal)
        })
        this.fieldLabelGeometry = { ...previous, nodes: this.d3nodes, terminals }
    }

    private fieldLabelTerminal(id: string) {
        const geometry = this.fieldLabelGeometry
        return this.nodeTagActive.toLowerCase() !== 'kubernetes' && geometry?.nodes === this.d3nodes
            ? geometry?.terminals.get(id) : undefined
    }

    private labelBottomAnchor(id: string) {
        const terminal = this.fieldLabelTerminal(id)
        return terminal && topologyLabelBottomAnchor(terminal, 4 / this.fieldLabelGeometry!.zoom)
    }

    private reservedFieldTerminal(id: string): TopologyLabelTerminal | undefined {
        const node = this.d3nodes.get(id), label = this.fieldRoutingScene?.reservedCaption(id)
        if (!node || !label || this.isObjectFieldContainer(node) && node.data.wrapped.state.expanded) return
        const { iconRadius: radius, iconOffsetY } = this.objectFieldIconGeometry(node)
        return { id, x: node.x, y: node.y + iconOffsetY, radius, label }
    }

    private labelSafeFieldPath(path: string, sourceID: string, targetID: string, trim?: 'start' | 'end') {
        const geometry = this.fieldLabelGeometry
        if (this.nodeTagActive.toLowerCase() === 'kubernetes' || geometry?.nodes !== this.d3nodes) return path
        const source = trim === 'start' ? undefined : geometry.terminals.get(sourceID)
        const target = trim === 'end' ? undefined : geometry.terminals.get(targetID)
        return topologyLabelSafeCurve(path, source, target, 4 / geometry.zoom)
    }

    /** Use the painted slots from the layout, independent of selection and
     * zoom. Enclosure backgrounds remain permeable to real relationships. */
    private prepareFieldRoutingScene() {
        const plan = this.objectFieldPlan
        if (!plan) { this.fieldRoutingScene = undefined; this.fieldRoutingPlan = undefined; return }
        if (this.fieldRoutingPlan === plan && this.fieldRoutingScene) return
        const infrastructure = this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const ink = infrastructure ? this.fieldRoutingInk() : []
        const nodes: TopologyLabelEndpoint[] = [], labels: TopologyTextBounds[] = [], routeIcons: TopologyRouteIcon[] = []
        const badges: TopologyTextBounds[] = [], routeLabels: TopologyTextBounds[] = []
        const framed = infrastructure && this.g.attr('data-topology-astra-framed-icons') !== null
        const stack = framed && process.env.NODE_ENV === 'development'
            && new URLSearchParams(window.location.search).get('topologyGroupIcon') === 'five-layer' ? framedStack : harmonyStack
        for (const { id, icon, label, routeLabel } of ink) {
            if (icon) {
                const node = this.d3nodes.get(id)!
                const group = this.isObjectFieldContainer(node)
                nodes.push({ id, icon: true,
                    x: (icon.left + icon.right) / 2, y: (icon.top + icon.bottom) / 2, iconOffsetY: 0,
                    width: icon.right - icon.left, height: icon.bottom - icon.top, iconRadius: (icon.right - icon.left) / 2 })
                if (group && framed) for (const depth of stack.depths) {
                    const left = icon.left + stack.x + depth * stack.dx, top = icon.top + stack.y + depth * stack.dy
                    routeIcons.push({ nodeID: id, left, top, right: left + stack.width, bottom: top + stack.height, radius: stack.radius })
                }
                else routeIcons.push({ nodeID: id, ...icon,
                    radius: group ? topologyTokens.fieldGroup.iconRadius : (icon.right - icon.left) / 2 })
                // This envelope includes the zoom-independent maximum badge
                // size, including badges that only appear on focus or hover.
                if (!group) badges.push({ nodeID: id, left: icon.right - 18, right: icon.right + 20,
                    top: icon.top - topologyTokens.fieldNode.statusOverhang, bottom: icon.top + 20 })
            }
            if (label) {
                labels.push({ nodeID: id, ...label })
                routeLabels.push({ nodeID: id, ...(routeLabel ?? label) })
            }
        }
        const boundaries = infrastructure ? [...plan.regions.values()].filter(region =>
            String(this.d3nodes.get(region.id)?.data.wrapped.data?.Type).toLowerCase() === 'host') : []
        const directFirst = topologyRepresentativeDirectFirstEnabled(infrastructure, process.env.NODE_ENV === 'development', window.location.search)
        // A retained layout can have different painted captions or icon ink.
        // Reuse its route calculations only when those inputs also match.
        const inkKey = this.edgeInspection && this.lastFanoutLayout?.plan === plan
            ? JSON.stringify([nodes, labels, routeLabels, routeIcons, badges, boundaries.map(boundary => boundary.id), directFirst]) : undefined
        const prior = this.lastFanoutRouting
        if (inkKey !== undefined && prior?.plan === plan && prior.inkKey === inkKey) {
            this.fieldRoutingScene = prior.scene
        } else {
            this.fieldRoutingScene = new TopologySmartRoutingScene({ nodes, labels, routeIcons, boundaries,
                badges: directFirst ? badges : undefined, routeLabels: directFirst ? routeLabels : undefined, references: [] }, directFirst)
            if (inkKey !== undefined) this.lastFanoutRouting = { plan, inkKey, scene: this.fieldRoutingScene }
        }
        this.fieldRoutingPlan = plan
    }

    private objectFieldDensity(node: D3Node) {
        const resource = node.data.wrapped
        const group = this.nodeGroup.get(resource.id)
        const parent = resource.parent && this.d3nodes.get(resource.parent.id)
        // A host's total descendant count is not a dense member grid. Apply
        // the smaller size only inside an actual expanded group/workload.
        const count = group?.wrapped.state.expanded ? group.wrapped.children.length
            : parent && this.isObjectFieldContainer(parent) && parent.data.wrapped.state.expanded
                ? parent.data.wrapped.children.length : 0
        return topologyObjectDensity(count)
    }

    private objectFieldIconGeometry(node: D3Node) {
        return topologyObjectIconGeometry(String(node.data.wrapped.data?.Type || ''),
            this.isObjectFieldContainer(node), this.objectFieldDensity(node), this.objectFieldStandalone(node),
            this.nodeTagActive.toLowerCase() !== 'kubernetes')
    }

    /** Host Region is context, not a member group. Only an actual expanded
     * logical container makes a resource part of the compact member field. */
    private objectFieldStandalone(node: D3Node): boolean {
        if (this.nodeTagActive.toLowerCase() === 'kubernetes' || !this.usesCompactObjectNode(node)
            || this.isObjectFieldContainer(node)) return false
        const seen = new Set<string>()
        let current: D3Node | null | undefined = node
        while (current && !seen.has(current.data.id)) {
            seen.add(current.data.id)
            const group = this.nodeGroup.get(current.data.id)
            if (group?.wrapped.state.expanded && this.d3nodes.has(group.id)) return false
            if (current !== node && this.isObjectFieldContainer(current) && current.data.wrapped.state.expanded) return false
            current = current.parent || this.d3nodes.get(current.data.wrapped.parent?.id || '')
        }
        return true
    }

    private objectFieldStandaloneNameLines(node: D3Node, width: number): 1 | 2 {
        const ink = this.objectFieldIconGeometry(node)
        const top = node.y + ink.iconOffsetY + ink.iconRadius + topologyTokens.fieldNode.standaloneNameGap
        for (const peer of this.d3nodes.values()) {
            if (peer.data.id === node.data.id || !this.usesCompactObjectNode(peer)) continue
            const frame = this.isObjectFieldContainer(peer) && peer.data.wrapped.state.expanded
                ? this.objectFieldPlan?.regions.get(peer.data.id) : undefined
            const other = this.objectFieldIconGeometry(peer)
            const left = frame?.left ?? peer.x - other.iconRadius, right = frame?.right ?? peer.x + other.iconRadius
            const nextTop = frame?.top ?? peer.y + other.iconOffsetY - other.iconRadius
            if (left >= node.x + width / 2 || right <= node.x - width / 2 || nextTop <= top) continue
            if (nextTop - top < topologyTokens.fieldNode.standaloneNameLine * 2 + 8) return 1
        }
        return 2
    }

    private objectFieldOverviewNameRooms(widths: ReadonlyMap<string, number>) {
        const plan = this.objectFieldPlan, rooms = new Map<string, number>()
        if (!plan) return rooms
        const bodies = Array.from(this.d3nodes.values()).filter(node => this.usesCompactObjectNode(node)).map(node => {
            const id = node.data.id, group = this.isObjectFieldContainer(node), ink = this.objectFieldIconGeometry(node)
            const center = node.y + ink.iconOffsetY, region = group ? plan.regions.get(id) : undefined
            return { id, node, region, left: region?.left ?? node.x - ink.iconRadius, right: region?.right ?? node.x + ink.iconRadius,
                top: region?.top ?? center - ink.iconRadius, bottom: region?.bottom ?? center + ink.iconRadius }
        })
        // Index nearby bodies once per layout. Zoom scales the cached slots.
        const bucketWidth = topologyTokens.fieldNode.labelWidth
        const buckets = new Map<number, typeof bodies>()
        const bucketRange = (left: number, right: number, visit: (column: number) => void) => {
            for (let column = Math.floor(left / bucketWidth); column <= Math.floor(right / bucketWidth); column++) visit(column)
        }
        bodies.forEach(body => bucketRange(body.left, body.right, column => {
            const entries = buckets.get(column)
            if (entries) entries.push(body)
            else buckets.set(column, [body])
        }))
        for (const body of bodies) {
            if (body.region) continue
            const { id, node, bottom } = body
            const group = this.isObjectFieldContainer(node)
            const top = bottom + (group ? 2 : this.objectFieldStandalone(node)
                ? topologyTokens.fieldNode.standaloneNameGap : topologyTokens.fieldNode.nameGap)
            const halfWidth = (widths.get(id) ?? topologyTokens.fieldNode.labelWidth) / 2
            const left = node.x - halfWidth, right = node.x + halfWidth
            let limit = Math.min(top + 86, plan.bounds?.bottom ?? top + 86)
            bucketRange(left, right, column => {
                for (const next of buckets.get(column) || []) {
                    if (next.id === id || next.left >= right || next.right <= left) continue
                    if (next.region?.nodeIDs.includes(id)) { limit = Math.min(limit, next.bottom - 4); continue }
                    if (next.top > bottom) limit = Math.min(limit, next.top - 4)
                }
            })
            rooms.set(id, Math.max(0, limit - top))
        }
        return rooms
    }

    /** Proxy members are siblings in the layout; use canonical membership,
     * not a bounding-box proximity test, to paint their shared enclosure. */
    private renderObjectFieldEnclosures() {
        const nodes = Array.from(this.d3nodes.values())
        const namespaces = this.nodeTagActive.toLowerCase() === 'kubernetes'
            ? new Map(kubernetesNamespaceRegions(this.namespaceRegionNodes(nodes)).map(region => [region.id, region.nodeIDs])) : new Map<string, string[]>()
        const regions = this.objectFieldPlan ? Array.from(this.objectFieldPlan.regions.values())
            .filter(region => { const node = this.d3nodes.get(region.id); return node && this.isObjectFieldContainer(node) })
            .sort((a, b) => (b.right - b.left) * (b.bottom - b.top) - (a.right - a.left) * (a.bottom - a.top))
            .map(region => ({ ...region, path: topologyFieldRegionPath(region) })) : topologyObjectEnclosures(nodes.map(node => ({
            id: node.data.id, parentID: node.parent?.data.id, groupID: this.nodeGroup.get(node.data.id)?.id,
            visible: this.usesCompactObjectNode(node), expanded: !!node.data.wrapped.state.expanded,
            container: this.isObjectFieldContainer(node), x: node.x, y: node.y,
            width: this.topologyLayoutCardWidth(node), height: this.topologyRenderedCardHeight(node),
            memberIDs: node.data.type === WrapperType.Group ? node.data.wrapped.children.map(member => member.id)
                : namespaces.get(node.data.id)
        })))
        const depths = new Map(regions.map(region => [region.id, 0]))
        regions.forEach(parent => parent.nodeIDs.forEach(id => {
            if (depths.has(id)) depths.set(id, depths.get(id)! + 1)
        }))
        const expandedGroup = (id: string) => {
            const owner = this.d3nodes.get(id)
            return this.nodeTagActive.toLowerCase() !== 'kubernetes' && owner?.data.type === WrapperType.Group
                && owner.data.wrapped.state.expanded ? owner : undefined
        }
        const groups = this.gGroupRegions.selectAll('path.topology-object-enclosure').data(regions, (region: any) => region.id)
        groups.exit().remove()
        // The enclosure sits behind node and relationship hit areas.
        groups.enter().append('path').attr('class', 'topology-object-enclosure')
            .merge(groups).order().attr('data-owner-id', region => region.id)
            .attr('data-depth', region => depths.get(region.id) || 0).attr('d', region => region.path)
            .style('pointer-events', region => expandedGroup(region.id) ? 'fill' : 'none')
            .on('dblclick', region => {
                const group = expandedGroup(region.id)
                if (group) this.nodeDoubleClicked(group)
            })
    }

    private renderNodes(root: any, contentOnly = false, metricsIndex?: ReturnType<typeof createTopologyResourceMetricsIndex>, keepExits = false) {
        const self = this
        const focused = typeof document !== 'undefined' ? document.activeElement?.closest('g.node') : undefined
        const restoreFocus = !!focused && !!this.gNodes.node()?.contains(focused)
        const visible = (root.descendants() as D3Node[]).filter(d => d.data.type !== WrapperType.Hidden && d.data.wrapped !== this.root)
        const visibleIDs = new Set(visible.map(d => d.data.id))
        if (!visibleIDs.has(this.keyboardNodeID)) {
            const owner = this.keyboardNodeID ? this.visibleNodeIDForID(this.keyboardNodeID) : ''
            this.keyboardNodeID = visibleIDs.has(owner) ? owner
                : (visible.find(d => d.data.wrapped.state.selected) || visible[0])?.data.id || ''
        }
        const settleKeyboard = () => this.reactRoots.whenIdle().then(() => {
            if (!this.gNodes.node()?.isConnected) return
            this.syncKeyboardTabStops(true)
            // Never steal focus from search, a toolbar control, or the panel.
            const activeNode = document.activeElement?.closest('g.node')
            if (restoreFocus && ((activeNode && !visibleIDs.has(activeNode.id.slice(5)))
                || !document.activeElement || document.activeElement === document.body)) this.focusTopologyNode(this.keyboardNodeID)
        })
        const selectedSummaries = new Set<string>()
        if (this.objectFieldPlan) this.nodes.forEach(resource => {
            if (resource.state.selected && !this.d3nodes.has(resource.id)) selectedSummaries.add(this.visibleNodeIDForID(resource.id))
        })
        const nodeClass = (d: D3Node) => ['node', 'node-object-card',
            this.usesCompactObjectNode(d) ? 'node-infrastructure-object' : '',
            this.usesCompactObjectNode(d) ? this.isObjectFieldContainer(d) ? `node-field-container${d.data.wrapped.state.expanded ? '' : ' node-field-icon'}` : 'node-field-icon' : '',
            this.isObjectFieldContainer(d) && d.data.wrapped.state.expanded ? 'node-field-open' : '',
            d.data.type === WrapperType.Group ? 'node-group-card' : '',
            d.data.type === WrapperType.Group && d.data.wrapped.state.expanded ? 'node-group-expanded' : '',
            d.data.type === WrapperType.Group && topologyGroupFullyExpanded(d.data.wrapped) ? 'node-group-fully-expanded' : '',
            ...this.props.nodeAttrs(d.data.wrapped).classes,
            d.data.wrapped.state.selected || selectedSummaries.has(d.data.id) ? 'node-selected' : ''].join(' ')
        if (contentOnly) {
            this.renderNodeContents(this.gNodes.selectAll<SVGGElement, D3Node>('g.node')
                .filter(d => this.d3nodes.has(d.data.id)), metricsIndex)
            settleKeyboard()
            return
        }
        let node = this.gNodes.selectAll<SVGGElement, D3Node>('g.node')
            .interrupt().data(root.descendants().filter((d: D3Node) =>
                d.data.type !== WrapperType.Hidden && d.data.wrapped !== this.root), (d: D3Node) => d.data.id)
        const exiting = node.exit().classed('topology-node-exiting', true).attr('aria-hidden', 'true')
            .each((_d, i, elements) => elements[i].querySelectorAll('[tabindex]').forEach(target => target.setAttribute('tabindex', '-1')))
        if (!keepExits) exiting.transition().duration(this.motionDuration()).style('opacity', 0)
            .on('end.dispose', (_d, index, elements) => this.unmountNodeContent(elements[index])).remove()
        const entered = node.enter().append('g').attr('id', d => 'node-' + d.data.id)
            .attr('class', nodeClass).style('opacity', 0).attr('transform', d => `translate(${d.x},${d.y})`)
            .on('click', d => {
                // Use the browser's click sequence. The first click responds
                // immediately; the second belongs to the native double-click.
                if (event.detail > 1) { event.stopPropagation(); return }
                this.nodeClicked(d, event, this.usesCompactObjectNode(d))
            }).on('dblclick', d => this.nodeDoubleClicked(d))
            .on('contextmenu', d => { event.preventDefault(); this.showNodeContextMenu(d) })
        entered.append('rect').attr('class', 'node-card-bg').attr('rx', 14).attr('ry', 14)
        entered.append('g').attr('class', 'node-object-content')
        entered.append('g').attr('class', 'node-capture-status').attr('pointer-events', 'none')
        entered.append('g').attr('class', 'node-badges').attr('pointer-events', 'none')
        const pinned = entered.append('g').attr('class', 'node-pinned').style('opacity', 0).attr('pointer-events', 'none')
        pinned.append('text').text('\uf3c5')
        node = entered.merge(node).attr('class', nodeClass).attr('aria-hidden', null)
        // Bind on the merged selection: normal resources and group summaries,
        // including cards retained/replaced by live updates, share this path.
        node.on('mouseenter', function (d) {
            self.overNode(d.data.id, true)
            const card = self.hoverPreviewCards.get(d.data.id)
            if (card) self.hoverPreview?.show(card, this)
        }).on('mouseleave', d => { this.overNode(d.data.id, false); this.hoverPreview?.leave() })
            .on('keydown.keyboard', d => this.onNodeKeyDown(d, event as KeyboardEvent))
            .on('focusin.keyboard', function (d) {
                self.keyboardNodeID = d.data.id
                self.syncKeyboardTabStops()
                const card = self.hoverPreviewCards.get(d.data.id)
                if (self.keyboardInput && card) self.hoverPreview?.show(card, this, 'keyboard')
            })
            .on('focusout.keyboard', () => { this.hoverPreview?.leave() })
        // Compact groups use a type label and count; no stacked backplate is needed.
        node.selectAll('rect.node-group-backplate').remove()
        node.select('rect.node-card-bg')
            .attr('rx', d => self.usesCompactObjectNode(d) ? topologyTokens.node.radius : 14)
            .attr('ry', d => self.usesCompactObjectNode(d) ? topologyTokens.node.radius : 14).attr('x', d => -self.topologyLayoutCardWidth(d) / 2)
            .attr('y', d => -self.topologyRenderedCardHeight(d) / 2)
            .attr('width', d => self.topologyLayoutCardWidth(d)).attr('height', d => self.topologyRenderedCardHeight(d))
        node.select('g.node-pinned text').attr('y', d => -self.topologyRenderedCardHeight(d) / 2 - 12)
        this.renderNodeContents(node, metricsIndex)
        const duration = this.geometryDuration()
        const position = (d: D3Node) => `translate(${d.x},${d.y})`
        if (duration === 0 && this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.objectFieldPlan) node.interrupt().style('opacity', 1).attr('transform', position)
        else node.transition().duration(duration).style('opacity', 1).attr('transform', position)
        settleKeyboard()
        node.filter(d => d.data.wrapped.state.selected).raise()
        this.renderTopologyGroupRegions(d => this.topologyLayoutCardWidth(d), d => this.topologyLayoutCardHeight(d))
        this.renderObjectFieldEnclosures()
        this.renderInfrastructureVMBundles()
    }

    private renderNodeContents(node: Selection<SVGGElement, D3Node, any, any>, metricsIndex?: ReturnType<typeof createTopologyResourceMetricsIndex>) {
        const self = this
        const labels = this.objectFieldPlan && this.objectFieldLabels?.plan === this.objectFieldPlan
            ? this.objectFieldLabels : topologyObjectLabelWidths(Array.from(this.d3nodes.values())
            .filter(d => this.usesCompactObjectNode(d) && !(this.isObjectFieldContainer(d) && d.data.wrapped.state.expanded))
            .map(d => {
                const group = this.isObjectFieldContainer(d), ink = this.objectFieldIconGeometry(d)
                const frame = Array.from(this.objectFieldPlan?.regions.values() || [])
                    .filter(region => region.nodeIDs.includes(d.data.id))
                    .sort((a, b) => (a.right - a.left) - (b.right - b.left))[0]
                const standalone = this.objectFieldStandalone(d)
                return { id: d.data.id, x: d.x, top: d.y + ink.iconOffsetY + ink.iconRadius
                    + (standalone ? topologyTokens.fieldNode.standaloneNameGap : topologyTokens.fieldNode.nameGap),
                    height: group ? 100 : standalone ? 72 : 60, frame,
                    scope: JSON.stringify([d.data.wrapped.parent?.id || d.parent?.data.id, d.data.wrapped.getWeight(), group]) }
            }))
        if (this.objectFieldPlan && this.objectFieldLabels?.plan !== this.objectFieldPlan) {
            this.objectFieldLabels = { plan: this.objectFieldPlan, ...labels, overviewNameRooms: this.objectFieldOverviewNameRooms(labels.paintWidths) }
        }
        const links = Array.from(this.links.values()).filter(link => !isExpiredLLDPLink(link))
        const allNodes = Array.from(this.nodes.values())
        const infrastructure = self.nodeTagActive.toLowerCase() !== 'kubernetes'
        const comparison = infrastructure && process.env.NODE_ENV === 'development'
            ? new URLSearchParams(window.location.search) : undefined
        const iconDesign = comparison?.get('topologyIconDesign')
        const astraIcons = topologyAstraIconDesign(iconDesign)
        const astraAccentRings = iconDesign === 'astra-accent-rings'
        const astraGroupContrast = astraAccentRings || iconDesign === 'a-astra-color-contrast'
        const classicAstraPalette = astraGroupContrast || iconDesign === 'a-astra-color'
        const requestedGroupDesign = comparison?.get('topologyGroupDesign')
        const groupComparison = requestedGroupDesign === 'filled-stack' || requestedGroupDesign === 'filled-tile' ? requestedGroupDesign : undefined
        const requestedGroupIcon = comparison?.get('topologyGroupIcon')
        const legacyGroupIcon = requestedGroupIcon === 'legacy'
        const astraFramedIcons = infrastructure && (iconDesign === 'astra-accent-rings-v2'
            || (!astraIcons && !classicAstraPalette && !groupComparison && !legacyGroupIcon))
        const harmonyGroupIcons = astraFramedIcons && requestedGroupIcon !== 'five-layer'
            ? requestedGroupIcon === 'harmony' ? 'original' : 'refined'
            : undefined
        const astraPalette = astraFramedIcons || classicAstraPalette
        const groupDesign = astraPalette ? undefined : groupComparison
        const stackedGroups = infrastructure && !astraFramedIcons && (astraPalette || !legacyGroupIcon)
        this.g.attr('data-topology-group-design', groupDesign || null)
        this.g.attr('data-topology-icon-palette', astraPalette ? 'astra' : null)
        this.g.attr('data-topology-astra-group-contrast', astraGroupContrast ? '' : null)
        this.g.attr('data-topology-astra-accent-rings', astraAccentRings ? '' : null)
        this.g.attr('data-topology-astra-framed-icons', astraFramedIcons ? '' : null)
        const networkNeighbors = new Map<string, Map<string, number>>()
        const systemVMWithAdapter = new Set<string>()
        if (infrastructure) links.forEach(link => {
            const relation = relationshipRelation(link)
            if (relation?.type === 'membership' && link.data?.RelationType === 'vownership') systemVMWithAdapter.add(link.source.id)
            if (relation?.type !== 'physical' && relation?.type !== 'virtual') return
            for (const [resource, peer] of [[link.source, link.target], [link.target, link.source]]) {
                if (resource.id === peer.id) continue
                let neighbors = networkNeighbors.get(resource.id)
                if (!neighbors) { neighbors = new Map(); networkNeighbors.set(resource.id, neighbors) }
                neighbors.set(peer.id, peer.getWeight())
            }
        })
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
            const container = compact && self.isObjectFieldContainer(d)
            const density = self.objectFieldDensity(d)
            const standalone = compact && self.objectFieldStandalone(d)
            const resourceType = String(resource.data?.Type || '').toLowerCase(), weight = resource.getWeight()
            const groupFamily = groupDesign === 'filled-tile' && container ? topologyGroupTileFamily(weight) : undefined
            const systemVM = resourceType === 'libvirt' && (weight === WEIGHT_SYSTEM_VMS || model.serviceVM)
            const neighbors = networkNeighbors.get(resource.id)
            const standaloneRole = standalone ? topologyStandaloneRole(resourceType, weight, neighbors,
                !!systemVM && (systemVMWithAdapter.has(resource.id) || !!neighbors?.size)) : undefined
            const identity = { name: model.name, kind: model.kind, status: model.status,
                ...(compact && self.nodeTagActive.toLowerCase() === 'kubernetes' && d.data.type !== WrapperType.Group
                    ? { context: kubernetesObjectIdentity(resource).namespace || undefined } : {}),
                ...(compact && (self.props.infrastructureNodeView === 'objects' || self.nodeTagActive.toLowerCase() === 'kubernetes' || self.relationshipExplorer) ? {
                    group: d.data.type === WrapperType.Group, children: model.children, expanded: model.expanded,
                    fullyExpanded: model.fullyExpanded, lldpDiscoveryCount: model.lldpDiscoveryCount
                } : {}) }
            const header = container && resource.state.expanded ? self.objectFieldPlan?.regions.get(d.data.id) : undefined
            const headerBox = header ? { x: header.left - d.x, y: header.top - d.y, width: header.right - header.left } : undefined
            const keyboardActive = self.keyboardNodeID === d.data.id
            const labelWidth = labels.paintWidths.get(d.data.id)
            const overviewNameRoom = self.objectFieldPlan && self.objectFieldLabels?.plan === self.objectFieldPlan
                ? self.objectFieldLabels?.overviewNameRooms.get(d.data.id) : undefined
            const nameSpaceLimited = overviewNameRoom !== undefined && labelWidth !== undefined
                && !topologyOverviewNameFits(overviewNameRoom, labelWidth)
            const labelLines = standalone ? self.objectFieldStandaloneNameLines(d, labelWidth ?? topologyTokens.fieldNode.labelWidth) : 2
            const iconHref = astraPalette && compact && attrs.href === virtualRouterIconHref ? astraVirtualRouterIconHref : attrs.href
            const collapsedAggregation = container && !!resource.data?.IsTopologyGroup && self.usesCollapsedGroupAggregation()
            const key = JSON.stringify([compact, compact ? identity : model, container, headerBox, labelWidth, labelLines, overviewNameRoom, density, standaloneRole, attrs.icon, attrs.iconClass, iconHref, keyboardActive, resource.state.selected, stackedGroups, groupDesign, groupFamily, astraIcons, astraFramedIcons, harmonyGroupIcons, astraIcons || astraFramedIcons ? weight : undefined, collapsedAggregation])
            const missingRouterIP = model.infrastructure && model.kind === '가상 라우터'
                ? model.metrics.find(metric => metric.key === 'service-ip' && metric.value === '미수집') : undefined
            let previewModel = model
            if (missingRouterIP) {
                // Use the same link-local convention as the service VM metric,
                // and only fall back to an unambiguous collected address on this VM's NICs.
                const addresses = new Set<string>()
                for (const child of resource.children) {
                    const domain = child.data?.Libvirt?.Domain
                    if (!domain || domain !== resource.data?.Name) continue
                    const collected = child.data.IfAddr
                    const values = Array.isArray(collected) ? collected : [collected]
                    for (const address of values) {
                        const ip = String(address ?? '').split('/')[0].trim()
                        if (/^169\.254\.(?:\d{1,3}\.)\d{1,3}$/.test(ip)) addresses.add(ip)
                    }
                }
                const [controlIP] = addresses
                if (addresses.size === 1) previewModel = { ...model, metrics: model.metrics.map(metric => metric === missingRouterIP
                    ? { ...metric, label: '제어 IP', value: controlIP } : metric) }
            }
            const card = { id: d.data.id, model: previewModel, icon: attrs.icon, iconClass: attrs.iconClass, href: attrs.href, compact,
                sourceWidth: self.topologyLayoutCardWidth(d) }
            self.hoverPreviewCards?.set(d.data.id, card)
            if (this.parentElement) self.hoverPreview?.updateCard(card, this.parentElement)
            if (self.objectCardRenderKeys.get(this) === key) return
            self.objectCardRenderKeys.set(this, key)
            self.reactRoots.render(compact
                ? <TopologyObjectNode domain={self.nodeTagActive.toLowerCase() === 'kubernetes' ? 'kubernetes' : 'infrastructure'} model={identity} icon={attrs.icon} iconClass={attrs.iconClass} href={iconHref}
                    container={container} headerBox={headerBox} labelWidth={labelWidth} density={density} resourceType={resource.data?.Type}
                    standaloneRole={standaloneRole} labelLines={labelLines} overviewNameRoom={overviewNameRoom} nameSpaceLimited={nameSpaceLimited}
                    keyboardActive={keyboardActive} selected={!!resource.state.selected} stackedGroups={stackedGroups} groupDesign={groupDesign} groupFamily={groupFamily}
                    astraIcons={astraIcons} framedIcons={astraFramedIcons} harmonyGroupIcons={harmonyGroupIcons} resourceWeight={weight}
                    collapsedAggregation={collapsedAggregation}
                    onToggle={() => self.nodeDoubleClicked(d)} />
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
        const kubernetes = this.nodeTagActive.toLowerCase() === 'kubernetes'
        const focused = new Set<string>()
        const selectedResources = new Set<string>()
        this.d3nodes.forEach(node => {
            if (!node.data.wrapped.state.selected) return
            focused.add(node.data.id)
            selectedResources.add(node.data.wrapped.id)
        })
        if (this.objectFieldPlan) this.nodes.forEach(resource => {
            if (!resource.state.selected) return
            focused.add(this.visibleNodeIDForID(resource.id))
            selectedResources.add(resource.id)
        })
        const selectedGroups = new Set(focused)
        if (hoveredID) focused.add(hoveredID)
        const related = new Set(focused)
        const directlyRelated = new Set<string>()
        const selectedEnds = new Map<string, boolean>()
        const selectedEnd = (id: string): boolean => {
            if (selectedEnds.has(id)) return selectedEnds.get(id)!
            let node = this.nodes.get(id), selected = selectedGroups.has(this.visibleNodeIDForID(id))
            const seen = new Set<string>()
            while (node && !selected && !seen.has(node.id)) {
                seen.add(node.id)
                selected = !!node.state.selected || !!this.nodeGroup.get(node.id)?.wrapped.state.selected
                node = node.parent || undefined
            }
            selectedEnds.set(id, selected); return selected
        }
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
        const self = this
        let visibleCount = 0
        this.gLinks.selectAll<SVGPathElement, Link>('path.link').each(function (edge) {
            const hit = focused.has(edge.source.id) || focused.has(edge.target.id)
            if (hit) { related.add(edge.source.id); related.add(edge.target.id) }
            toggle(this, 'is-related', hit)
            if (!self.expandedEdgeBundle?.branches.has(edge.id)
                && (!edge.data?.__fieldBundle || edge.data.__fieldBundle.trunk === false) && self.linkDisplayOpacity(edge) > 0) {
                visibleCount++
                const members: Link[] = edge.data?.__relationSummary
                    ? edge.data.__summaryMemberIDs.map((id: string) => self.links.get(id)).filter(Boolean) : [edge]
                const focus = self.infrastructureFieldRelationFocus(edge)
                const sourceSelected = focus?.source ?? (members.some(member => selectedEnd(self.linkOriginalSourceID(member)))
                    || selectedGroups.has(edge.source.id))
                const targetSelected = focus?.target ?? (members.some(member => selectedEnd(self.linkOriginalTargetID(member)))
                    || selectedGroups.has(edge.target.id))
                const edgeSelected = !!edge.state?.selected || !!self.links.get(edge.id)?.state.selected
                if ((sourceSelected || edgeSelected) && !targetSelected) directlyRelated.add(edge.target.id)
                if ((targetSelected || edgeSelected) && !sourceSelected) directlyRelated.add(edge.source.id)
            }
            toggle(this, 'is-edge-focused', !!edge.state?.selected || !!self.links?.get(edge.id)?.state?.selected
                || kubernetes && self.fieldHoveredLinkID === edge.id)
            // Hover can explain an already visible edge, but only actual
            // selection receives the selected-relationship ink.
            const selected = !!edge.state?.selected || self.isFieldRelationshipFocused(edge)
            const previouslySelected = this.classList.contains('is-connection-selected')
            toggle(this, 'is-connection-selected', selected)
            if (selected && !previouslySelected) this.parentElement?.appendChild(this)
        })
        const scene = this.g.node()
        if (scene) { toggle(scene, 'has-relation-focus', focused.size > 0); toggle(scene, 'has-dense-relations', !!this.objectFieldPlan && visibleCount > 8)
            toggle(scene, 'has-many-direct-relations', directlyRelated.size > 12) }
        this.gGroupRegions?.selectAll('path.topology-object-enclosure')
            .classed('is-selected', (region: any) => selectedGroups.has(region.id))
            .classed('is-direct-related', (region: any) => directlyRelated.has(region.id))
            .classed('is-hovered', (region: any) => region.id === hoveredID)
        const ownerIDs = new Set<string>()
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes') selectedResources.forEach(id => {
            const owner = topologyHostLaneOwner(id, resourceID => {
                const node = this.nodes.get(resourceID)
                return node ? { type: String(node.data?.Type || ''), parentID: node.parent?.id }
                    : { parentID: this.groupStateOwners.get(resourceID) }
            })
            if (owner && owner !== id) ownerIDs.add(owner)
        })
        this.gGroupRegions?.selectAll<SVGGElement, TopologyGroupRegion>('.topology-host-lane')
            .each(function (region) {
                toggle(this, 'is-host-selected', selectedResources.has(region.id))
                toggle(this, 'is-host-member-selected', ownerIDs.has(region.id))
                toggle(this, 'is-host-hovered', self.relationHoveredID === region.id)
            })
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node').each(function (node) {
            toggle(this, 'is-related', related.has(node.data.id))
            toggle(this, 'is-direct-related', directlyRelated.has(node.data.id) && !selectedGroups.has(node.data.id))
        })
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
        const bundleKind = this.expandedEdgeBundle?.branches.has(d.id) && this.expandedEdgeBundle.trunk.data.__edgeInspection?.kind
        const kind = bundleKind || (d.data?.__fieldBundle ? d.data.__fieldBundle.kind
            : d.data?.__edgeInspection ? d.data.__edgeInspection.kind
            : d.data?.KubernetesPodOwnershipGuide ? 'owner' : d.data?.KubernetesStorageBindingLink ? 'storage'
            : relationshipRelation(this.links.get(d.id) || d)?.type || 'unspecified')
        return classes.concat("link", attrs.classes, d.data?.KubernetesPodOwnershipGuide ? 'is-kubernetes-pod-owner' : '',
            `topology-edge--${kind}`, d.state.selected || this.links.get(d.id)?.state?.selected
                || this.nodeTagActive?.toLowerCase() === 'kubernetes' && this.fieldHoveredLinkID === d.id ? 'is-edge-focused' : '',
            this.fieldHoveredLinkID === d.id ? 'is-edge-pointer-hovered' : '', d.state.selected || this.isFieldRelationshipFocused(d) ? 'is-connection-selected' : '',
            this.relationshipExplorer?.relationID === d.id ? 'relationship-edge-selected' : '',
            attrs.directed ? this.objectFieldPlan || this.relationshipExplorer ? 'directed' : directedClass(d) : "").join(" ")
    }

    private renderedLinkAttrs(link: Link): LinkAttrs {
        const bundleTrunk = this.expandedEdgeBundle?.branches.has(link.id) ? this.expandedEdgeBundle.trunk : undefined
        if (link.data?.__relationSummary) return { classes: ['topology-edge-summary',
            ...(link.data.__fieldBundle?.classes ?? link.data.__edgeInspection?.classes ?? bundleTrunk?.data.__edgeInspection?.classes
                ?? (link.data.ManualPortMapping ? ['manual-port-mapping'] : []))],
            directed: !!link.data.__summaryDirected, label: '', icon: '', iconClass: '', href: '' }
        if (this.relationshipExplorer) {
            const info = relationshipRelation(link)
            const original = this.links.get(link.id)
            const attrs = original ? this.props.linkAttrs(original) : undefined
            return { classes: [`relationship-edge--${info?.type || 'unknown'}`],
                directed: info?.directed ?? (!!this.relationshipExplorer.summary && link.data?.Directed === true),
                label: info?.directed ? '' : attrs?.label || '', icon: '', iconClass: '', href: '',
                trafficNote: `${info?.label || ''} · ${info?.evidence || ''}. 저장 방향은 트래픽 방향이 아닙니다.` }
        }
        // Grouping changes drawing endpoints, not the NICs that collected traffic.
        return this.props.linkAttrs(this.links.get(link.id) || link)
    }

    private linkTrafficTooltip(link: Link): string {
        if (link.data?.__relationSummary) {
            const count = link.data.__summaryMemberIDs.length, originals = link.data.__summaryOriginalIDs.length
            const trunk = this.collapsedTrunkName(link)
            if (trunk) return `${trunk}\n공통 줄기 · 원본 관계 ${originals}개 · ${link.data.RelationType || '관계'}\n클릭하여 원본 관계 보기`
            return this.relationshipSummaryName(link, '—')
                + (link.data.__fieldBundle?.trunk
                    ? `\n공통 줄기 1개 · 원본 관계 ${originals}개 · ${link.data.RelationType || '관계'}`
                    : `\n${count}개 관계 요약 · ${link.data.RelationType || '관계'}`)
                + (count === originals ? '' : ` · 수집 원본 ${originals}개`)
                + '\n클릭하여 원본 관계 보기'
        }
        const original = this.links.get(link.id) || link
        const attrs = this.renderedLinkAttrs(link)
        const traffic = topologyLinkTraffic(original)
        return `${original.source.data?.Name || original.source.id} → ${original.target.data?.Name || original.target.id}: ${attrs.label}`
            + (traffic ? `\n인터페이스 ${traffic.node.data?.Name || traffic.node.id} · ${traffic.seconds}s 구간 Rx+Tx 측정 속도. 이 관계만의 전용 트래픽이 아닙니다.` : '')
            + (attrs.trafficNote ? `\n${attrs.trafficNote}` : '')
    }

    private collapsedTrunkName(link: Link): string | undefined {
        const bundle = link.data?.__fieldBundle
        if (!bundle?.groupName) return undefined
        const peers = `대상 ${bundle.peerCount}개`
        if (!link.data.__summaryDirected) return `${bundle.groupName} ↔ ${peers}`
        return bundle.reverse ? `${peers} → ${bundle.groupName}` : `${bundle.groupName} → ${peers}`
    }

    private relationshipSummaryName(link: Link, adjacency = '↔'): string {
        const nic = link.data?.__asymmetricNICSummary
        const source = nic?.atSource ? nic.name : this.displayedNodeName(link.source)
        const target = nic && !nic.atSource ? nic.name : this.displayedNodeName(link.target)
        return `${source} ${link.data.__summaryDirected ? '→' : adjacency} ${target}`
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
        if (this.objectFieldPlan || this.nodeTagActive.toLowerCase() === 'kubernetes') {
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
        if (this.objectFieldPlan) {
            const groups = new Map<string, Link[]>()
            links.filter(link => this.isContainerProxyLink(link) && this.linkDisplayOpacity(link) > 0).forEach(link => {
                const key = JSON.stringify([link.source.id, link.target.id, link.data?.RelationType, this.renderedLinkAttrs(link).directed])
                const members = groups.get(key) || []; members.push(link); groups.set(key, members)
            })
            const slots = new Map<string, { index: number; count: number; width: number; hidden?: boolean; text?: string; detail?: string }>()
            groups.forEach(members => {
                if (members.length < 2) return
                const text = `${members.length}개 연결`, detail = members.map(link => this.linkTrafficTooltip(link)).join('\n')
                members.forEach((link, index) => slots.set(link.id, { index: 0, count: 1, width: text.length * 18 + 22,
                    hidden: index > 0, text, detail }))
            })
            return slots
        }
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
            // Dense proxy labels stay off the canvas. Preserve their collected
            // values/count in the detail string, never as a bandwidth sum.
            if (labels.length > 6 && this.d3nodes.get(nodeID)?.data.type === WrapperType.Group) {
                const text = '', detail = `${labels.length}개 실제 관계\n` + labels.map(label => label.detail).join('\n')
                labels.forEach((label, index) => slots.set(label.id, { index: 0, count: 1, width: text.length * 18 + 22,
                    hidden: true, text, detail }))
                return
            }
            const width = Math.max(...labels.map(label => label.width))
            labels.forEach((label, index) => slots.set(label.id, { index, count: labels.length, width }))
        })
        return slots
    }

    private asymmetricNICRelation(link: Link, edge: RelationPresentationEdge) {
        const original = this.collectedRelations.get(link.id)
        if (!original || original.source.id !== this.linkOriginalSourceID(link)
            || original.target.id !== this.linkOriginalTargetID(link)) return
        const portAtSource = String(original.source.data?.Type).toLowerCase() === 'switchport'
        const port = portAtSource ? original.source : original.target
        const nic = portAtSource ? link.target : link.source
        const switchEnd = portAtSource ? link.source : link.target
        if (String(port.data?.Type).toLowerCase() !== 'switchport' || nic.getWeight() !== WEIGHT_PHY_NIC
            || nic.id !== (portAtSource ? original.target.id : original.source.id)) return
        const portGroup = this.nodeGroup.get(port.id), nicGroup = this.nodeGroup.get(nic.id)
        if (!portGroup || portGroup.id !== switchEnd.id || portGroup.wrapped.state.expanded || !portGroup.wrapped.state.selected
            || !nicGroup?.wrapped.state.expanded || !this.objectFieldPlan?.regions.get(nicGroup.id)?.nodeIDs.includes(nic.id)) return

        // Keep manual, incompatible and explicitly inspected links individual
        // within this scope, including candidates below the local threshold.
        const relation = relationshipRelation(original)
        const attrs = this.renderedLinkAttrs(link), data = original.data
        if (relation?.type !== 'physical' || edge.selected || edge.source.selected || edge.target.selected
            || data.ManualPortMapping || String(data.Source).toLowerCase() === 'manual'
            || String(data.RelationType).toLowerCase() === 'manual' || attrs.classes.includes('manual-port-mapping')) return {}
        const host = nic.parent
        if (!host || String(host.data?.Type).toLowerCase() !== 'host') return {}

        const portEnd: RelationPresentationEnd = { id: portGroup.id, selectedGroupID: portGroup.id, selected: false, hub: false }
        const nicEnd: RelationPresentationEnd = { id: nic.id, groupID: nicGroup.id, selected: false, hub: false }
        return {
            edge: { ...edge, source: portAtSource ? portEnd : nicEnd, target: portAtSource ? nicEnd : portEnd,
                kind: JSON.stringify(['asymmetric-nic', host.id, data.RelationType, relation.directed, relation.evidence,
                    [...attrs.classes].sort(), [...link.tags].sort(), data.Status, data.State]) },
            label: { name: `${this.displayedNodeName(host)} ${this.displayedNodeName(nicGroup.wrapped)}`, atSource: !portAtSource }
        }
    }

    private fieldRelationPresentation(links: Link[]): Link[] {
        this.fieldSummarizedLinkIDs.clear()
        this.fieldDirectFocusIDs.clear()
        this.fieldRelationContextActive = false
        if (!this.objectFieldPlan || this.relationshipExplorer) return links
        const interactive = this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const validIDs = interactive
            ? topologySummaryNeighborhood(links.map(link => link.id), this.collectedRelations, this.nodes, false).linkIDs
            : undefined
        const scopedIDs = this.edgeInspection?.displayedIDs ? new Set(this.edgeInspection.originalIDs) : undefined
        const hubs = new Set(['bridge', 'ovsbridge', 'openvswitch', 'switch', 'host', 'bond', 'router'])
        const ends = new Map<string, RelationPresentationEnd>()
        const endpoint = (id: string, visible: Node): RelationPresentationEnd => {
            const cached = ends.get(id)
            if (cached) return cached
            const original = this.nodes.get(id) || visible
            const end: RelationPresentationEnd = { id: visible.id, selected: false, hub: false }
            const seen = new Set<string>()
            for (let node: Node | null = original; node && !seen.has(node.id); node = node.parent) {
                seen.add(node.id)
                const rendered = this.d3nodes.get(node.id)
                const container = !!rendered && this.isObjectFieldContainer(rendered)
                const group = this.nodeGroup.get(node.id)
                if (group && this.d3nodes.has(group.id)) {
                    if (!end.groupID && group.wrapped.children.length >= 4) end.groupID = group.id
                    if (group.wrapped.state.selected && !end.selectedGroupID) end.selectedGroupID = group.id
                }
                if (container) {
                    if (!end.groupID && node.children.length >= 4) end.groupID = node.id
                    if (node.state.selected && !end.selectedGroupID) end.selectedGroupID = node.id
                } else if (node.state.selected) {
                    const hub = hubs.has(String(node.data?.Type || '').toLowerCase())
                    // A selected VM owning a NIC is still individual focus.
                    if (node === original || !hub) end.selected = true
                    if (node === original && hub) end.hub = true
                }
            }
            ends.set(id, end)
            return end
        }
        this.fieldRelationContextActive = !!this.edgeInspection
            || [...this.nodes.values(), ...Array.from(this.groups.values(), group => group.wrapped)]
            .some(node => node.state.selected) || links.some(link => link.state.selected)
        const candidates: RelationPresentationEdge[] = []
        for (const link of links) {
            if (!this.isLinkVisible(link) || scopedIDs?.has(link.id)) continue
            const focus = this.infrastructureFieldRelationFocus(link)
            const sourceID = this.linkOriginalSourceID(link), targetID = this.linkOriginalTargetID(link)
            let source = endpoint(sourceID, link.source)
            let target = endpoint(targetID, link.target)
            if (focus) {
                source = { ...source, selectedGroupID: focus.sourceGroupID, selected: focus.sourceDirect,
                    hub: source.hub && focus.sourceDirect && !this.nodeGroup.has(sourceID) }
                target = { ...target, selectedGroupID: focus.targetGroupID, selected: focus.targetDirect,
                    hub: target.hub && focus.targetDirect && !this.nodeGroup.has(targetID) }
            }
            const edgeSelected = !!link.state.selected || !!this.links.get(link.id)?.state.selected
            const selected = edgeSelected || !interactive && this.fieldHoveredLinkID === link.id
            if ((focus ? edgeSelected : selected) || source.selected || target.selected) this.fieldDirectFocusIDs.add(link.id)
            const groupFocus = focus?.sourceGroupID || focus?.targetGroupID
            const original = interactive || groupFocus ? this.collectedRelations.get(link.id) : undefined
            const relation = relationshipRelation(original || link)
            const attrs = this.renderedLinkAttrs(link)
            const verified = !!original && validIDs?.has(link.id) && original.source.id === sourceID && original.target.id === targetID
            if (interactive && (!verified || !relation || !this.linkDisplayOpacity(link))) continue
            candidates.push({ id: link.id, source, target, selected, directed: !!attrs.directed,
                exactProjection: interactive,
                undirected: interactive && !attrs.directed && relation?.directed === false,
                kind: JSON.stringify([link.data?.RelationType, relation?.type,
                    [...link.tags].sort(), !!link.data?.ManualPortMapping, !!link.data?.KubernetesPodOwnershipGuide,
                    !!link.data?.KubernetesStorageBindingLink, ...(interactive
                        ? [relation?.evidence, relation?.directed, link.data?.Status, link.data?.State]
                        : groupFocus ? [relation?.evidence, relation?.directed] : [])]) })
        }
        // Explicit relationship/problem investigation has its own exact ID
        // closure. Preserve it; summaries belong to ordinary object selection.
        if (this.topologyNodeFocus) return links
        const byID = new Map(links.map(link => [link.id, link]))
        const asymmetric: RelationPresentationEdge[] = []
        const nicLabels = new Map<string, { name: string; atSource: boolean }>()
        const regular = topologyAsymmetricNICSummaryEnabled(process.env.NODE_ENV === 'development', window.location.search)
            && this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.objectFieldPlan.orientation !== 'horizontal'
            ? candidates.filter(candidate => {
                const result = this.asymmetricNICRelation(byID.get(candidate.id)!, candidate)
                if (result?.edge && result.label) {
                    asymmetric.push(result.edge)
                    nicLabels.set(candidate.id, result.label)
                }
                return result === undefined
            }) : candidates
        const summaries: Link[] = []
        const planned = topologyRelationPresentation(regular, interactive ? 2 : 4).summaries
        if (asymmetric.length) planned.push(...topologyRelationPresentation(asymmetric, 3).summaries)
        planned.forEach(summary => {
            const source = this.d3nodes.get(summary.sourceID)?.data.wrapped
            const target = this.d3nodes.get(summary.targetID)?.data.wrapped
            if (!source || !target) return
            const first = byID.get(summary.memberIDs[0])!
            const originalIDs = summary.memberIDs.filter(id => {
                const edge = this.collectedRelations.get(id), display = byID.get(id)!
                return edge && edge.source.id === this.linkOriginalSourceID(display)
                    && edge.target.id === this.linkOriginalTargetID(display)
            })
            const nicLabel = nicLabels.get(first.id)
            if (nicLabel && originalIDs.length !== summary.memberIDs.length) return
            const origin = this.collectedRelations.get(first.id)
            const info = origin && relationshipRelation(origin)
            const inspect = interactive && !nicLabel && info && originalIDs.length >= 2
            const link = new Link(summary.id, first.tags, source, target, {
                RelationType: first.data?.RelationType,
                KubernetesPodOwnershipGuide: first.data?.KubernetesPodOwnershipGuide,
                KubernetesStorageBindingLink: first.data?.KubernetesStorageBindingLink,
                ManualPortMapping: first.data?.ManualPortMapping,
                __relationSummary: true, __summaryDirected: summary.directed,
                __summaryMemberIDs: summary.memberIDs,
                __summaryOriginalIDs: originalIDs,
                __asymmetricNICSummary: nicLabel,
                __edgeInspection: inspect ? { kind: info.type, classes: this.renderedLinkAttrs(first).classes } : undefined,
            }, { selected: false })
            summaries.push(link)
            summary.memberIDs.forEach(id => this.fieldSummarizedLinkIDs.add(id))
        })
        // Keep every individual path and its collected ID for drill-down.
        // Only the presentation/interaction policy hides summarized members.
        return links.concat(summaries)
    }

    private isFieldRelationshipFocused(link: Link): boolean {
        if (link.id === this.expandedEdgeBundle?.trunk.id) return true
        if (link.data?.__fieldBundle) return link.data.__summaryMemberIDs.some((id: string) => this.fieldDirectFocusIDs.has(id))
        return this.objectFieldPlan ? (!!link.data?.__relationSummary && (!link.data.__edgeInspection || this.isLinkNodeSelected(link)))
            || this.fieldDirectFocusIDs.has(link.id) || !!this.edgeInspection?.displayedIDs?.has(link.id)
            : this.isLinkNodeSelected(link)
    }

    private fieldRoutingInk() {
        const ink: Array<OpenNICInk & { routeLabel?: OpenNICInk['label'] }> = []
        for (const node of this.d3nodes.values()) {
            if (!this.usesCompactObjectNode(node)) continue
            const id = node.data.id
            const frame = this.isObjectFieldContainer(node) ? this.objectFieldPlan?.regions.get(id) : undefined
            if (frame) {
                const { x, y, width, height } = this.topologyEdgeBounds(node)
                const top = y - height / 2
                ink.push({ id, label: { left: x - width / 2, right: x + width / 2,
                    top, bottom: top + topologyTokens.canvas.regionHeaderHeight } })
                continue
            }
            const { iconRadius: r, iconOffsetY } = this.objectFieldIconGeometry(node)
            const x = node.x, y = node.y + iconOffsetY
            const label = this.topologyNodeDisplayName(node)
            const characters = [...label]
            const nameWidth = characters.reduce((width, char) => width + (/[^\x00-\xff]/.test(char) ? 34 : 18), 0)
            // Overview labels grow within their established slots. Reserve
            // that envelope so panning or zooming can't invalidate a route.
            const labelWidth = Math.min(nameWidth * 2, this.objectFieldLabels?.widths.get(id) ?? topologyTokens.fieldNode.labelWidth)
            const gap = this.objectFieldStandalone(node) ? topologyTokens.fieldNode.standaloneNameGap : topologyTokens.fieldNode.nameGap
            const top = y + r + gap
            // Screen-readable fonts are capped in world units. Reserve the
            // wider per-character estimate used by the routing clearance,
            // without treating the whole annotation slot as painted ink.
            const routeWidth = Math.min(labelWidth, nameWidth + characters.length * 5 + 12)
            ink.push({ id, icon: { left: x - r, right: x + r, top: y - r, bottom: y + r },
                label: { left: x - labelWidth / 2, right: x + labelWidth / 2, top, bottom: top + 76 },
                routeLabel: { left: x - routeWidth / 2, right: x + routeWidth / 2, top: top - 3, bottom: top + 76 } })
        }
        return ink
    }

    private openNICConnectionPaths(plan: TopologyFieldPlan, open: OpenNICCurve[], links: Link[],
        directPath: (link: Link) => string | null | undefined) {
        if (!open.length || open.length > 48) return new Map<string, string>()
        const original = links.filter(link => !link.data?.__relationSummary)
        const key = JSON.stringify([open.map(edge => edge.id).sort(),
            original.map(link => [link.id, link.source.id, link.target.id]).sort()])
        const cached = this.openNICCurveCache
        if (cached?.plan === plan && cached.key === key) return cached.paths
        const references = original.map(link => ({
            id: link.id, path: directPath(link) || '', sourceID: link.source.id, targetID: link.target.id
        }))
        const paths = topologyOpenNICCurves(open, references, this.fieldRoutingInk())
        this.openNICCurveCache = { plan, key, paths }
        return paths
    }

    /** Work on the display projection after ordinary summaries. The
     * synthetic trunk only carries S1's collected IDs. */
    private switchBundlePresentation(links: Link[], directPath: (link: Link) => string | null | undefined) {
        const trunks: Link[] = []
        const segments = new Map<string, FieldBundleSegment>()
        const plan = this.objectFieldPlan
        if (!this.props.switchConnectionBundles || !plan || this.relationshipExplorer || this.topologyNodeFocus
            || this.nodeTagActive.toLowerCase() === 'kubernetes' || plan.orientation === 'horizontal') return { trunks, segments }

        const open: OpenNICCurve[] = []
        const buckets = new Map<string, {
            nic: Node; switchGroup: Node; frame: NonNullable<ReturnType<typeof plan.regions.get>>
            reverse: boolean; attrs: LinkAttrs; kind: string; minimum: number
            members: { link: Link; portID: string; opacity: number }[]
        }>()
        for (const link of links) {
            if (link.data?.__relationSummary) continue
            const reverse = String(link.source.data?.Type).toLowerCase() === 'switchport'
            const port = reverse ? link.source : link.target, nic = reverse ? link.target : link.source
            if (String(port.data?.Type).toLowerCase() !== 'switchport' || nic.getWeight() !== WEIGHT_PHY_NIC) continue
            const portGroup = this.nodeGroup.get(port.id)
            const frame = portGroup && plan.regions.get(portGroup.id)
            if (!frame || !portGroup.wrapped.state.expanded || !frame.nodeIDs.includes(port.id)) continue
            const original = this.collectedRelations.get(link.id)
            if (!original || original.source.id !== this.linkOriginalSourceID(link)
                || original.target.id !== this.linkOriginalTargetID(link)) continue
            const originalPort = reverse ? original.source : original.target
            const originalNic = reverse ? original.target : original.source
            const nicGroup = this.nodeGroup.get(originalNic.id)
            const nicNode = this.d3nodes.get(nic.id), portNode = this.d3nodes.get(port.id)
            if (originalPort.id !== port.id || !nicGroup || !nicNode || !portNode) continue
            const expanded = nicGroup.wrapped.state.expanded
            if (expanded) {
                const nicFrame = plan.regions.get(nicGroup.id)
                if (originalNic.id !== nic.id || !nicFrame?.nodeIDs.includes(nic.id)
                    || nicNode.data.type !== WrapperType.Normal || portNode.data.type !== WrapperType.Normal) continue
                const terminal = (node: D3Node) => {
                    const { iconRadius: radius, iconOffsetY } = this.objectFieldIconGeometry(node)
                    return { id: node.data.id, x: node.x, y: node.y + iconOffsetY, radius }
                }
                open.push({ id: link.id, path: directPath(link) || '', sourceID: link.source.id, targetID: link.target.id,
                    source: terminal(reverse ? portNode : nicNode), target: terminal(reverse ? nicNode : portNode) })
            } else if (nicGroup.id !== nic.id || nicNode.data.type !== WrapperType.Group) continue
            const opacity = this.linkDisplayOpacity(link)
            if (!opacity) continue
            const attrs = this.renderedLinkAttrs(link), kind = relationshipRelation(original)?.type || 'unspecified'
            const key = JSON.stringify([nic.id, portGroup.id, reverse, original.data?.RelationType, kind, attrs.directed,
                [...attrs.classes].sort(), [...link.tags].sort(), !!original.data?.ManualPortMapping, original.data?.Status, original.data?.State])
            // An open group may only share a trunk at one real NIC terminal.
            // Distinct NICs never merge just because they share a frame.
            const bucket = buckets.get(key) || { nic, switchGroup: portGroup.wrapped, frame, reverse, attrs, kind,
                minimum: expanded ? 5 : 3, members: [] }
            bucket.members.push({ link, portID: port.id, opacity })
            buckets.set(key, bucket)
        }

        for (const { nic, switchGroup, frame, reverse, attrs, kind, minimum, members } of buckets.values()) {
            if (members.length < minimum || new Set(members.map(member => member.portID)).size !== members.length) continue
            const geometry = topologySwitchBundleGeometry(members.map(({ link }) =>
                ({ id: link.id, path: directPath(link) || '' })), frame, reverse)
            if (!geometry) continue
            const memberIDs = members.map(({ link }) => link.id).sort()
            const id = 'switch-bundle-' + memberIDs[0].split('').map(char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('')
            const first = members[0].link
            trunks.push(new Link(id, first.tags, reverse ? switchGroup : nic, reverse ? nic : switchGroup, {
                RelationType: first.data?.RelationType,
                __relationSummary: true, __summaryDirected: attrs.directed,
                __summaryMemberIDs: memberIDs, __summaryOriginalIDs: memberIDs,
                __fieldBundle: { trunk: true, classes: attrs.classes, kind, opacity: Math.max(...members.map(member => member.opacity)) }
            }, { selected: false }))
            segments.set(id, { path: geometry.trunk, bundleID: id, trim: reverse ? 'start' : 'end' })
            geometry.branches.forEach((path, branchID) => segments.set(branchID,
                { path, bundleID: id, trim: reverse ? 'end' : 'start' }))
        }
        return { trunks, segments, aligned: this.openNICConnectionPaths(plan, open, links, directPath) }
    }

    /** Work on displayed endpoints and the incumbent paths. The group icon
     * owns the departure anchor and each relation keeps its receiving port. */
    private collapsedGroupFanout(links: Link[], directPath: (link: Link) => string | null | undefined,
        segments: Map<string, FieldBundleSegment>) {
        const projected: Link[] = []
        if (!topologyCollapsedFanoutEnabled(process.env.NODE_ENV === 'development', window.location.search)
            || topologyAsymmetricNICSummaryEnabled(process.env.NODE_ENV === 'development', window.location.search)
            || !this.objectFieldPlan || this.objectFieldPlan.orientation === 'horizontal' || this.relationshipExplorer
            || this.topologyNodeFocus || this.nodeTagActive.toLowerCase() === 'kubernetes') return projected

        type Member = { link: Link; peer: Node; path: string; originals: string[]; opacity: number }
        type Bucket = { key: string; reverse: boolean; attrs: LinkAttrs; kind: string; members: Member[] }
        const groups = new Map<D3Node, Map<string, Bucket>>()
        const semanticKey = (link: RelationEdge, info: NonNullable<ReturnType<typeof relationshipRelation>>) =>
            JSON.stringify([link.data.RelationType, info.type, info.directed, info.evidence,
                !!link.data.ManualPortMapping, link.data.Status, link.data.State])
        for (const link of links) {
            if (segments.has(link.id)) continue
            const source = this.d3nodes.get(link.source.id), target = this.d3nodes.get(link.target.id)
            if (!source || !target) continue
            const reverse = source.y > target.y
            const group = reverse ? target : source, peer = reverse ? source : target
            const wrapped = group.data.wrapped
            if (group.data.type !== WrapperType.Group || wrapped.state.expanded || !this.isObjectFieldContainer(group)
                || wrapped.getWeight() >= peer.data.wrapped.getWeight()) continue
            const original = this.collectedRelations.get(link.id)
            const originals: string[] = link.data?.__relationSummary
                ? link.data.__summaryOriginalIDs : original?.source.id === this.linkOriginalSourceID(link)
                    && original?.target.id === this.linkOriginalTargetID(link) ? [link.id] : []
            if (!originals.length || link.data?.__relationSummary && originals.length !== link.data.__summaryMemberIDs.length) continue
            const first = this.collectedRelations.get(originals[0])
            const info = first && relationshipRelation(first)
            const path = directPath(link)
            if (!first || !info || !path) continue
            const semantics = semanticKey(first, info)
            if (originals.length > 1 && !originals.every(id => {
                const edge = this.collectedRelations.get(id)
                const relation = edge && relationshipRelation(edge)
                return edge && relation && semanticKey(edge, relation) === semantics
            })) continue
            const attrs = this.renderedLinkAttrs(link)
            const key = JSON.stringify([reverse, attrs.directed, semantics,
                [...attrs.classes].filter(c => c !== 'topology-edge-summary').sort(), [...link.tags].sort()])
            const buckets = groups.get(group) || new Map<string, Bucket>()
            const bucket = buckets.get(key) || { key, reverse, attrs, kind: info.type, members: [] }
            bucket.members.push({ link, peer: peer.data.wrapped, path, originals, opacity: this.linkDisplayOpacity(link) })
            buckets.set(key, bucket); groups.set(group, buckets)
        }

        const ink = groups.size ? this.fieldRoutingInk() : []
        for (const [group, buckets] of groups) {
            const peers = (bucket: Bucket) => new Set(bucket.members.map(member => member.peer.id))
            const members = ([] as Member[]).concat(...Array.from(buckets.values(), bucket => bucket.members))
            if (new Set(members.map(member => member.peer.id)).size < 2) continue
            const anchor = { x: group.x, y: this.labelBottomAnchor(group.data.id) ?? group.y + topologyTokens.fieldGroup.aggregationAnchorOffset }
            const geometryOrder = [...buckets.values()].sort((a, b) => peers(b).size - peers(a).size || a.key.localeCompare(b.key))
            let clearance = Math.max(0, Math.min(...members.map(({ peer }) => {
                const node = this.d3nodes.get(peer.id)!
                const region = this.objectFieldPlan?.regions.get(peer.id)
                const icon = this.objectFieldIconGeometry(node)
                return (region && this.isObjectFieldContainer(node) ? region.top : node.y + icon.iconOffsetY - icon.iconRadius) - anchor.y
            })))
            const stopBefore = (bounds: OpenNICInk['icon']) => {
                if (bounds && bounds.top >= anchor.y && anchor.x >= bounds.left && anchor.x <= bounds.right)
                    clearance = Math.min(clearance, bounds.top - anchor.y)
            }
            for (const item of ink) if (item.id !== group.data.id) { stopBefore(item.icon); stopBefore(item.label) }
            for (const region of this.objectFieldPlan.regions.values()) stopBefore(region)
            for (const bucket of geometryOrder) {
                const { key, reverse, attrs, kind } = bucket
                const eligible = bucket.members.filter(({ link }) => !this.fieldSummarizedLinkIDs.has(link.id))
                const geometry = topologyCollapsedFanoutGeometry(anchor, eligible.map(({ link, path }) =>
                    ({ id: link.id, path })), reverse, bucket === geometryOrder[0] && peers(bucket).size >= 2 ? clearance : 0)
                const routed = eligible.filter(({ link }) => geometry.branches.has(link.id))
                if (!geometry.trunk) {
                    for (const { link } of routed) segments.set(link.id, { path: geometry.branches.get(link.id)!, bundleID: group.data.id })
                    continue
                }
                const displayed = routed.filter(member => member.opacity > 0)
                if (!displayed.length) continue
                const svgID = (value: string) => value.replace(/[^A-Za-z0-9-]/g, char => '_' + char.charCodeAt(0).toString(16) + '_')
                const id = 'collapsed-fanout-' + svgID(JSON.stringify([group.data.id, key]))
                const summary = (id: string, members: Member[], path: string, trunk: boolean) => {
                    const first = members[0].link
                    const originalIDs = [...new Set(([] as string[]).concat(...members.map(member => member.originals)))].sort()
                    const memberIDs = [...new Set(([] as string[]).concat(...members.map(({ link }) => link.data?.__summaryMemberIDs || [link.id])))].sort()
                    const groupNode = group.data.wrapped
                    projected.push(new Link(id, first.tags, trunk ? groupNode : first.source, trunk ? groupNode : first.target, {
                        RelationType: first.data?.RelationType,
                        __relationSummary: true, __summaryDirected: attrs.directed,
                        __summaryMemberIDs: memberIDs, __summaryOriginalIDs: originalIDs,
                        __fieldBundle: { trunk, classes: attrs.classes.filter(c => c !== 'topology-edge-summary'), kind,
                            opacity: Math.max(...members.map(member => member.opacity)),
                            groupName: trunk ? this.displayedNodeName(group.data.wrapped) : undefined,
                            peerCount: new Set(members.map(member => member.peer.id)).size, reverse }
                    }, { selected: false }))
                    segments.set(id, { path, bundleID: id, trim: (trunk === reverse) ? 'start' : 'end' })
                }
                summary(id, displayed, geometry.trunk, true)
                const branches = new Map<string, Member[]>()
                for (const member of routed) {
                    const path = geometry.branches.get(member.link.id)!
                    segments.set(member.link.id, { path, bundleID: id, trim: reverse ? 'end' : 'start' })
                    if (!member.opacity || member.link.state.selected || this.links.get(member.link.id)?.state.selected) continue
                    const branchKey = JSON.stringify([member.peer.id, path])
                    const branch = branches.get(branchKey) || []
                    branch.push(member); branches.set(branchKey, branch)
                }
                // Coincident branches with the same semantics expose all their
                // original IDs through S1, including the edges underneath.
                for (const branch of branches.values()) if (branch.length > 1) {
                    const branchID = id + '-branch-' + svgID(branch.map(member => member.link.id).sort()[0])
                    summary(branchID, branch, geometry.branches.get(branch[0].link.id)!, false)
                    segments.get(branchID)!.bundleID = id
                    branch.forEach(member => this.fieldSummarizedLinkIDs.add(member.link.id))
                }
            }
        }
        return projected
    }

    private derivedFieldRoutes(source: D3Node, peers: D3Node[]): Map<string, string> {
        const scene = this.fieldRoutingScene
        if (!scene) return new Map()
        if (this.derivedRouteCache?.scene !== scene) this.derivedRouteCache = { scene, routes: new Map() }
        const routes = this.derivedRouteCache.routes
        const key = JSON.stringify([source.data.id, peers.map(peer => peer.data.id).sort()])
        const cached = routes.get(key)
        if (cached) return cached
        const ink = scene.fanoutInk()
        const geometry = this.fieldLabelGeometry?.nodes === this.d3nodes ? this.fieldLabelGeometry : undefined
        const estimatedCaptions = new Map(ink.labels.map(label => [label.nodeID, label]))
        const terminal = (node: D3Node) => {
            const id = node.data.id
            const { iconRadius: radius, iconOffsetY } = this.objectFieldIconGeometry(node)
            const y = node.y + iconOffsetY
            const bottom = this.labelBottomAnchor(id) ?? Math.max(y + radius, (estimatedCaptions.get(id)?.bottom ?? y + radius) + 8)
            return { id, x: node.x, y, radius, bottom }
        }
        const transform = (this.g.node() as SVGGElement).getScreenCTM()?.inverse()
        const labels: TopologyTextBounds[] = []
        const captionIDs = new Set<string>()
        for (const label of ink.branchLabels) {
            const { nodeID } = label
            if (captionIDs.has(nodeID)) { labels.push(label); continue } // status badge
            captionIDs.add(nodeID)
            const measured = geometry?.terminals.get(nodeID)
            if (measured) {
                if (measured.labelVisible) labels.push(measured.label)
                continue
            }
            // The field router reserves a whole header slot. Dotted curves
            // only need to clear the header controls that are actually drawn.
            const header = transform && document.getElementById('node-' + nodeID)?.querySelector('.infrastructure-object-node.is-group.is-open')
            if (!header || !transform) { labels.push(label); continue }
            const controls = header.querySelectorAll('.topology-object-node__type, .topology-object-node__name, .topology-object-node__badge, .topology-object-node__toggle')
            for (const control of Array.from(controls)) {
                const rect = control.getBoundingClientRect()
                if (!rect.width || !rect.height) continue
                const start = new DOMPoint(rect.left, rect.top).matrixTransform(transform)
                const end = new DOMPoint(rect.right, rect.bottom).matrixTransform(transform)
                labels.push({ nodeID, left: start.x, right: end.x, top: start.y, bottom: end.y })
            }
        }
        const result = topologyDerivedRoutes(terminal(source), peers.map(terminal), ink.icons, labels)
        routes.set(key, result)
        return result
    }

    private renderHierarchicalOverview() {
        this.hierarchicalOverview = undefined
        const paths: Array<{ targetID: string; path: string }> = []
        if (this.objectFieldPlan && this.nodeTagActive.toLowerCase() !== 'kubernetes'
            && !this.relationshipExplorer && !this.topologyNodeFocus) {
            const selected = this.gNodes.selectAll<SVGGElement, D3Node>('g.node.node-selected').data()
            const source = selected.length === 1 ? selected[0] : undefined
            const owner = source?.data.wrapped
            const group = !!owner?.data?.IsTopologyGroup
            if (owner?.children.length && (group || this.compareHierarchicalRelations || owner.data?.Type === 'libvirt')) {
                this.relationGraphCache ??= new TopologyRelationGraph(this.nodes, this.collectedRelations.values())
                const targets = this.relationGraphCache.descendantNetworkOverview(owner)
                if (targets.length) {
                    const via = new Set<string>(), coveredIDs = new Set<string>()
                    const visibleEvidence = new Map<string, string>()
                    const projected = group ? new Map<string, Link>() : new Map(this.visibleLinks().map(link => [link.id, link]))
                    const kinds = new Map<string, number>()
                    const peers: D3Node[] = []
                    for (const target of targets) {
                        let hasVisibleEvidence = false
                        for (const entry of target.evidence) {
                            via.add(entry.viaID)
                            const link = projected.get(entry.edge.id)
                            if (link && (link.source.id === entry.viaID || link.target.id === entry.viaID)) {
                                visibleEvidence.set(link.id, entry.viaID)
                                hasVisibleEvidence = true
                            }
                            if (coveredIDs.has(entry.edge.id)) continue
                            coveredIDs.add(entry.edge.id)
                            kinds.set(entry.kind, (kinds.get(entry.kind) || 0) + 1)
                        }
                        const targetNode = this.d3nodes.get(target.targetID)
                        const targetResource = this.nodes.get(target.targetID)
                        if (!group && targets.length <= 4 && !target.directlyConnected
                            && targetNode?.data.type === WrapperType.Normal && targetResource && this.displayBranchVisible(targetResource)
                            && !hasVisibleEvidence && target.evidence.some(entry => projected.has(entry.edge.id)
                                && !this.edgeInspection?.displayedIDs.has(entry.edge.id))) {
                            peers.push(targetNode)
                        }
                    }
                    if (peers.length) this.derivedFieldRoutes(source, peers)
                        .forEach((path, targetID) => paths.push({ targetID, path }))
                    const branchXOffset = peers.reduce((offset, target) => offset + target.x - source.x, 0)
                    const name = (id: string) => {
                        const resource = this.nodes.get(id)
                        return resource ? this.topologyResourceDisplayName(resource).replace(/\s*\n\s*/g, ' · ') : id
                    }
                    const previews = group ? [] : targets.slice(0, 4).map(target => {
                        const sources = [...new Set(target.evidence.map(entry => entry.viaID))]
                        return { id: target.targetID, name: name(target.targetID), via: sources.slice(0, 2).map(name),
                            viaCount: sources.length, relationCount: new Set(target.evidence.map(entry => entry.edge.id)).size }
                    })
                    const preview: RelationshipPreviewOverview = {
                        targets: previews, targetCount: targets.length, viaCount: via.size, relationCount: coveredIDs.size,
                        drawnCount: paths.length, group,
                        preferredSide: paths.length ? (branchXOffset >= 0 ? 'left' : 'right') : undefined,
                        kinds: [...kinds].map(([kind, count]) => ({ label: relationshipLabels(false)[kind as RelationshipRelationType] || kind, count })),
                        onInspect: () => {
                            if (this.hierarchicalOverview?.preview !== preview) return
                            this.openRelationshipSummaryScope({ name: this.topologyResourceDisplayName(owner), derived: true,
                                originalIDs: [...coveredIDs], representedCount: coveredIDs.size })
                        }
                    }
                    // Group counts also feed Quick View in the default mode.
                    // Only the existing developer comparison suppresses group edges.
                    this.hierarchicalOverview = { ownerID: owner.id, group,
                        coveredIDs: group && !this.compareHierarchicalRelations ? new Set() : coveredIDs, visibleEvidence, preview }
                }
            }
        }
        const overlay = this.g.select('g.topology-derived-relations')
            .selectAll('path').data(paths, (entry: { targetID: string }) => entry.targetID)
        overlay.exit().remove()
        overlay.enter().append('path').merge(overlay)
            .attr('data-target-id', entry => entry.targetID).attr('d', entry => entry.path)
        this.hoverPreview?.updateRelationshipOverview(this.hierarchicalOverview?.ownerID, this.hierarchicalOverview?.preview)
    }

    private renderRelationTransitMasks(links: Link[], linkPath: (link: Link) => string | null | undefined) {
        const masks = new Map<string, { id: string; regions: string[] }>()
        const linkMasks = new Map<string, string>(), derivedMasks = new Map<string, string>()
        const plan = this.objectFieldPlan
        const bounds = plan?.bounds
        const derived = this.g.select('g.topology-derived-relations')
            .selectAll<SVGPathElement, { targetID: string; path: string }>('path')
        if (bounds && this.nodeTagActive.toLowerCase() !== 'kubernetes' && !this.relationshipExplorer) {
            const regions = Array.from(plan!.regions.values()).filter(region => {
                const node = this.d3nodes.get(region.id)
                return node?.data.type === WrapperType.Group && this.isObjectFieldContainer(node)
            }).map(region => ({ ...region, members: new Set([region.id, ...region.nodeIDs]) }))
            const maskFor = (path: string | null | undefined, ends: Set<string>) => {
                // The field router emits absolute moves, lines and Béziers.
                // Their control points give a conservative intersection check;
                // the mask clips the actual curve to the rounded frame below.
                if (!path || !/^[MCLQ\d.eE,+\s-]+$/.test(path)) return
                const coords = path.match(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number)
                if (!coords || coords.length < 4 || coords.length % 2) return
                const xs = coords.filter((_, index) => index % 2 === 0)
                const ys = coords.filter((_, index) => index % 2 === 1)
                const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys)
                const inside = (region: typeof regions[number], index: number) => xs[index] >= region.left && xs[index] <= region.right
                    && ys[index] >= region.top && ys[index] <= region.bottom
                const endpoints = Array.from(ends)
                const crossed = regions.filter(region => left < region.right && right > region.left
                    && top < region.bottom && bottom > region.top && !inside(region, 0) && !inside(region, xs.length - 1)
                    && !endpoints.some(id => region.members.has(id)))
                if (!crossed.length) return
                const ids = crossed.map(region => region.id)
                const key = JSON.stringify(ids)
                let mask = masks.get(key)
                if (!mask) {
                    mask = { id: 'topology-transit-mask-' + masks.size, regions: ids }
                    masks.set(key, mask)
                }
                return 'url(#' + mask.id + ')'
            }
            if (regions.length) {
                for (const link of links) {
                    if ((!link.state.selected && !this.isLinkNodeSelected(link) && link.id !== this.expandedEdgeBundle?.trunk.id)
                        || this.linkDisplayOpacity(link) <= 0) continue
                    const ends = new Set([link.source.id, link.target.id, this.linkOriginalSourceID(link), this.linkOriginalTargetID(link)])
                    for (const id of link.data?.__summaryOriginalIDs ?? []) {
                        const original = this.collectedRelations.get(id)
                        if (original) { ends.add(original.source.id); ends.add(original.target.id) }
                    }
                    const mask = maskFor(linkPath(link), ends)
                    if (mask) linkMasks.set(link.id, mask)
                }
                const ownerID = this.hierarchicalOverview?.ownerID
                if (ownerID) for (const entry of derived.data()) {
                    const mask = maskFor(entry.path, new Set([ownerID, entry.targetID]))
                    if (mask) derivedMasks.set(entry.targetID, mask)
                }
            }
        }
        const definitions = this.svg.select('defs').selectAll<SVGMaskElement, { id: string; regions: string[] }>('mask.topology-transit-mask')
            .data(Array.from(masks.values()), mask => mask.id)
        definitions.exit().remove()
        if (bounds && masks.size) {
            // User-space units also support perfectly vertical or horizontal
            // paths. Pad the scene for markers and interpolated branch paths.
            const margin = 256
            const box = { x: bounds.left - margin, y: bounds.top - margin,
                width: bounds.right - bounds.left + 2 * margin, height: bounds.bottom - bounds.top + 2 * margin }
            const entered = definitions.enter().append('mask').attr('class', 'topology-transit-mask')
                .attr('id', mask => mask.id).attr('maskUnits', 'userSpaceOnUse').attr('maskContentUnits', 'userSpaceOnUse')
                .style('mask-type', 'luminance')
            entered.append('rect').attr('fill', 'white')
            const merged = entered.merge(definitions)
            for (const [name, value] of Object.entries(box)) {
                merged.attr(name, value).select('rect').attr(name, value)
            }
            const frames = merged.selectAll<SVGPathElement, string>('path').data(mask => mask.regions, id => id)
            frames.exit().remove()
            frames.enter().append('path').attr('class', 'topology-transit-frame').attr('fill', '#858585')
                .merge(frames).attr('data-owner-id', id => id).attr('d', id => topologyFieldRegionPath(plan!.regions.get(id)!))
        }
        derived.attr('mask', entry => derivedMasks.get(entry.targetID) ?? null)
        return (link: Link) => linkMasks.get(link.id) ?? null
    }

    private separateFieldRelationships(scene: TopologySmartRoutingScene, links: Link[],
        canAttempt: (link: Link) => boolean, geometry: (link: Link) => TopologySeparationEdge | undefined,
        participates: (link: Link) => boolean) {
        const candidates = new Map<string, TopologySeparationEdge | undefined>()
        for (const link of links) {
            if (!canAttempt(link) || !participates(link)) continue
            candidates.set(link.id, geometry(link))
        }
        if (![...candidates.values()].some(edge => edge?.eligible || edge?.simplify)) return
        const inputs: TopologySeparationEdge[] = []
        for (const link of links) {
            if (!participates(link)) continue
            const route = candidates.has(link.id) ? candidates.get(link.id) : geometry(link)
            if (route) inputs.push(route)
        }
        return scene.separateEdges(inputs)
    }

    private renderLinks() {
        this.expandedEdgeBundle = undefined
        const infrastructureInteraction = this.nodeTagActive.toLowerCase() !== 'kubernetes'
        const wrapsLayer = this.gLinkWraps?.node(), labelsLayer = this.gLinkLabels?.node()
        if (wrapsLayer && labelsLayer && wrapsLayer.parentNode) {
            const [first, second] = infrastructureInteraction ? [wrapsLayer, labelsLayer] : [labelsLayer, wrapsLayer]
            if (first.nextElementSibling !== second) wrapsLayer.parentNode.insertBefore(first, second)
        }
        this.prepareFieldRoutingScene()
        this.renderHierarchicalOverview()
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

        const directPath = (d: Link) => {
            if (!paths.has(d.id)) {
                paths.set(d.id, shouldDrawLink(d) ? linker(d) : '')
            }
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

        const summaryEndpoint = (node: D3Node) => {
            const region = this.objectFieldPlan?.regions.get(node.data.id)
            if (region && this.isObjectFieldContainer(node)) return { icon: false, enclosure: !!node.data.wrapped.state.expanded,
                x: (region.left + region.right) / 2, y: (region.top + region.bottom) / 2,
                width: region.right - region.left, height: region.bottom - region.top }
            return { ...this.topologyEdgeBounds(node), icon: !this.isObjectFieldContainer(node) || !node.data.wrapped.state.expanded,
                ...this.objectFieldIconGeometry(node) }
        }
        var wrapperLink = (d: Link, margin: number, canonical = false, natural = false) => {
            // Restore the committed Bézier renderer before any Manhattan
            // compact-plan override. Object/group layout stays independent.
            if (this.objectFieldPlan) {
                const source = this.d3nodes.get(d.source.id), target = this.d3nodes.get(d.target.id)
                if (source && target && d.data?.__relationSummary) {
                    // A summary terminates on its actual membership enclosure,
                    // not on a random child or the name/count text in its header.
                    const a = summaryEndpoint(source), b = summaryEndpoint(target)
                    const originalIDs = a.enclosure && b.enclosure && d.data.__summaryOriginalIDs?.length === d.data.__summaryMemberIDs.length
                        ? d.data.__summaryOriginalIDs : undefined
                    return this.fieldRoutingPlan === this.objectFieldPlan && this.fieldRoutingScene
                        ? this.routeFieldRelationship({ ...a, id: source.data.id }, { ...b, id: target.data.id }, d, originalIDs, canonical, natural)
                        : topologyFieldConnection(a, b)
                }
                return source && target ? this.objectFieldConnection('', source, target, true, d, canonical, natural) : ''
            }
            const compact = this.infrastructureTrafficRoutes?.get(`relation:${d.id}`)
                || (this.topologyRouteFitsRenderedCards(d.source.id, d.target.id) ? this.infrastructureCompactPlan?.routes.get(`relation:${d.id}`) : undefined)
            if (compact) {
                const source = this.d3nodes.get(this.visibleNodeIDForID(d.source.id))
                const target = this.d3nodes.get(this.visibleNodeIDForID(d.target.id))
                return source && target ? this.objectFieldConnection(compact.path, source, target) : compact.path
            }
            var dSource = resolveEndpoint(d, "source")
            var dTarget = resolveEndpoint(d, "target")

            if (!dSource || !dTarget) {
                return
            }

            if (!dSource.embedded && !dTarget.embedded) {
                const source = this.d3nodes.get(dSource.node.id)!
                const target = this.d3nodes.get(dTarget.node.id)!
                return this.objectFieldConnection(topologyCardEdge(
                    { x: dSource.x, y: dSource.y, width: this.topologyLayoutCardWidth(source), height: this.topologyRenderedCardHeight(source) },
                    { x: dTarget.x, y: dTarget.y, width: this.topologyLayoutCardWidth(target), height: this.topologyRenderedCardHeight(target) }), source, target)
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
        var visibleLinks = this.fieldRelationPresentation(this.visibleLinks())
        const { trunks, segments, aligned } = this.switchBundlePresentation(visibleLinks, directPath)
        const fanout = this.collapsedGroupFanout(visibleLinks, directPath, segments)
        if (trunks.length || fanout.length) visibleLinks = visibleLinks.concat(trunks, fanout)
        if (this.fieldHoveredLinkID && !visibleLinks.some(link => link.id === this.fieldHoveredLinkID && this.linkDisplayOpacity(link) > 0)) this.fieldHoveredLinkID = undefined
        if (this.updateInfrastructureTrafficRoutes(visibleLinks) === false) return
        const originals = this.edgeInspection ? visibleLinks.filter(link => this.traceableOriginal(link)) : []
        const traceIDs = new Set(originals.map(link => link.id))
        const avoidFieldIcons = this.objectFieldPlan && !this.relationshipExplorer && this.nodeTagActive.toLowerCase() !== 'kubernetes'
            ? this.fieldRoutingScene : undefined
        const paintedTerminals = this.fieldLabelGeometry?.nodes === this.d3nodes ? this.fieldLabelGeometry.terminals : undefined
        const hybrid = !!avoidFieldIcons && topologyRepresentativeDirectFirstEnabled(true, process.env.NODE_ENV === 'development', window.location.search)
        const inspection = this.edgeInspection
        const naturalLink = (link: Link) => hybrid && !segments.has(link.id) && !aligned?.has(link.id) && !link.data?.__fieldBundle
            && !(inspection?.displayedIDs && (link.id === inspection.link.id || inspection.displayedIDs.has(link.id)))
        const naturalParticipant = (link: Link) => naturalLink(link) && !isExpiredLLDPLink(link)
            && (link.data?.__relationSummary || link.tags.some(tag => this.linkTagStates.get(tag) === LinkTagState.Visible
                || this.linkTagStates.get(tag) === LinkTagState.EventBased))
        const commonRequests: Array<ReturnType<Topology['fieldRouteRequest']>> = []
        if (hybrid) for (const link of visibleLinks) {
            if (!naturalParticipant(link)) continue
            const source = this.d3nodes.get(link.source.id), target = this.d3nodes.get(link.target.id)
            if (!source || !target || source === target) continue
            commonRequests.push(this.fieldRouteRequest({ ...summaryEndpoint(source), id: source.data.id },
                { ...summaryEndpoint(target), id: target.data.id }, link, undefined, true, true))
        }
        const commonPaths = avoidFieldIcons?.planCommonAnchors(commonRequests)
        const protectedPaths = new Map<string, string>()
        const routingEndpoints = (link: Link) => {
            const endpoints = new Set([link.source.id, link.target.id, this.linkOriginalSourceID(link), this.linkOriginalTargetID(link)])
            for (const id of link.data?.__summaryOriginalIDs || []) {
                const original = this.collectedRelations.get(id)
                if (original) { endpoints.add(original.source.id); endpoints.add(original.target.id) }
            }
            return endpoints
        }
        const linkPath = (link: Link) => {
            if (link.id === this.expandedEdgeBundle?.trunk.id) return this.expandedEdgeBundle.path
            const branch = this.expandedEdgeBundle?.branches.get(link.id)
            if (branch) return branch.path
            const cached = protectedPaths.get(link.id)
            if (cached !== undefined) return cached
            const segment = segments.get(link.id)
            const natural = naturalLink(link)
            const stableInspection = hybrid && !segment && !aligned?.has(link.id)
                && inspection?.displayedIDs && (link.id === inspection.link.id || inspection.displayedIDs.has(link.id))
            const incumbent = natural || stableInspection ? commonPaths?.get(link.id) ?? wrapperLink(link, 55, true, natural)
                : segment?.path ?? aligned?.get(link.id) ?? directPath(link)
            if (!incumbent || (!this.objectFieldPlan && !this.relationshipExplorer)) return incumbent
            let path = natural ? incumbent : stableInspection ? topologyLabelSafeCurve(incumbent,
                this.reservedFieldTerminal(link.source.id), this.reservedFieldTerminal(link.target.id), 7)
                : this.labelSafeFieldPath(incumbent, link.source.id, link.target.id, segment?.trim)
            if (!natural && avoidFieldIcons && this.linkDisplayOpacity(link) > 0
                && !segment && !link.data?.__fieldBundle) {
                const endpoints = routingEndpoints(link)
                path = avoidFieldIcons.avoidNodeInk(path, endpoints, link.state)
                path = avoidFieldIcons.avoidObjectInk(path, endpoints, link.state, stableInspection ? undefined : paintedTerminals,
                    !!link.data?.__relationSummary && !aligned?.has(link.id))
            }
            protectedPaths.set(link.id, path)
            return path
        }
        const inspected = this.relationshipExplorer ? undefined : this.edgeInspection?.link
        const bundle = inspected && this.prepareExpandedEdgeBundle(inspected, linkPath(inspected) || '', originals,
            wrapperLink(inspected, 55, true) || '', () => {
                const occupied: { source: number[]; target: number[] } = { source: [], target: [] }
                const route = topologyCurveControlPoints(linkPath(inspected) || '')
                const joins = { source: route[0], target: route[route.length - 1] }
                for (const link of visibleLinks) {
                    if (link.id === inspected.id || !link.data?.__edgeInspection || this.linkDisplayOpacity(link) <= 0) continue
                    for (const side of ['source', 'target'] as const) {
                        const id = inspected[side].id, join = joins[side]
                        if (!join || link.source.id !== id && link.target.id !== id) continue
                        const points = topologyCurveControlPoints(linkPath(link) || '')
                        const point = link.source.id === id ? points[0] : points[points.length - 1]
                        if (point && Math.abs(join.y - point.y) < 1) occupied[side].push(point.x)
                    }
                }
                return occupied
            })
        this.expandedEdgeBundle = bundle
        const validationLinks = visibleLinks
        if (bundle) {
            // Original links are still used for validation and S1. Only their
            // drawing is replaced; the representative keeps its usual ID.
            visibleLinks = visibleLinks.filter(link => link.id !== bundle.trunk.id && !traceIDs.has(link.id))
                .concat(bundle.trunk, [...bundle.branches.values()].map(item => item.link))
        } else if (inspected && originals.some(link => this.isContainerProxyLink(link))) {
            // A projected scope with no usable group boundary still has a
            // representative. Keep it in place instead of spraying originals.
            visibleLinks = visibleLinks.filter(link => link.id !== inspected.id && !traceIDs.has(link.id)).concat(inspected)
        }
        const traceAction = (link: Link) => bundle ? bundle.branches.has(link.id) : traceIDs.has(link.id)
        const bundleRole = (link: Link) => {
            if (link.id === bundle?.trunk.id) return 'trunk'
            const stroke = bundle?.branches.get(link.id)
            return stroke?.shared ? 'shared' : stroke?.branch.side ?? null
        }
        const joinedSides = new Set(bundle && [...bundle.branches.values()].map(({ branch }) => branch.side))
        const separationBases = new Map<string, string>()
        const canSeparate = (link: Link) => (!!link.data?.__edgeInspection || !bundle && traceAction(link))
            && !segments.has(link.id) && !link.data?.__fieldBundle && !aligned?.has(link.id)
        const separated = avoidFieldIcons && this.separateFieldRelationships(avoidFieldIcons, visibleLinks,
            link => canSeparate(link) || naturalParticipant(link), link => {
            const branch = bundle?.branches.get(link.id)
            if (branch) return { id: link.id, path: branch.path, badge: false, eligible: false, endpoints: routingEndpoints(link) }
            if (naturalLink(link)) {
                const path = linkPath(link), badge = !!link.data?.__edgeInspection
                if (!path) return
                separationBases.set(link.id, path)
                return { id: link.id, path, badge, curved: true, eligible: badge, simplify: !bundle,
                    ingress: badge ? this.collapsedGroupIngressEnd(link, this.d3nodes.get(link.source.id)?.y, this.d3nodes.get(link.target.id)?.y) : undefined,
                    endpoints: routingEndpoints(link) }
            }
            const segment = segments.get(link.id)
            const shared = !!segment || !!link.data?.__fieldBundle || !!aligned?.has(link.id)
            const path = link.id === bundle?.trunk.id ? bundle.path
                : segment?.path ?? aligned?.get(link.id) ?? wrapperLink(link, 55, true)
            if (!path) return
            const endpoints = routingEndpoints(link)
            const canonical = shared ? path : avoidFieldIcons.avoidNodeInk(path, endpoints, link.state, true)
            const badge = !!link.data?.__edgeInspection
            // A caption-adapted terminal follows the existing live port path.
            const eligible = canSeparate(link) && canonical === path
                && avoidFieldIcons.canSeparatePorts(path, link.source.id, link.target.id)
            if (eligible) separationBases.set(link.id, canonical)
            return { id: link.id, path: canonical, badge, eligible, endpoints }
        }, link => naturalLink(link) ? naturalParticipant(link) && !this.fieldSummarizedLinkIDs.has(link.id) : this.linkDisplayOpacity(link) > 0)
        const routedLinkPath = (link: Link) => {
            const baseline = linkPath(link)
            return baseline === separationBases.get(link.id) && separated ? separated.get(link.id) ?? baseline : baseline
        }
        // Field layout commits immediately. A zero-duration D3 transition still
        // queues a timer and leaves the previous path in place until its tick.
        const duration = this.geometryDuration()
        const applyLinkPath = (paths: Selection<SVGPathElement, Link, SVGGraphicsElement, {}>) => {
            if (duration === 0 && this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.objectFieldPlan) paths.attr('d', routedLinkPath)
            else paths.transition('link-geometry').duration(duration).attr('d', routedLinkPath)
        }
        const transitMask = this.renderRelationTransitMasks(visibleLinks, routedLinkPath)

        const linkOverlayClass = (d: Link) => new Array<string>().concat("link-overlay",
            d.state.selected ? "link-overlay-selected" : "").join(" ")

        var linkOverlay = this.gLinkOverlays.selectAll<SVGPathElement, Link>('path.link-overlay')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)
        var linkOverlayEnter = linkOverlay.enter()
            .append('path')
            .attr("id", (d: Link) => "link-overlay-" + d.id)
            .attr("class", linkOverlayClass)
            .attr('d', routedLinkPath)
            .style("opacity", 0)
        linkOverlay.exit().remove()

        linkOverlay = linkOverlay.merge(linkOverlayEnter).attr('class', linkOverlayClass)

        linkOverlay
            .attr('mask', transitMask)
            .attr('data-edge-trace', (d: Link) => traceAction(d) ? '' : null)
            .attr('data-expanded-bundle', bundleRole)
            .style("opacity", (d: Link) => {
                const displayOpacity = this.linkDisplayOpacity(d)
                if (displayOpacity === 0) {
                    return 0
                }
                return d.state.selected || this.isLinkNodeSelected(d) || this.isActiveContainerMiniLink(d) ? 1 : 0
            })
            .call(applyLinkPath)

        var link = this.gLinks.selectAll<SVGPathElement, Link>('path.link')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)

        var linkEnter = link.enter()
            .append('path')
            .attr("id", (d: Link) => "link-" + d.id)
            .attr("class", "link")
            .attr('d', routedLinkPath)
            .style("opacity", 0)
        linkEnter.append('title')
        link.exit().remove()

        link = link.merge(linkEnter)
        link.select('title').text((d: Link) => this.expandedBranchName(d) || this.linkTrafficTooltip(d))
        link
            .attr('mask', transitMask)
            .attr("class", (d: Link) => isVisible(d) ? this.linkClass(d) : 'link')
            .attr('data-relationship-id', (d: Link) => d.id)
            .attr('data-edge-trace', (d: Link) => traceAction(d) ? '' : null)
            .attr('data-expanded-bundle', bundleRole)
            .attr('data-bundle-endpoint', (d: Link) => {
                const stroke = bundle?.branches.get(d.id)
                return stroke?.shared ? null : stroke?.branch.nodeID ?? null
            })
            .attr('data-summary-member-ids', (d: Link) => d.data?.__relationSummary ? JSON.stringify(d.data.__summaryMemberIDs) : null)
            .attr('data-summary-original-ids', (d: Link) => d.data?.__relationSummary ? JSON.stringify(d.data.__summaryOriginalIDs) : null)
            .attr('data-switch-bundle', (d: Link) => segments.get(d.id)?.bundleID ?? null)
            .style('marker-start', (d: Link) => segments.get(d.id)?.trim === 'start' || bundleRole(d) === 'target' || bundleRole(d) === 'shared'
                || bundleRole(d) === 'trunk' && joinedSides.has('source') ? 'none' : null)
            .style('marker-end', (d: Link) => segments.get(d.id)?.trim === 'end' || bundleRole(d) === 'source' || bundleRole(d) === 'shared'
                || bundleRole(d) === 'trunk' && joinedSides.has('target') ? 'none' : null)
            .attr('aria-hidden', (d: Link) => this.linkDisplayOpacity(d) <= 0 ? 'true' : null)
            .attr('data-source-id', (d: Link) => bundleRole(d) || d.data?.__fieldBundle?.groupName ? null : this.linkOriginalSourceID(d))
            .attr('data-target-id', (d: Link) => bundleRole(d) || d.data?.__fieldBundle?.groupName ? null : this.linkOriginalTargetID(d))
            .attr('data-visible-source-id', (d: Link) => d.source.id)
            .attr('data-visible-target-id', (d: Link) => d.target.id)
            .attr('data-storage-binding', (d: Link) => d.data?.KubernetesStorageBindingLink ? 'true' : null)
            .style("opacity", (d: Link) => this.linkDisplayOpacity(d))
            // Selection only changes opacity. Keep its default interrupt from
            // cancelling the endpoint animation halfway through an expansion.
            .call(applyLinkPath)

        const linkLabelClass = (d: Link) => new Array<string>().concat("link-label",
            this.renderedLinkAttrs(d).classes,
            d.data?.__relationSummary ? 'link-label-summary' : '',
            this.isLinkNodeSelected(d) ? "link-label-priority" : "").join(" ")

        // In the field, focus reveals one measured rate/property at a time.
        // Route relation counts remain in the title, never a fake bandwidth sum.
        const branchLabelSlots = this.objectFieldPlan ? new Map() : this.infrastructureTrafficLabelSlots(visibleLinks)
        const linkLabelPosition = (d: Link) => {
            if (d.data?.__relationSummary || segments.has(d.id) || aligned?.has(d.id)) {
                const geometry = document.createElementNS('http://www.w3.org/2000/svg', 'path')
                geometry.setAttribute('d', routedLinkPath(d) || '')
                const middle = geometry.getPointAtLength(geometry.getTotalLength() / 2)
                return { x: middle.x, y: middle.y }
            }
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
            .data(visibleLinks.filter((d: Link) => shouldDrawLink(d) && (this.renderedLinkAttrs(d).label || branchLabelSlots.get(d.id)?.text)
                && (!this.objectFieldPlan || this.linkLabelOpacity(d) > 0
                    || infrastructureInteraction && this.linkDisplayOpacity(d) > 0 && this.hasInlineLinkLabel(d))
                && !branchLabelSlots.get(d.id)?.hidden), (d: Link) => d.id)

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
            .on('mouseleave.edge-hover', (d: Link) => {
                if (infrastructureInteraction && !(event.relatedTarget instanceof Element
                    && event.relatedTarget.parentElement === wrapsLayer)) this.setFieldEdgeHover(d, false)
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
        if (this.nodeTagActive.toLowerCase() !== 'kubernetes' || this.objectFieldPlan) {
            const cards = Array.from(this.d3nodes.values())
                .filter(node => node.data.type !== WrapperType.Hidden && node.data.wrapped !== this.root)
                .map(node => ({ id: node.data.id, ...this.topologyEdgeBounds(node) }))
            // Selection can reveal a transparent label without rebuilding the
            // tree. Reserve its space now so that highlighting stays safe too.
            const separated = separateTrafficLabels(labelBounds
                .filter(({ link }) => !this.objectFieldPlan || this.linkLabelOpacity(link) > 0)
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

        var linkWrap = this.gLinkWraps.selectAll<SVGPathElement, Link>('path.link-wrap')
            .interrupt().interrupt('link-geometry')
            .data(visibleLinks, (d: Link) => d.id)
        linkWrap.exit().remove()
        let hoveredCompactLink: Link | undefined
        const compactHitLink = (fallback: Link): Link => {
            if (this.objectFieldPlan || !this.infrastructureTrafficRoutes.size && !this.infrastructureCompactPlan?.wrappedVMs) return fallback
            const point = mouse(this.g.node())
            const candidates = visibleLinks.filter(link => isVisible(link) && shouldDrawLink(link))
                .map(link => ({ id: link.id, route: (this.infrastructureTrafficRoutes.get(`relation:${link.id}`) || this.infrastructureCompactPlan?.routes.get(`relation:${link.id}`))! })).filter(item => !!item.route)
            const id = nearestCompactEdge(candidates, { x: point[0], y: point[1] })
            return visibleLinks.find(link => link.id === id) || fallback
        }
        var linkWrapEnter = linkWrap.enter()
            .append('path')
            .attr("class", "link-wrap")
            .attr('d', routedLinkPath)
        linkWrapEnter.append('title')
        const summaryAction = (link: Link) => !!link.data?.__relationSummary && this.linkHitPointerEvents(link) !== 'none'
        const inspectable = (link: Link) => !!link.data?.__edgeInspection && summaryAction(link)
        const manualAction = (link: Link) => this.nodeTagActive.toLowerCase() !== 'kubernetes' && !this.relationshipExplorer
            && !link.data?.__relationSummary && this.linkHitPointerEvents(link) !== 'none'
            && String(link.data?.RelationType).toLowerCase() === 'manual' && this.edgeOriginalIDs(link).length === 1
        const expandedAction = (link: Link) => traceAction(link) || link.id === bundle?.trunk.id
        const primaryAction = (link: Link) => {
            const role = bundleRole(link)
            return topologyEdgePrimaryAction(!!link.data?.__relationSummary,
                role === 'trunk' || role === 'shared' ? role : traceAction(link) ? 'branch' : undefined,
                bundle?.branches.get(link.id)?.branch.originalIDs.length ?? 1)
        }
        const canActivate = (link: Link) => infrastructureInteraction
            ? this.linkHitPointerEvents(link) !== 'none' : summaryAction(link)
        const edgeTitle = (link: Link) => {
            if (!infrastructureInteraction) return this.linkTrafficTooltip(link)
            const branch = this.expandedBranchName(link)
            if (branch) return branch
            if (primaryAction(link) === 'summary') {
                return `${this.edgeControlName(link)} · 관계 요약`
            }
            return this.linkTrafficTooltip(link)
        }
        const activate = (link: Link) => {
            if (!infrastructureInteraction) {
                if (summaryAction(link)) this.openRelationshipSummary(link)
                else this.linkClicked(link)
                return
            }
            const action = primaryAction(link)
            if (action === 'summary') this.openEdgeDetails(link)
            else {
                if (this.edgeDetails) {
                    this.edgeDetails = undefined
                    this.scheduleEdgeControls()
                }
                if (action === 'original') this.selectExpandedEdgeTrace(link)
                else this.linkClicked(link)
            }
        }
        linkWrap = linkWrap.merge(linkWrapEnter)
            .attr('id', (d: Link) => traceAction(d) ? 'trace-wrap-' + d.id : null)
            .attr('data-summary-id', (d: Link) => d.data?.__relationSummary ? d.id : null)
            .attr('data-edge-inspector', (d: Link) => inspectable(d) && d.id !== bundle?.trunk.id ? 'true' : null)
            .attr('data-edge-trace', (d: Link) => expandedAction(d) ? '' : null)
            .attr('data-expanded-bundle', bundleRole)
            .attr('aria-hidden', (d: Link) => canActivate(d) ? null : 'true')
            .attr('role', (d: Link) => canActivate(d) ? 'button' : null)
            .attr('tabindex', (d: Link) => canActivate(d) ? 0 : null)
            .attr('aria-pressed', null)
            .attr('aria-label', (d: Link) => canActivate(d) ? edgeTitle(d) : null)
        linkWrap.select('title').text(edgeTitle)
        const hover = (focused?: Link) => {
            const prior = hoveredCompactLink ?? visibleLinks.find(link => link.id === this.fieldHoveredLinkID)
            if (prior?.id === focused?.id && this.fieldHoveredLinkID === focused?.id) return
            if (prior) this.setFieldEdgeHover(prior, false)
            hoveredCompactLink = focused
            if (focused) this.setFieldEdgeHover(focused, true)
            const traceID = focused && expandedAction(focused) ? focused.id : undefined
            if (this.traceHoveredID !== traceID) {
                this.traceHoveredID = traceID
                this.paintExpandedEdgeTrace()
            }
        }
        linkWrap
            .on("click", (d: Link) => {
                event.stopPropagation()
                const link = infrastructureInteraction && event.detail !== 0 ? this.nearestEdgeHit(event) : compactHitLink(d)
                if (link && this.linkHitPointerEvents(link) !== 'none') activate(link)
            })
            .on('contextmenu.edge-details', (d: Link) => {
                const link = infrastructureInteraction ? this.nearestEdgeHit(event) : d
                if (!link) return
                if (bundle?.branches.has(link.id)) {
                    event.preventDefault(); event.stopPropagation()
                    this.inspectEdgeOriginals(link, bundle.trunk.id)
                    return
                }
                if (!inspectable(link) && !manualAction(link) && !(infrastructureInteraction && summaryAction(link))) return
                event.preventDefault(); event.stopPropagation()
                this.openEdgeDetails(link, undefined, true)
            })
            .on("keydown.summary", (d: Link) => {
                if (bundle?.branches.has(d.id) && event.shiftKey && ['Enter', 'F10'].includes(event.key)) {
                    event.preventDefault(); event.stopPropagation()
                    if (!event.repeat) this.inspectEdgeOriginals(d, bundle.trunk.id)
                    return
                }
                if (infrastructureInteraction && (summaryAction(d) || manualAction(d))) this.onEdgeDetailsKey(d, event)
                if (event.defaultPrevented || !canActivate(d) || !['Enter', ' '].includes(event.key)) return
                event.preventDefault(); event.stopPropagation()
                if (!event.repeat) activate(d)
            })
            .on('focus.trace', (d: Link) => {
                if (!expandedAction(d) || !event.currentTarget.matches(':focus-visible')) return
                this.traceFocusedID = d.id
                this.paintExpandedEdgeTrace()
            })
            .on('blur.trace', (d: Link) => {
                if (this.traceFocusedID !== d.id) return
                this.traceFocusedID = undefined
                this.paintExpandedEdgeTrace()
            })
            .on('mousemove.trace', () => {
                if (!infrastructureInteraction) return
                const focused = this.nearestEdgeHit(event)
                hover(focused)
                const title = (event.currentTarget as SVGPathElement).querySelector('title')
                const text = focused ? edgeTitle(focused) : '겹친 관계 · 경로가 분리되는 곳에서 선택'
                if (title && title.textContent !== text) title.textContent = text
            })
            .on("mouseover", (d: Link) => {
                if (infrastructureInteraction) {
                    hover(this.nearestEdgeHit(event))
                    return
                }
                const focused = compactHitLink(d)
                hoveredCompactLink = focused
                if (this.objectFieldPlan && isVisible(focused)) this.setFieldEdgeHover(focused, true)
                if (isVisible(focused)) select("#link-overlay-" + focused.id).style("opacity", 1)
            })
            .on("mouseout", (d: Link) => {
                if (infrastructureInteraction) {
                    const related = event.relatedTarget
                    if (related instanceof Element && (related.parentElement === wrapsLayer
                        || related.closest('g.link-label')?.id === 'link-label-' + this.fieldHoveredLinkID)) return
                    hover()
                    return
                }
                const focused = hoveredCompactLink || d
                hoveredCompactLink = undefined
                if (this.objectFieldPlan) this.setFieldEdgeHover(focused, false)
                if (!focused.source.state.selected && !focused.target.state.selected) {
                    select("#link-overlay-" + focused.id)
                        .style("opacity", (link: Link) => link.state.selected ? 1 : 0)
                }
            })
        linkWrap
            .style("pointer-events", (d: Link) => this.linkHitPointerEvents(d))
            .call(applyLinkPath)
        linkWrap.filter((d: Link) => !!d.data?.__fieldBundle?.trunk).raise()
        linkWrap.filter((d: Link) => traceAction(d)).raise()
        this.syncExpandedEdgeTracePressed()
        this.paintExpandedEdgeTrace()

        const highlighted = inspected && this.linkDisplayOpacity(inspected) > 0 ? inspected : undefined
        const isInspectedEndpoint = (id: string) => id === highlighted?.source.id || id === highlighted?.target.id
        this.gNodes.selectAll<SVGGElement, D3Node>('g.node-field-open')
            .classed('is-inspected-relation-endpoint', node => isInspectedEndpoint(node.data.id))
        this.gGroupRegions.selectAll('path.topology-object-enclosure')
            .classed('is-inspected-relation-endpoint', (region: TopologyGroupRegion) => isInspectedEndpoint(region.id))
        this.syncContainerMiniCardActiveClass()
        this.syncCollapsedGroupCounts()
        // Selection stays in front of ordinary crossing edges, while cards
        // and transparent hit paths retain their existing interaction layers.
        this.gLinks.selectAll('path.is-connection-selected').raise()
        this.updateEdgeControlLinks?.(inspected ? validationLinks.concat(inspected) : visibleLinks)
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
            this.refreshLiveTopology()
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
            // Mouse release can also complete a double-click that just opened a branch.
            this.refreshLiveTopology()
        })
    }

    refreshLiveTopology() {
        // WebSocket changes can keep accumulating while the existing scene
        // finishes its short, user-initiated branch transition.
        if (this.stopBranchMotion) this.branchRefreshPending = true
        else this.renderTree()
    }

    private finishBranchMotion() {
        this.stopBranchMotion = undefined
        if (this.objectFieldPlan || this.relationshipExplorer) this.scheduleFieldLabelGeometry()
        if (!this.branchRefreshPending) return
        this.branchRefreshPending = false
        this.renderTree()
    }

    renderTree() {
        if (this.startup?.loading && this.topologySyncInProgress) return
        if (this.startup) this.reactRoots.setStaged(this.startup.loading)
        if (this.startup?.loading) this.startup.invalidate()
        // Keep receiving data during every pan/zoom, but paint the latest
        // scene once on release instead of rebuilding it beneath the gesture.
        if (this.deferProblemViewportRender()) return
        if (this.relationshipExplorer?.anchorID && !this.nodes.has(this.relationshipExplorer.anchorID)) {
            this.closeRelationshipExplorer(); return
        }
        if (this.relationshipExplorer) {
            const view = this.relationshipExplorer, kubernetes = this.nodeTagActive.toLowerCase() === 'kubernetes'
            if (view.summary) {
                this.relationshipNeighborhood = topologySummaryNeighborhood(view.summary.originalIDs, this.collectedRelations, this.nodes, kubernetes)
            } else if (view.anchorID) {
                if (!this.relationGraphCache) this.relationGraphCache = new TopologyRelationGraph(this.nodes, this.collectedRelations.values())
                this.relationshipNeighborhood = this.relationGraphCache.neighborhood(view.anchorID, view.hops, view.types, view.limit, Date.now(), kubernetes ? 'kubernetes' : 'infrastructure')
            }
            if (view.relationID && !this.relationshipNeighborhood?.linkIDs.has(view.relationID)) view.relationID = undefined
        }
        this.infrastructureGeometry?.beginFrame()
        // Preflight against a new hierarchy, keeping the last committed SVG
        // and its matching endpoints interactive until both worker passes are
        // ready. Never paint new cards with routes from an older scene.
        const presentation = {
            d3nodes: this.d3nodes, groups: new Map(this.groups), nodeGroup: new Map(this.nodeGroup),
            infrastructureCompactPlan: this.infrastructureCompactPlan,
            objectFieldPlan: this.objectFieldPlan,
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
        const fieldLayout = this.usesObjectFieldLayout()
        const layoutKey = fieldLayout ? '' : this.infrastructureSceneLayoutKey(root)
        const retainedLayout = layoutKey && this.infrastructureSceneLayout?.key === layoutKey
            ? this.infrastructureSceneLayout.positions : undefined
        if (retainedLayout) {
            root.each(node => { const point = retainedLayout.get(node.data.id)!
                node.x = point.x; node.y = point.y })
        } else {
            this.tree(root)
            if (!fieldLayout) {
                this.separateTopologyLanes(root)
                // Full-view VM centering assumes complete ownership subtrees. In a
                // filtered neighborhood a NIC and its VM can be peers. Keep their
                // disjoint flextree slots rather than centering a VM over that NIC.
                if (!this.relationshipExplorer) this.compactVmLayerLayout(root)
                this.compactHostSubtreeLayout(root)
                this.layoutKubernetesNamespaces(root)
                this.separateTopologyBranches(root)
            }
        }

        // update d3nodes cache
        this.d3nodes = new Map<string, D3Node>()
        root.each(node => {
            this.d3nodes.set(node.data.id, node)
        })

        if (fieldLayout) {
            this.infrastructureCompactPlan = undefined
            this.infrastructureCompactKey = ''
            this.infrastructureCompactVMKey = ''
            this.infrastructureSceneLayout = undefined
            this.layoutSwitchPortsByConnection(root)
            this.layoutObjectField(root)
        } else {
            this.objectFieldPlan = undefined
            if (!retainedLayout) {
                if (this.applyInfrastructureCompactLayout(root) === false) { retainPresentation(); return }
                // Retain the base positions; connection sorting below may move
                // switch ports as automatic/manual mappings actually change.
                this.infrastructureSceneLayout = layoutKey ? { key: layoutKey,
                    positions: new Map((root.descendants() as D3Node[]).map(node => [node.data.id, { x: node.x, y: node.y }])) } : undefined
            }
            this.layoutSwitchPortsByConnection(root)
        }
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
        const branchGroup = this.branchMotionGroup
        const beforeBranch = branchGroup && this.branchViewportAnchor && !presentationChange
            ? captureBranchPaint(this.g.node() as SVGGElement, (this.svg.node() as any).__zoom || zoomIdentity, branchGroup) : undefined
        this.stopBranchMotion?.(!beforeBranch)
        this.stopBranchMotion = undefined
        this.branchMotionGroup = undefined
        this.branchRefreshPending = false
        if (this.branchViewportAnchor || presentationChange) this.infrastructureLayoutTransition = true
        this.g.classed('is-infrastructure-scene', this.nodeTagActive.toLowerCase() !== 'kubernetes')
        this.g.classed('is-relationship-explorer', !!this.relationshipExplorer)
        this.svg.classed('has-infrastructure-relation-accent', this.nodeTagActive.toLowerCase() !== 'kubernetes'
            && !this.relationshipExplorer)
        this.g.classed('is-kubernetes-scene', this.nodeTagActive.toLowerCase() === 'kubernetes')
        this.g.classed('is-object-field-overview', this.currentZoom() <= 0.38)
        this.g.classed('is-object-field-distant', this.currentZoom() < 0.22)
        this.g.classed('is-object-field-detail', this.currentZoom() >= 0.65)
        this.g.classed('is-infrastructure-overview', !!this.objectFieldPlan
            && this.nodeTagActive.toLowerCase() !== 'kubernetes' && this.currentZoom() < topologyInfrastructureOverviewScale)
        this.g.style('--topology-field-scale', String(this.currentZoom()))
        this.applyRelationshipSelectionRestore()
        this.updateTopologyEdgeMarkers(this.currentZoom())
        this.renderLevels()
        this.renderNodes(root, false, resourceMetricsIndex, !!beforeBranch)
        this.renderGroups()
        if (this.fieldLabelGeometry) this.carryFieldLabelGeometry()
        this.renderLinks()
        this.renderHieraLinks(root)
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
        if (beforeBranch && branchGroup) this.stopBranchMotion = animateBranchPaint(this.g.node() as SVGGElement, beforeBranch,
            (this.svg.node() as any).__zoom || zoomIdentity, branchGroup, !!this.d3nodes.get(branchGroup)?.data.wrapped.state.expanded,
            this.viewSize(), element => this.unmountNodeContent(element), this.reactRoots.whenIdle(), () => this.finishBranchMotion())
        this.refreshTopologyNodeFocus()
        this.applyTopologyNodeFocus()
        this.syncTopologyRelationEmphasis()

        this.finishRelationshipSelectionRestore()
        this.syncResourceData()
        this.hoverPreview?.validate(id => this.d3nodes.has(id))
        this.invalidated = false
        this.structureFocusListeners.forEach(listener => listener())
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
            if (relation && (info || explorer.summary)) infos.push({ id, source: this.displayedNodeName(relation.source as Node), target: this.displayedNodeName(relation.target as Node),
                relation: String(relation.data?.RelationType || '유형 미확인'), label: info?.label || '미분류 수집 관계',
                evidence: info?.evidence || '수집된 원본 관계', directed: info?.directed
                    ?? (typeof relation.data?.Directed === 'boolean' ? relation.data.Directed : undefined),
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
                {typeof window.ResizeObserver !== 'function' && <ResizeObserver onResize={rect => this.onResize(rect)} />}
                <TopologyStartup ref={startup => { this.startup = startup || undefined }} onReady={() => {
                    this.reactRoots.setStaged(false); this.forceUpdate()
                }} />
                <TopologyHoverPreview ref={preview => { this.hoverPreview = preview || undefined }}
                    getIdentityPreview={() => this.identityPreview}
                    motion={this.usesLevelSpotlight()}
                    getZoom={() => this.currentZoom()} onInspect={id => {
                        const node = this.d3nodes.get(id)
                        if (node) this.nodeClicked(node)
                    }} />
                <TopologyHoverPreview ref={preview => { this.identityPreview = preview || undefined }} identity getZoom={() => this.currentZoom()}
                    quickViewBounds={() => this.hoverPreview?.quickViewBounds()} />
                {explorer && neighborhood && <RelationshipExplorerControls
                    kubernetes={this.nodeTagActive.toLowerCase() === 'kubernetes'} labels={relationshipLabels(this.nodeTagActive.toLowerCase() === 'kubernetes')}
                    name={explorer.summary?.name || this.displayedNodeName(this.nodes.get(explorer.anchorID!)!)} hops={explorer.hops} types={explorer.types}
                    summaryCount={explorer.summary?.representedCount}
                    derivedSummary={explorer.summary?.derived}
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
