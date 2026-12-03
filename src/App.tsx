import { topologyJSONRequest } from './api/topologyJSONRequest'
import type { TopologyCanvasPattern } from './design-system/TopologyTokens'
import { TopologyMessageQueue } from './TopologyMessageQueue'
import { TopologySearchEntry, topologySearchEntry, createTopologySearchIndex, normalizeTopologySearch } from './TopologySearch'
import { MoldNetworkViewControl } from './MoldNetworkViewControl'
import { InfrastructureVMLayoutControl } from './InfrastructureVMLayoutControl'
import { TopologyToolbarButton } from './TopologyToolbarButton'
import { TopologyDetailResizeHandle } from './TopologyDetailResizeHandle'
import './TopologyDetailDock.css'
import { InfrastructureVMLayoutMode } from './InfrastructureCompactLayout'
import { topologySpaceComparisonEnabled, topologyStructureComparisonEnabled } from './TopologyStructureCompare'
import type { SwitchPortGridColumns } from './TopologyStructureCompare'
import { topologySwitchBundleComparisonEnabled } from './TopologySwitchBundles'
import type { StaggeredGroupResult } from './TopologyStaggeredGroups'
import './TopologyStaggeredGroups.css'
import { getMoldNetworkIndex, moldVMNetworks, matchMoldNIC, MoldNICNetwork } from './MoldTopologyNetworks'
import { getMoldNetworks } from './RelatedServicesAPI'
import { canonicalVMUUID, parseExternalObjectRequest, safeLocalReturn, sameAnalyzerOrigin } from './ExternalObjectNavigation'
import WallObjectNavigation from './WallObjectNavigation'
import './ExternalObjectNavigation.css'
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

import * as React from 'react'
import clsx from 'clsx'
import Websocket from 'react-websocket'
import { coalesceUpdates, CoalescedUpdate } from './CoalescedUpdates'
import { resolveKubernetesPodController } from './KubernetesWorkloadOwnership'
import { subscribeKubernetesPodObservations, clearKubernetesPodObservations } from './KubernetesPodLifecycle'
import { kubernetesStorageBindings } from './KubernetesStorageBindings'
import { isKubernetesTopologyData, isTopologyNodeVisibleInLayer } from './KubernetesInfrastructureEvidence'
import { TopologyPendingEdges } from './TopologyPendingEdges'
import {
  buildManualPortMappingTopologyLinks,
  isManualPortMappingTopologyLink,
  isManualPortMappingTopologyNode,
  manualPortMappingTopologyPortID,
  ManualPortMappingRecord
} from './InfrastructurePortMapping'
import { listManualPortMappings, notifyManualPortMappingsChanged } from './ManualPortMappingAPI'
import NetdiveFAQ from './NetdiveFAQ'
import TopologyZoomControls from './TopologyZoomControls'
import ProblemsPanel from './ProblemsPanel'

import { withStyles } from '@material-ui/core/styles'
import CssBaseline from '@material-ui/core/CssBaseline'
import Drawer from '@material-ui/core/Drawer'
import AppBar from '@material-ui/core/AppBar'
import Toolbar from '@material-ui/core/Toolbar'
import IconButton from '@material-ui/core/IconButton'
import Typography from '@material-ui/core/Typography'
import KeyboardArrowDown from '@material-ui/icons/KeyboardArrowDown'
import RemoveShoppingCartIcon from '@material-ui/icons/RemoveShoppingCart'
import AccessTimeIcon from '@material-ui/icons/AccessTime'
import Divider from '@material-ui/core/Divider'
import Container from '@material-ui/core/Container'
import Paper from '@material-ui/core/Paper'
import { withSnackbar, WithSnackbarProps } from 'notistack'
import { connect } from 'react-redux'
import AccountCircle from '@material-ui/icons/AccountCircle'
import MenuItem from '@material-ui/core/MenuItem'
import ListItemIcon from '@material-ui/core/ListItemIcon'
import Menu from '@material-ui/core/Menu'
import Fab from '@material-ui/core/Fab'
import Badge from '@material-ui/core/Badge'
import ListIcon from '@material-ui/icons/List'
import Autocomplete, { createFilterOptions } from '@material-ui/lab/Autocomplete'
import TextField from '@material-ui/core/TextField'
import Dialog from '@material-ui/core/Dialog'
import DialogTitle from '@material-ui/core/DialogTitle'
import DialogContent from '@material-ui/core/DialogContent'
import DialogActions from '@material-ui/core/DialogActions'
import Button from '@material-ui/core/Button'
import Popover from '@material-ui/core/Popover'
import UnfoldMoreIcon from '@material-ui/icons/UnfoldMore'
import UnfoldLessIcon from '@material-ui/icons/UnfoldLess'
import InfoIcon from '@material-ui/icons/Info'
import LibraryBooksIcon from '@material-ui/icons/LibraryBooks'
import Brightness4Icon from '@material-ui/icons/Brightness4'
import CheckCircleIcon from '@material-ui/icons/CheckCircle'
import ErrorOutlineIcon from '@material-ui/icons/ErrorOutline'
import RefreshIcon from '@material-ui/icons/Refresh'
import AccountTreeIcon from '@material-ui/icons/AccountTree'
import SettingsEthernetIcon from '@material-ui/icons/SettingsEthernet'
import ChevronRightIcon from '@material-ui/icons/ChevronRight'
import CheckIcon from '@material-ui/icons/Check'
import {
  Alert as AntAlert,
  Card as AntCard,
  Button as AntButton,
  Checkbox as AntCheckbox,
  Dropdown as AntDropdown,
  Descriptions as AntDescriptions,
  Input as AntInput,
  Menu as AntMenu,
  Modal as AntModal,
  Popover as AntPopover,
  Radio as AntRadio,
  Select as AntSelect,
  Segmented as AntSegmented,
  Space as AntSpace,
  Statistic as AntStatistic,
  Switch as AntSwitch,
  Tag as AntTag,
  Tooltip,
  notification as antNotification
} from 'antd'
import {
  CloudServerOutlined,
  DesktopOutlined,
  DeploymentUnitOutlined,
  FolderOutlined,
  GlobalOutlined as NetworkGlobalOutlined,
  ForkOutlined,
  AppstoreOutlined,
  ApartmentOutlined,
  CompassOutlined,
  SettingOutlined,
  UpOutlined,
  DownOutlined,
  QuestionCircleOutlined,
  ReadOutlined,
  CommentOutlined,
  BulbOutlined,
  CloseOutlined,
  EllipsisOutlined,
  CheckOutlined,
  StopOutlined,
  ClusterOutlined,
  CopyOutlined,
  EyeOutlined,
  ExclamationCircleOutlined,
  FilterOutlined,
  GlobalOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  NodeIndexOutlined,
  KeyOutlined,
  MinusCircleFilled,
  QuestionCircleFilled,
  ReloadOutlined,
  SearchOutlined,
  SafetyCertificateFilled
} from '@ant-design/icons'

import { styles } from './AppStyles'
import { Topology, Node, NodeAttrs, LinkAttrs, LinkTagState, Link, isTopologyDownNode, topologyNodeStatus, topologyInitialScale } from './Topology'
import {
  infrastructureResourceCategory,
  kubernetesResourceCategory
} from './TopologyResourceClassification'
import {
  isInactiveMoldKubernetesClusterState,
  kubernetesTopologyHasInactiveClusterAncestor
} from './KubernetesTopologyBadgeAggregation'
import { isCurrentKubernetesPod, isKubernetesPod } from './KubernetesPodLifecycle'
import AutoCompleteInput from './AutoComplete'
import {
  AppState,
  selectElement, unselectElement, restoreSelection,
  bumpRevision,
  session, closeSession
} from './Store'
import { withRouter } from 'react-router-dom'
import SelectionPanel from './SelectionPanel'
import { appendSelectionHistoryAt, nextSelectionTarget, previousSelectionTarget, SelectionHistoryItem } from './SelectionHistory'
import { Configuration } from './api/configuration'
import * as api from './api/api'
import { StatusApi, APIInfoApi, ConfigApi } from './api'
import Tools from './Tools'
import CaptureButton from './ActionButtons/Capture'
import VMConsoleButton from './ActionButtons/VMConsole'
import CapturePanel from './DataPanels/Capture'
import CaptureStatusPanel, { SimpleCaptureSession } from './DataPanels/CaptureStatus'
import FlowPanel from './DataPanels/Flow'
import { DetailSection, DetailStatusIndicator, DetailPanelHeader, DetailInlineSectionHeader } from './DataPanels/common/DetailComponents'
import DetailTable from './DataPanels/common/DetailTable'
import TimetravelPanel from './TimetravelPanel'

import LanguageToggle from './LanguageToggle'

import './App.css'
import ConfigReducer, { Filter } from './Config'
import { fetchVmNameMap } from "./api";
import { authenticatedRequestOptions } from './api/authentication'

import { translate } from "./Config"
import EventHistory, { ChangeEvent } from './EventHistory'
import NotificationCenter from './NotificationCenter'
import { notificationText, recordAppNotification } from './NotificationHistory'
import type { AppNotification, NotificationTone } from './NotificationHistory'
import MoldCredentialsPanel from './MoldCredentialsPanel'
import { getMoldCredentialsStatus } from './MoldCredentialsAPI'
import { getMoldIntegrationHealth, moldIntegrationLabel, moldIntegrationNotification, MOLD_INTEGRATION_CHANGED_EVENT } from './MoldIntegrationHealth'
import type { MoldIntegrationHealth } from './MoldIntegrationHealth'
import RelatedServicesMenu from './RelatedServicesMenu'

export let currentLanguage: "en" | "ko" = "ko";

const MOLD_SETUP_DISMISSED_SESSION_KEY = 'netdive-mold-setup-dismissed'

// expose app ouside
declare global {
  interface Window {
    API: any,
    App: any,
    Tools: Tools
    refreshTopology?: () => void;
  }
}
window.API = api
window.Tools = Tools

interface Props extends WithSnackbarProps {
  classes: any
  configURL?: string
  dataURL?: string
  logo?: string

  selectElement: typeof selectElement
  unselectElement: typeof unselectElement
  restoreSelection: typeof restoreSelection
  selection: Array<Node | Link>
  bumpRevision: typeof bumpRevision
  session: session
  closeSession: typeof closeSession
  history: any
}

export interface WSContext {
  GremlinFilter: string | null
  Time: number | null
}

interface AddFilterValue {
  label: string
  gremlinFilter: string
}

const addFilterValue = createFilterOptions<AddFilterValue>();

type NetdiveTheme = "light" | "dark"
type InitialTopologyLayer = "infrastructure" | "kubernetes"
type HelpSection = "menu" | "toolbar" | "topology"
type HelpView = 'guide' | 'faq'
type InfrastructureFocusKey = "networkObjects" | "routers" | "userVMs" | "systemVMs" | "totalNodes"
type InfrastructureViewMode = "all" | "hosts"
type RecentNodeLayerTag = "kubernetes" | "infrastructure"

interface RecentViewedNodeItem {
  id: string
  name: string
  rawType: string
  layerTag: RecentNodeLayerTag
  iconGlyph?: string
  iconHref?: string
  iconTone?: string
}

const KUBERNETES_WORKLOAD_TYPES = new Set<string>(["deployment", "statefulset", "daemonset", "job", "cronjob"])
// Intermediate owner resources remain in tc.nodes for relationship lookup and
// detail navigation, but never become an execution-topology layer.
const KUBERNETES_INTERMEDIATE_RELATION_TYPES = new Set(["replicaset"])
const KUBERNETES_DETAIL_ONLY_TYPES = new Set([
  "service",
  "ingress",
  "endpoints",
  "endpointslice",
  "configmap",
  "secret",
  "serviceaccount",
  "networkpolicy",
  "horizontalpodautoscaler",
  "hpa",
  "poddisruptionbudget",
  "pdb"
])
const RECENT_VIEWED_NODES_STORAGE_KEY = "netdive-recent-viewed-nodes"
const KUBERNETES_MANUALLY_DISABLED_STORAGE_KEY = "netdive-kubernetes-manually-disabled-clusters"
const INITIAL_TOPOLOGY_LAYER_STORAGE_KEY = "netdive-initial-topology-layer"
const TOPOLOGY_DISPLAY_OPTIONS_STORAGE_KEY = "netdive-topology-display-options"
const getSavedNetdiveTheme = (): NetdiveTheme => {
  const savedTheme = localStorage.getItem("netdive-theme")
  return savedTheme === "dark" ? "dark" : "light"
}

const getSavedInitialTopologyLayer = (): InitialTopologyLayer => {
  const savedLayer = localStorage.getItem(INITIAL_TOPOLOGY_LAYER_STORAGE_KEY)
  return savedLayer === "kubernetes" ? "kubernetes" : "infrastructure"
}

const getSavedRecentViewedNodes = (): RecentViewedNodeItem[] => {
  try {
    const raw = localStorage.getItem(RECENT_VIEWED_NODES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item.id === "string" && typeof item.name === "string")
      .slice(0, 10)
  } catch (e) {
    return []
  }
}

const getManuallyDisabledKubernetesClusterIDs = (): Set<string> => {
  try {
    const raw = localStorage.getItem(KUBERNETES_MANUALLY_DISABLED_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return new Set<string>(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string" && id.trim()) : [])
  } catch (e) {
    return new Set<string>()
  }
}

const saveManuallyDisabledKubernetesClusterIDs = (ids: Set<string>) => {
  localStorage.setItem(KUBERNETES_MANUALLY_DISABLED_STORAGE_KEY, JSON.stringify(Array.from(ids)))
}

const getSavedTopologyDisplayOptions = (): TopologyDisplayOptions => {
  try {
    const raw = localStorage.getItem(TOPOLOGY_DISPLAY_OPTIONS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return {
      hideDownNodes: parsed?.hideDownNodes !== false,
      canvasPattern: parsed?.canvasPattern === 'dots' ? 'dots' : 'plain'
    }
  } catch (e) {
    return { hideDownNodes: true, canvasPattern: 'plain' }
  }
}

const saveTopologyDisplayOptions = (options: TopologyDisplayOptions) => {
  localStorage.setItem(TOPOLOGY_DISPLAY_OPTIONS_STORAGE_KEY, JSON.stringify(options))
}

interface State {
  topologySpaceMode: 'current' | 'adaptive-grid' | 'shared-bands'
  switchPortGridColumns?: SwitchPortGridColumns
  topologySwitchBundles: boolean
  staggeredGroups: boolean
  staggeredGroupResult?: StaggeredGroupResult
  externalObjectNavigation?: { state: string; message: string }
  kubernetesObjectNodes: boolean
  infrastructureObjectNodes: boolean
  infrastructureVMLayout: InfrastructureVMLayoutMode
  infrastructureVMLayoutResult?: { wrappedVMs: number; rowCount: number; reason: string }
  moldNetworkFocusID?: string
  moldNetworks?: MoldNICNetwork[]
  vmNameMap?: Record<string, string>
  vmNetworkMap?: Record<string, Array<{ networkName: string, macAddress: string, ipAddress: string }>>
  vmDetailMap?: Record<string, any>
  moldInventory?: any
  managementServers?: any[]
  isContextMenuOn: string
  contextMenuX: number
  contextMenuY: number
  nodeTagStates: Map<string, boolean>
  linkTagStates: Map<string, LinkTagState>
  filters: Array<Filter>
  activeFilter: Filter | null
  suggestions: TopologySearchEntry[]
  anchorEl: Map<string, null | HTMLElement>
  openDrawerMenuGroup: string | null
  isSelectionOpen: boolean
  isTimetravelOpen: boolean
  wsContext: WSContext
  isGremlinPanelOpen: boolean
  isCapturePanelOpen: boolean
  captureSessions: Record<string, SimpleCaptureSession>
  addFilterOpened: boolean
  addFilterValue: AddFilterValue
  isAboutOpen: boolean
  isHelpOpen: boolean
  helpView: HelpView
  helpActiveSection: HelpSection
  appVersion: string
  timeContext: Date | null
  language: "en" | "ko"
  isVMConsoleOpening: boolean
  isLinkTagsCollapsed: boolean
  isLinkTagExamplesOpen: boolean
  isVMConsoleEnabled: boolean
  netdiveTheme: NetdiveTheme
  initialTopologyLayer: InitialTopologyLayer
  isInfrastructurePanelOpen: boolean
  isEventHistoryOpen: boolean
  isProblemsOpen: boolean
  problemContextID?: string
  problemListRevision: number
  infrastructureFocus: InfrastructureFocusKey | ""
  infrastructureViewMode: InfrastructureViewMode
  infrastructureAgentRestartDialogOpen: boolean
  infrastructureAgentRestartLoading: boolean
  infrastructureAgentRestartScope: "all" | "selected"
  infrastructureAgentRestartSelectedHostIDs: string[]
  infrastructureAgentRestartHosts: InfrastructureAgentRestartHost[]
  infrastructureAgentRestartStatus: InfrastructureAgentRestartStatus | null
  infrastructureAgentRestartAuthorized: boolean | null
  isScreenConfigOpen: boolean
  isPreferencesPanelOpen: boolean
  isMoldCredentialsOpen: boolean
  isMoldCredentialsWizardOpen: boolean
  kubernetesClusters: MoldKubernetesCluster[]
  kubernetesSelectedIds: string[]
  kubernetesLoading: boolean
  kubernetesMessage: string
  isKubernetesManagerOpen: boolean
  kubernetesPolicyDialogOpen: boolean
  kubernetesConfirmClusterId: string
  kubernetesStopClusterId: string
  kubernetesTestDialogOpen: boolean
  kubernetesTestClusterId: string
  kubernetesTestLoading: boolean
  kubernetesTestAllLoading: boolean
  kubernetesTestResults: KubernetesCheckResult[]
  kubernetesLastTests: Record<string, KubernetesLastTest>
  kubernetesCopiedClusterId: string
  kubernetesServiceExplorerOpen: boolean
  kubernetesServiceSearch: string
  kubernetesResourceExplorerNodeIDs: string[]
  kubernetesResourceExplorerTitle: string
  moldIntegrationConnected: boolean
  moldIntegrationHealth?: MoldIntegrationHealth
  recentViewedNodes: RecentViewedNodeItem[]
  isRecentViewedNodesCollapsed: boolean
  groupVisibleNodeIDs: Set<string>
  kubernetesProblemsOnly: boolean
  topologyDisplayOptions: TopologyDisplayOptions
  topologyDisplayOptionsOpen: boolean
  isViewSettingsCollapsed: boolean
  selectionHistory: SelectionHistoryItem[]
  selectionHistoryIndex: number
}

interface TopologyDisplayOptions {
  canvasPattern: TopologyCanvasPattern
  hideDownNodes: boolean
}

interface VMConsoleResponse {
  url?: string
}

interface VMConsoleAPIError extends Error {
  status?: number
}

interface MoldKubernetesCluster {
  id: string
  name: string
  accountName?: string
  domainName?: string
  projectName?: string
  state: string
  apiServer: string
  description?: string
  zoneName?: string
  version?: string
  controlNodes?: number
  workerNodes?: number
  cores?: number
  memoryMb?: number
  networkName?: string
  serviceOffering?: string
  ipAddress?: string
  autoscaling?: boolean
  minSize?: number
  maxSize?: number
  created?: string
  collectionEnabled: boolean
  collectionRunning: boolean
}

interface KubernetesCheckResult {
  key: string
  label: string
  ok: boolean
  reason?: string
  message?: string
  pending?: boolean
  waiting?: boolean
}

interface KubernetesLastTest {
  ok: boolean
  checkedAt: string
  message?: string
}

interface KubernetesTopologySummary {
  clusters: number
  nodes: number
  namespaces: number
  workloads: number
  pods: number
  services: number
  clusterNodeIDs: string[]
  nodeNodeIDs: string[]
  namespaceNodeIDs: string[]
  workloadNodeIDs: string[]
  podNodeIDs: string[]
  serviceNodeIDs: string[]
}

interface InfrastructureSummary {
  hosts: number
  userVMs: number
  systemVMs: number
  routers: number
  networkObjects: number
  links: number
  totalNodes: number
  hostNodeIDs: string[]
  userVMNodeIDs: string[]
  systemVMNodeIDs: string[]
  routerNodeIDs: string[]
  networkObjectNodeIDs: string[]
  infrastructureNodeIDs: string[]
  hostsById: Record<string, InfrastructureHostSummary>
}

interface InfrastructureHostSummary {
  id: string
  name: string
  userVMs: number
  systemVMs: number
  routers: number
  networkObjects: number
  userVMNodeIDs: string[]
  systemVMNodeIDs: string[]
  routerNodeIDs: string[]
  networkObjectNodeIDs: string[]
}

interface InfrastructureAgentRestartHost {
  id: string
  name: string
}

interface InfrastructureAgentRestartTargetResult {
  id: string
  name: string
  success: boolean
  error?: string
}

interface InfrastructureAgentRestartStatus {
  running: boolean
  lastStartedAt?: string
  lastCompletedAt?: string
  lastResult: "never" | "running" | "success" | "partial" | "failed"
  total: number
  succeeded: number
  failed: number
  targets?: InfrastructureAgentRestartTargetResult[]
}

interface KubernetesCollectionCellTextProps {
  value: string
  displayValue?: string
  className: string
}

/** Delayed table tooltip rendered outside clipped cells. Keeping Tooltip
 * uncontrolled preserves Ant 4's native hover/focus trigger behavior. */
const KubernetesCollectionCellText = ({ value, displayValue = value, className }: KubernetesCollectionCellTextProps) => {
  return <Tooltip
    title={value}
    placement="topLeft"
    trigger={['hover', 'focus']}
    mouseEnterDelay={0.7}
    mouseLeaveDelay={0}
    overlayClassName="netdive-kubernetes-collection-cell-tooltip"
    getPopupContainer={() => document.body}
    autoAdjustOverflow
    destroyTooltipOnHide>
    <span className={className}>{displayValue}</span>
  </Tooltip>
}

class App extends React.Component<Props, State> {
  private externalObjectRequest?: ReturnType<typeof parseExternalObjectRequest>
  private externalObjectApplied = false
  private externalObjectAccess = false
  private externalObjectGraphReady = false
  private externalObjectAuth?: AbortController
  private stopExternalObjectHistory?: () => void

  private beginExternalObjectNavigation = (search: string) => {
    const parsed = parseExternalObjectRequest(search)
    if (JSON.stringify(parsed) === JSON.stringify(this.externalObjectRequest)) return
    const previous = this.externalObjectRequest
    this.externalObjectRequest = parsed; this.externalObjectApplied = false; this.externalObjectAccess = false
    this.externalObjectAuth?.abort()
    this.externalObjectAuth = undefined
    if (!parsed.request && !parsed.error) {
      if (previous?.request) this.tc?.closeRelationshipExplorer()
      if (previous) this.setState({ externalObjectNavigation: undefined })
      return
    }
    if (parsed.error || this.props.dataURL) {
      this.setState({ externalObjectNavigation: { state: 'invalid', message: parsed.error || '현재 Netdive 서버의 실시간 수집 그래프에서만 객체 링크를 열 수 있습니다.' } }); return
    }
    this.checkExternalObjectAccess()
  }

  private checkExternalObjectAccess = () => {
    if (!this.externalObjectRequest?.request) return
    this.externalObjectAuth?.abort()
    this.externalObjectAuth = undefined
    if (!sameAnalyzerOrigin(this.props.session.endpoint, window.location.href)) {
      this.externalObjectAccess = false
      this.setState({ externalObjectNavigation: { state: 'invalid', message: '이 객체 링크와 현재 로그인한 Netdive 서버가 다릅니다.' } }); return
    }
    const controller = new AbortController(); this.externalObjectAuth = controller
    this.externalObjectApplied = false; this.externalObjectAccess = false
    this.setState({ externalObjectNavigation: { state: 'resolving', message: '객체 접근 권한과 수집 식별자를 확인하고 있습니다.' } })
    const timer = window.setTimeout(() => controller.abort(), 15000)
    fetch(`${this.props.session.endpoint.replace(/\/$/, '')}/api/status`, authenticatedRequestOptions(this.props.session.token,
      { signal: controller.signal, credentials: 'same-origin', cache: 'no-store' })).then(response => {
      if (!response.ok) throw Object.assign(new Error('access'), { status: response.status })
      if (controller.signal.aborted || this.disposed) return
      this.externalObjectAccess = true; this.applyExternalObjectNavigation()
    }).catch(error => {
      if (this.externalObjectAuth !== controller || this.disposed) return
      if (error.status === 401) {
        this.props.history.push('/login', { from: safeLocalReturn(this.props.history.location.pathname + this.props.history.location.search) }); return
      }
      this.setState({ externalObjectNavigation: { state: error.status === 403 ? 'forbidden' : 'unavailable',
        message: error.status === 403 ? '객체를 조회할 권한이 없습니다.' : 'Netdive 연결 또는 접근 권한을 확인할 수 없습니다. 다시 확인하세요.' } })
    }).finally(() => window.clearTimeout(timer))
  }

  private applyExternalObjectNavigation = () => {
    const request = this.externalObjectRequest?.request
    if (!request || !this.externalObjectAccess || !this.externalObjectGraphReady || this.externalObjectApplied || !this.tc) return
    this.externalObjectApplied = true
    const result = this.tc.resolveExternalObject(request.selector)
    if (result.state !== 'ready') { this.setState({ externalObjectNavigation: result }); return }
    this.syncTopologyNodeTagForNodes([result.nodeID])
    if (!this.tc.openRelationshipExplorer(result.nodeID)) {
      this.setState({ externalObjectNavigation: { state: 'unsupported', message: '이 객체는 주변 관계 탐색에 진입할 수 없습니다.' } }); return
    }
    this.setState({ externalObjectNavigation: { state: 'ready', message: '외부 객체 링크로 진입했습니다. 관계는 현재 수집 기준입니다.' } },
      () => this.tc?.zoomFitAfterRender(.28, .8))
  }

  private clearExternalObjectNavigation = () => {
    const search = new URLSearchParams(this.props.history.location.search)
    for (const key of ['ndv', 'ndKind', 'ndID', 'ndClusterUID', 'from', 'to', 'wallDashboard', 'wallPanel', 'wallOrg']) search.delete(key)
    this.props.history.replace({ pathname: this.props.history.location.pathname, search: search.toString() ? '?' + search : '' })
  }

  tc: Topology | null
  websocket: Websocket | null
  synced: boolean
  state: State
  refreshTopology: CoalescedUpdate<[]>
  bumpRevision: CoalescedUpdate<[string]>
  checkAuthID: number
  vmNameMapRefreshID: number
  infrastructureAgentRestartPollID: number
  apiConf: Configuration
  wsContext: WSContext
  connected: boolean
  private connectionInterrupted = false
  debSetState: CoalescedUpdate<[any]>
  debUpdateFilters: CoalescedUpdate<[]>
  config: ConfigReducer
  filters: Map<string, Filter>
  nextTag?: string
  filterInput: string
  customFilters: Array<Filter>
  private wsOnOpen: () => void
  private topologyMessages?: TopologyMessageQueue
  private wsOnMessage: (msg: string) => void
  private wsOnClose: () => void
  private documentMouseDown: (event: MouseEvent) => void
  private kubernetesRequestSeq: number
  private kubernetesTestRequestSeq: number
  private kubernetesTestProgressTimers: number[]
  private kubernetesAutoEnableAttemptedIds: Set<string>
  private kubernetesCheckListRef: React.RefObject<HTMLDivElement>
  private moldInventoryFailureLogged: boolean
  private moldInventoryUnavailable: boolean
  private initialTopologyLayerPending: boolean
  private pendingTopologyEdges = new TopologyPendingEdges<any>()
  private manualPortMappings: ManualPortMappingRecord[] = []
  private manualPortMappingRequestID = 0
  private manualPortMappingRefreshID?: number
  private currentTopologyZoom = topologyInitialScale
  private topologyZoomControls = React.createRef<TopologyZoomControls>()
  private problemNavigationTimer?: number
  private unsubscribePodObservations?: () => void
  private selectionHistoryNavigating = false
  private updatedSelectionIDs = new Set<string>()
  private disposed = false
  private moldHealthRequest?: AbortController
  private filterRequestID = 0
  private filterRefreshInFlight = false

  constructor(props) {
    super(props)

    this.state = {
      topologySpaceMode: 'adaptive-grid',
      topologySwitchBundles: false,
      staggeredGroups: false,
      kubernetesObjectNodes: true,
      infrastructureObjectNodes: true,
      infrastructureVMLayout: 'compact',
      isContextMenuOn: "none",
      contextMenuX: 0,
      contextMenuY: 0,
      nodeTagStates: new Map<string, boolean>(),
      linkTagStates: new Map<string, LinkTagState>(),
      filters: new Array<Filter>(),
      suggestions: new Array<TopologySearchEntry>(),
      anchorEl: new Map<string, null | HTMLElement>(),
      openDrawerMenuGroup: null,
      isSelectionOpen: false,
      isTimetravelOpen: false,
      wsContext: { GremlinFilter: null, Time: null },
      isGremlinPanelOpen: false,
      isCapturePanelOpen: false,
      captureSessions: {},
      activeFilter: null,
      addFilterOpened: false,
      addFilterValue: { label: "", gremlinFilter: "" },
      isAboutOpen: false,
      isHelpOpen: false,
      helpView: 'guide',
      helpActiveSection: "menu",
      appVersion: "",
      timeContext: null,
      language: "ko",
      vmNameMap: {},
      vmNetworkMap: {},
      vmDetailMap: {},
      moldInventory: undefined,
      managementServers: [],
      isVMConsoleOpening: false,
      isLinkTagsCollapsed: true,
      isLinkTagExamplesOpen: false,
      isVMConsoleEnabled: true,
      netdiveTheme: getSavedNetdiveTheme(),
      initialTopologyLayer: getSavedInitialTopologyLayer(),
      isInfrastructurePanelOpen: false,
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      problemListRevision: 0,
      infrastructureFocus: "",
      infrastructureViewMode: "all",
      infrastructureAgentRestartDialogOpen: false,
      infrastructureAgentRestartLoading: false,
      infrastructureAgentRestartScope: "all",
      infrastructureAgentRestartSelectedHostIDs: [],
      infrastructureAgentRestartHosts: [],
      infrastructureAgentRestartStatus: null,
      infrastructureAgentRestartAuthorized: null,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isMoldCredentialsWizardOpen: false,
      kubernetesClusters: [],
      kubernetesSelectedIds: [],
      kubernetesLoading: false,
      kubernetesMessage: "",
      isKubernetesManagerOpen: false,
      kubernetesPolicyDialogOpen: false,
      kubernetesConfirmClusterId: "",
      kubernetesStopClusterId: "",
      kubernetesTestDialogOpen: false,
      kubernetesTestClusterId: "",
      kubernetesTestLoading: false,
      kubernetesTestAllLoading: false,
      kubernetesTestResults: [],
      kubernetesLastTests: {},
      kubernetesCopiedClusterId: "",
      kubernetesServiceExplorerOpen: false,
      kubernetesServiceSearch: "",
      kubernetesResourceExplorerNodeIDs: [],
      kubernetesResourceExplorerTitle: "",
      moldIntegrationConnected: false,
      recentViewedNodes: getSavedRecentViewedNodes(),
      isRecentViewedNodesCollapsed: true,
      groupVisibleNodeIDs: new Set<string>(),
      kubernetesProblemsOnly: false,
      topologyDisplayOptions: getSavedTopologyDisplayOptions(),
      topologyDisplayOptionsOpen: false,
      isViewSettingsCollapsed: false,
      selectionHistory: [],
      selectionHistoryIndex: -1
    }

    this.synced = false

    // Allow the 500ms D3 exit animations to finish between live refreshes.
    // A sustained metric stream must still refresh the topology periodically.
    this.refreshTopology = coalesceUpdates(1000, this._refreshTopology.bind(this))

    // we will refresh info each 1s
    const refreshSelection = coalesceUpdates(1000, () => {
      const ids = Array.from(this.updatedSelectionIDs)
      this.updatedSelectionIDs.clear()
      ids.forEach(id => this.props.bumpRevision(id))
    })
    this.bumpRevision = Object.assign((id: string) => {
      if (!this.props.selection.some(element => element.id === id)) return
      this.updatedSelectionIDs.add(id)
      refreshSelection()
    }, { cancel: () => refreshSelection.cancel() })

    // Several topology update paths mutate the current state before requesting
    // one debounced render. Do not retain the state object passed at request
    // time: applying that stale snapshot later can roll back UI-only state
    // changed in the meantime (for example, the recent-node panel toggle).
    this.debSetState = coalesceUpdates(200, () => {
      this.setState((currentState) => ({ ...currentState }))
    })

    this.debUpdateFilters = coalesceUpdates(5000, this.updateFilters.bind(this))

    // will handle multiple configuration files
    this.config = new ConfigReducer()

    this.filters = new Map<string, Filter>()

    this.customFilters = new Array<Filter>()

    this.wsOnOpen = this.onWebSocketOpen.bind(this)
    this.topologyMessages = new TopologyMessageQueue(message => this.onWebSocketMessage(message))
    this.wsOnMessage = message => this.topologyMessages?.push(message)
    this.wsOnClose = this.onWebSocketClose.bind(this)
    this.documentMouseDown = this.onDocumentMouseDown.bind(this)
    this.kubernetesRequestSeq = 0
    this.kubernetesTestRequestSeq = 0
    this.kubernetesTestProgressTimers = []
    this.kubernetesAutoEnableAttemptedIds = new Set<string>()
    this.kubernetesCheckListRef = React.createRef()
    this.moldInventoryFailureLogged = false
    this.moldInventoryUnavailable = false
    this.initialTopologyLayerPending = true
  }

  setLanguage(lang: "en" | "ko") {
    this.setState({ language: lang });
  }

  toggleLanguage() {
    const newLang = this.state.language === 'en' ? 'ko' : 'en';
    this.setLanguage(newLang);
  }

  componentDidMount() {
    // make the application available globally
    window.App = this
    this.beginExternalObjectNavigation(window.location.search)
    this.stopExternalObjectHistory = this.props.history.listen(location => this.beginExternalObjectNavigation(location.search))
    this.unsubscribePodObservations = subscribeKubernetesPodObservations(() => {
      this.tc?.refreshKubernetesObservations()
      this.props.selection.forEach(item => this.bumpRevision(item.id))
      if (this.state.isProblemsOpen || this.state.problemContextID) this.debSetState(this.state)
    })
    document.addEventListener("mousedown", this.documentMouseDown, true)

    if (this.props.configURL) {
      this.config.appendURL("URL", this.props.configURL)
    }

    if (!this.props.dataURL) {
      this.checkAuthID = window.setInterval(() => {
        this.checkAuth()
      }, 15000)
    } else {
      this.loadStaticData(this.props.dataURL)
    }
    const savedLinkTagPanel = localStorage.getItem("netdive-link-tags-collapsed")
    if (savedLinkTagPanel === "1") {
      this.state.isLinkTagsCollapsed = true
      this.setState(this.state)
    } else if (savedLinkTagPanel === "0") {
      this.state.isLinkTagsCollapsed = false
      this.setState(this.state)
    }

    // Libvirt VM 이름 매핑 정보 불러오기 (초기 + 주기 갱신)
    this.refreshVmNameMap()
    this.refreshVmNetworkMap()
    this.refreshVmDetailMap()
    this.refreshMoldInventory()
    this.refreshManagementServers()
    this.refreshVMConsoleEnabled()
    this.refreshKubernetesClusters()
    this.refreshManualPortMappingLinks()
    this.checkInitialMoldCredentialsSetup()
    this.refreshMoldIntegrationHealth()
    this.vmNameMapRefreshID = window.setInterval(() => {
      this.refreshMoldIntegrationHealth()
      this.refreshVmNameMap()
      this.refreshVmNetworkMap()
      this.refreshVmDetailMap()
      this.refreshMoldInventory()
      this.refreshManagementServers()
      // Mold cluster lifecycle can change without a topology websocket event.
      // Keep the topology badge and collection table in sync without showing
      // the foreground loading state on every background refresh.
      if (!this.state.kubernetesLoading) {
        this.refreshKubernetesClusters(true)
      }
    }, 10000)
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.session?.endpoint !== this.props.session?.endpoint || prevProps.session?.token !== this.props.session?.token) {
      this.externalObjectGraphReady = false
      this.checkExternalObjectAccess()
      this.moldHealthRequest?.abort()
      this.moldHealthRequest = undefined
      this.setState({ moldIntegrationHealth: undefined }, () => this.refreshMoldIntegrationHealth())
    }
    if (prevProps.session?.endpoint !== this.props.session?.endpoint || prevProps.session?.token !== this.props.session?.token) clearKubernetesPodObservations()
    if (prevProps.selection.length !== this.props.selection.length && this.props.selection.length === 0 && this.state.isSelectionOpen) {
      this.setState({ isSelectionOpen: false })
    }
  }

  componentWillUnmount() {
    this.externalObjectAuth?.abort()
    this.stopExternalObjectHistory?.()
    this.topologyMessages?.dispose()
    this.unsubscribePodObservations?.()
    if (this.problemNavigationTimer !== undefined) window.clearTimeout(this.problemNavigationTimer)
    this.disposed = true
    this.moldHealthRequest?.abort()
    this.filterRequestID++
    this.manualPortMappingRequestID++
    this.refreshTopology.cancel()
    this.bumpRevision.cancel()
    this.debSetState.cancel()
    this.debUpdateFilters.cancel()
    this.updatedSelectionIDs.clear()
    this.pendingTopologyEdges.clear()
    if (window.App === this) delete window.App
    document.removeEventListener("mousedown", this.documentMouseDown, true)
    if (this.checkAuthID) {
      window.clearInterval(this.checkAuthID)
    }
    if (this.vmNameMapRefreshID) {
      window.clearInterval(this.vmNameMapRefreshID)
    }
    if (this.infrastructureAgentRestartPollID) {
      window.clearTimeout(this.infrastructureAgentRestartPollID)
    }
    if (this.manualPortMappingRefreshID) {
      window.clearTimeout(this.manualPortMappingRefreshID)
    }
    this.clearKubernetesTestProgress()
  }

  refreshManualPortMappingLinks = async () => {
    const requestID = ++this.manualPortMappingRequestID
    try {
      const mappings = await listManualPortMappings(this.props.session)
      if (requestID !== this.manualPortMappingRequestID) return
      this.manualPortMappings = mappings
      notifyManualPortMappingsChanged(mappings)
      if (this.reconcileManualPortMappingLinks()) this.refreshTopology()
    } catch (error) {
      if (requestID === this.manualPortMappingRequestID) {
        console.warn('[ManualPortMapping] failed to refresh topology links', error)
      }
    }
  }

  private scheduleManualPortMappingRefresh() {
    if (this.manualPortMappingRefreshID) {
      window.clearTimeout(this.manualPortMappingRefreshID)
    }
    // The analyzer reconciles the SQLite record synchronously when an LLDP
    // relation arrives. Reload shortly after the topology event so a cached
    // MANUAL row cannot reappear if that AUTO edge is removed later.
    this.manualPortMappingRefreshID = window.setTimeout(() => {
      this.manualPortMappingRefreshID = undefined
      this.refreshManualPortMappingLinks()
    }, 100)
  }

  private reconcileManualPortMappingLinks(): boolean {
    const topology = this.tc
    if (!topology) return false
    const nodes = Array.from(topology.nodes.values())
    const links = Array.from(topology.links.values())
    const desiredLinks = buildManualPortMappingTopologyLinks(this.manualPortMappings, nodes, links)
    const desiredIDs = new Set(desiredLinks.map(link => link.id))
    const desiredPortIDs = new Set(desiredLinks.map(link => link.portNodeID))
    let changed = false

    links.forEach(link => {
      if (isManualPortMappingTopologyLink(link) && !desiredIDs.has(link.id)) {
        if (this.props.selection.some(selected => selected.type === 'link' && selected.id === link.id)) {
          this.props.unselectElement(link)
        }
        topology.delLink(link.id)
        changed = true
      }
    })

    nodes.forEach(node => {
      if (isManualPortMappingTopologyNode(node) && !desiredPortIDs.has(node.id)) {
        if (this.props.selection.some(selected => selected.type === 'node' && selected.id === node.id)) {
          this.props.unselectElement(node)
        }
        topology.delNode(node.id)
        changed = true
      }
    })

    desiredLinks.forEach(desired => {
      const switchNode = topology.nodes.get(desired.switchNodeID)
      if (!switchNode) return
      let portNode = topology.nodes.get(desired.portNodeID)
      if (!portNode) {
        portNode = topology.addNode(
          desired.portNodeID,
          this.config.nodeTags(desired.portData),
          desired.portData,
          (node: Node): number => this.config.nodeAttrs(node).weight)
        changed = true
      } else if (portNode.data?.Name !== desired.portData.Name) {
        topology.updateNode(desired.portNodeID, desired.portData)
        changed = true
      }
      // This parent relation is explicitly declared by the active manual mapping,
      // not inferred from a visual group or shared host.
      topology.recordConnectionRelation?.(`manual-port-owner-${desired.id}`, switchNode, portNode,
        { RelationType: 'ownership', ManualPortMapping: true, ManualPortMappingID: desired.portData.ManualPortMappingID })
      if (portNode.parent?.id !== switchNode.id) {
        topology.setParent(portNode, switchNode)
        changed = true
      }
    })

    desiredLinks.forEach(desired => {
      const source = topology.nodes.get(desired.sourceNodeID)
      const target = topology.nodes.get(desired.targetNodeID)
      if (!source || !target) return
      const current = topology.links.get(desired.id)
      if (current
        && current.source.id === desired.sourceNodeID
        && current.target.id === desired.targetNodeID) {
        if (current.data?.SwitchPortName !== desired.data.SwitchPortName) {
          topology.updateLink(desired.id, desired.data)
          changed = true
        }
        return
      }
      if (current) {
        if (this.props.selection.some(selected => selected.type === 'link' && selected.id === current.id)) {
          this.props.unselectElement(current)
        }
        topology.delLink(desired.id)
      }
      topology.addLink(desired.id, source, target, desired.tags, desired.data)
      changed = true
    })

    return changed
  }

  private onDocumentMouseDown(event: MouseEvent) {
    const isLinkTagsExpanded = !this.state.isLinkTagsCollapsed && this.state.linkTagStates.size !== 0
    if (!this.state.isEventHistoryOpen && !this.state.isProblemsOpen && !this.state.isInfrastructurePanelOpen && !this.state.isKubernetesManagerOpen && !this.state.isScreenConfigOpen && !this.state.isPreferencesPanelOpen && !this.state.isMoldCredentialsOpen && !this.state.isHelpOpen && !this.state.isAboutOpen && !isLinkTagsExpanded && !this.state.topologyDisplayOptionsOpen) {
      return
    }
    const target = event.target as Element | null
    if (!target || !target.closest) {
      return
    }
    const displayOptionsInteraction = target.closest('[data-netdive-display-options="true"], .netdive-topology-display-options, [data-netdive-search="true"]')
    // Direct view controls must not dismiss the current detail panel.
    if (displayOptionsInteraction) return
    if (this.state.topologyDisplayOptionsOpen) {
      this.setState({ topologyDisplayOptionsOpen: false })
    }
    if (target.closest('[data-netdive-side-panel="true"], [data-netdive-link-tags="true"], [data-netdive-recent-nodes="true"], [data-netdive-network-view="true"], .mold-network-view-popover, .mold-settings-reset-popover, [class*="kubernetesManagerPanel"], [class*="sideSettingsPanel"], [data-netdive-drawer="true"], .MuiDialog-root, .ant-modal-root, .ant-dropdown, .ant-select-dropdown')) {
      return
    }
    if (isLinkTagsExpanded) {
      localStorage.setItem("netdive-link-tags-collapsed", "1")
    }
    this.closeSidePanels({ isLinkTagsCollapsed: isLinkTagsExpanded ? true : undefined })
  }

  private closeSidePanels(extraState: { isSelectionOpen?: boolean, isTimetravelOpen?: boolean, isLinkTagsCollapsed?: boolean } = {}) {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isSelectionOpen: extraState.isSelectionOpen !== undefined ? extraState.isSelectionOpen : this.state.isSelectionOpen,
      isTimetravelOpen: extraState.isTimetravelOpen !== undefined ? extraState.isTimetravelOpen : this.state.isTimetravelOpen,
      isLinkTagsCollapsed: extraState.isLinkTagsCollapsed !== undefined ? extraState.isLinkTagsCollapsed : this.state.isLinkTagsCollapsed,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: false,
      kubernetesServiceExplorerOpen: false,
      kubernetesServiceSearch: '',
      kubernetesResourceExplorerNodeIDs: [],
      kubernetesResourceExplorerTitle: '',
      topologyDisplayOptionsOpen: false
    })
  }

  private refreshVmNameMap() {
    fetchVmNameMap(authenticatedRequestOptions(this.props.session.token)).then((data) => {
      const prev = this.state.vmNameMap || {}
      const same = JSON.stringify(prev) === JSON.stringify(data)
      if (!same) {
        this.setState({ vmNameMap: data }, () => {
          this.rebuildSuggestions()
          this.setState({ suggestions: this.state.suggestions })
          this.refreshTopology()
        })
      }
    }).catch((err) => {
      console.debug("Failed to refresh vmNameMap", err)
    })
  }


  private refreshVmNetworkMap() {
    getMoldNetworks(this.props.session).then(networks => {
      if (JSON.stringify(this.state.moldNetworks) !== JSON.stringify(networks)) {
        const retained = !this.state.moldNetworkFocusID || networks.some(network => network.networkId?.toLowerCase() === this.state.moldNetworkFocusID)
        this.setState({ moldNetworks: networks, moldNetworkFocusID: retained ? this.state.moldNetworkFocusID : undefined })
      }
    }).catch(() => { /* Older analyzers can still expose the NIC-linked catalog. */ })
    const ts = Date.now()
    fetch(`/api/vm-network-map?_=${ts}`, authenticatedRequestOptions(this.props.session.token, { cache: "no-store" })).then((resp) => {
      if (!resp.ok) {
        throw new Error(`vm-network-map api failed: ${resp.status}`)
      }
      return resp.json()
    }).then((data) => {
      const prev = this.state.vmNetworkMap || {}
      const same = JSON.stringify(prev) === JSON.stringify(data)
      if (!same) {
        this.setState({ vmNetworkMap: data })
        this.refreshTopology()
      }
    }).catch((err) => {
      console.debug("Failed to refresh vmNetworkMap", err)
    })
  }

  private refreshVmDetailMap() {
    const ts = Date.now()
    fetch(`/api/vm-detail-map?_=${ts}`, authenticatedRequestOptions(this.props.session.token, { cache: "no-store" })).then((resp) => {
      if (!resp.ok) {
        throw new Error(`vm-detail-map api failed: ${resp.status}`)
      }
      return resp.json()
    }).then((data) => {
      const prev = this.state.vmDetailMap || {}
      const same = JSON.stringify(prev) === JSON.stringify(data)
      if (!same) {
        this.setState({ vmDetailMap: data })
        this.refreshTopology()
      }
    }).catch((err) => {
      console.debug("Failed to refresh vmDetailMap", err)
    })
  }

  private refreshMoldInventory() {
    if (this.moldInventoryUnavailable) {
      return
    }
    const ts = Date.now()
    fetch(`/api/mold/inventory?_=${ts}`, { cache: "no-store" }).then((resp) => {
      if (!resp.ok) {
        if (resp.status === 404 || resp.status === 501) {
          this.moldInventoryUnavailable = true
        }
        throw new Error(`mold inventory api failed: ${resp.status}`)
      }
      return resp.json()
    }).then((data) => {
      const prev = this.state.moldInventory || {}
      const same = JSON.stringify(prev) === JSON.stringify(data || {})
      this.moldInventoryFailureLogged = false
      if (!same) {
        this.setState({ moldInventory: data })
      }
    }).catch((err) => {
      if (!this.moldInventoryFailureLogged) {
        console.debug("Failed to refresh moldInventory", err)
        this.moldInventoryFailureLogged = true
      }
    })
  }

  private refreshManagementServers() {
    const ts = Date.now()
    fetch(`/api/mold/management-servers?_=${ts}`, authenticatedRequestOptions(this.props.session.token, { cache: "no-store" })).then((resp) => {
      if (!resp.ok) {
        throw new Error(`mold management servers api failed: ${resp.status}`)
      }
      return resp.json()
    }).then((data) => {
      const managementServers = Array.isArray(data?.managementservers) ? data.managementservers : []
      const prev = this.state.managementServers || []
      if (JSON.stringify(prev) !== JSON.stringify(managementServers)) {
        this.setState({ managementServers })
      }
    }).catch((err) => {
      console.debug("Failed to refresh Mold management servers", err)
    })
  }

  private refreshVMConsoleEnabled() {
    const conf = new Configuration({ basePath: this.props.session.endpoint + "/api", accessToken: this.props.session.token })
    const configAPI = new ConfigApi(conf)
    configAPI.getConfig("mold.console.enabled").then((data: any) => {
      let enabled = true
      if (typeof data === "boolean") {
        enabled = data
      } else if (typeof data === "string") {
        enabled = data.toLowerCase() === "true"
      } else if (typeof data === "number") {
        enabled = data !== 0
      } else if (data && typeof data === "object") {
        const value = (data as any).value ?? (data as any).Value
        if (typeof value === "boolean") {
          enabled = value
        } else if (typeof value === "string") {
          enabled = value.toLowerCase() === "true"
        } else if (typeof value === "number") {
          enabled = value !== 0
        }
      }
      this.setState({ isVMConsoleEnabled: enabled })
    }).catch((err) => {
      // keep default(true) for backward compatibility when key is unavailable
      console.debug("Failed to read mold.console.enabled config", err)
    })
  }

  private fetchKubernetesAPI(path: string, options: RequestInit = {}, timeoutMs = 15000): Promise<any> {
    const controller = new AbortController()
    const timeoutID = window.setTimeout(() => controller.abort(), timeoutMs)
    const requestOptions = {
      ...options,
      signal: controller.signal
    }
    const read = !options.method || options.method === "GET" ? topologyJSONRequest : fetch
    return read(path, authenticatedRequestOptions(this.props.session.token, requestOptions)).then((resp) => {
      if (!resp.ok) {
        throw new Error(`kubernetes api failed: ${resp.status}`)
      }
      return resp.json()
    }).finally(() => {
      window.clearTimeout(timeoutID)
    })
  }

  private refreshKubernetesClusters(silent = false) {
    const requestSeq = ++this.kubernetesRequestSeq
    if (!silent) {
      this.setState({ kubernetesLoading: true, kubernetesMessage: "" })
    }
    this.fetchKubernetesAPI("/api/mold/kubernetes-clusters", { cache: "no-store" }).then((data) => {
      if (requestSeq !== this.kubernetesRequestSeq) {
        return
      }
      const clusters: MoldKubernetesCluster[] = (data.clusters || []).map((cluster: MoldKubernetesCluster) => ({
        ...cluster,
        id: String(cluster.id || '').trim(),
        name: String(cluster.name || '').trim(),
        apiServer: String(cluster.apiServer || '').trim()
      }))
      const selectedIds: string[] = Array.isArray(data.selectedIds)
        ? data.selectedIds
        : (data.selectedId ? [data.selectedId] : clusters.filter((cluster: MoldKubernetesCluster) => cluster.collectionEnabled).map((cluster: MoldKubernetesCluster) => cluster.id))
      const manuallyDisabledIds = getManuallyDisabledKubernetesClusterIDs()
      const autoEnableIds = clusters
        .filter((cluster: MoldKubernetesCluster) => !isInactiveMoldKubernetesClusterState(cluster.state))
        .map((cluster: MoldKubernetesCluster) => cluster.id)
        .filter((id: string) => id && !selectedIds.includes(id) && !manuallyDisabledIds.has(id) && !this.kubernetesAutoEnableAttemptedIds.has(id))

      if (autoEnableIds.length > 0) {
        autoEnableIds.forEach((id) => this.kubernetesAutoEnableAttemptedIds.add(id))
        const desiredSelectedIds = Array.from(new Set([...selectedIds, ...autoEnableIds]))
        this.setState({
          kubernetesClusters: clusters.map((cluster: MoldKubernetesCluster) => ({
            ...cluster,
            collectionEnabled: desiredSelectedIds.includes(cluster.id)
          })),
          kubernetesSelectedIds: desiredSelectedIds,
          kubernetesLoading: true,
          kubernetesMessage: translate("kubernetesAutoCollectionStarting"),
          moldIntegrationConnected: true
        }, () => this.refreshTopologyForMoldClusterState())
        this.fetchKubernetesAPI("/api/mold/kubernetes-clusters/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: autoEnableIds[0], ids: desiredSelectedIds })
        }).then(() => {
          if (requestSeq !== this.kubernetesRequestSeq) return
          this.setState({ kubernetesMessage: translate("kubernetesAutoCollectionStarted") })
          this.refreshKubernetesClusters()
          window.setTimeout(() => this.sync(), 500)
        }).catch((err) => {
          if (requestSeq !== this.kubernetesRequestSeq) return
          this.setState({
            kubernetesClusters: clusters,
            kubernetesSelectedIds: selectedIds,
            kubernetesLoading: false,
            kubernetesMessage: translate("kubernetesAutoCollectionFailed"),
            moldIntegrationConnected: true
          }, () => this.refreshTopologyForMoldClusterState())
          console.debug("Failed to auto-enable kubernetes clusters", err)
        })
        return
      }
      this.setState({
        kubernetesClusters: clusters,
        kubernetesSelectedIds: selectedIds,
        kubernetesLoading: false,
        moldIntegrationConnected: true
      }, () => this.refreshTopologyForMoldClusterState())
    }).catch((err) => {
      if (requestSeq !== this.kubernetesRequestSeq) {
        return
      }
      this.setState({
        kubernetesLoading: false,
        moldIntegrationConnected: false,
        kubernetesMessage: err && err.name === "AbortError" ? translate("kubernetesRequestTimeout") : translate("kubernetesLoadFailed")
      })
      console.debug("Failed to refresh kubernetes clusters", err)
    })
  }

  private refreshTopologyForMoldClusterState() {
    if (!this.tc) return
    this.reconcileKubernetesWorkloadHierarchy()
    this.tc.refreshLiveTopology()
  }

  private saveKubernetesClusterSelection(selectedIds: string[], changedClusterID?: string, successMessage?: string) {
    const requestSeq = ++this.kubernetesRequestSeq
    this.setState({
      kubernetesLoading: true,
      kubernetesMessage: "",
      kubernetesSelectedIds: selectedIds,
      kubernetesClusters: this.state.kubernetesClusters.map((cluster) => ({
        ...cluster,
        collectionEnabled: selectedIds.includes(cluster.id),
        collectionRunning: selectedIds.includes(cluster.id) ? cluster.collectionRunning : false
      }))
    })
    const request = selectedIds.length === 0
      ? this.fetchKubernetesAPI("/api/mold/kubernetes-clusters/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: changedClusterID || "", ids: [] })
      })
      : this.fetchKubernetesAPI("/api/mold/kubernetes-clusters/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: changedClusterID || selectedIds[0], ids: selectedIds })
      })
    return request.then((data) => {
      if (requestSeq !== this.kubernetesRequestSeq) {
        return
      }
      const message = selectedIds.length === 0
        ? translate("kubernetesCollectionDisabled")
        : (successMessage || (data.probeRunning ? translate("kubernetesProbeStarted") : translate("kubernetesProbeStartFailed")))
      this.setState({ kubernetesMessage: message })
      this.refreshKubernetesClusters()
      window.setTimeout(() => this.sync(), 500)
    }).catch((err) => {
      if (requestSeq === this.kubernetesRequestSeq) {
        this.setState({
          kubernetesLoading: false,
          kubernetesMessage: err && err.name === "AbortError" ? translate("kubernetesRequestTimeout") : translate("kubernetesSaveFailed")
        })
      }
      console.debug("Failed to select kubernetes cluster", err)
    })
  }

  private selectKubernetesCluster(clusterID: string) {
    if (!clusterID) {
      return
    }
    const manuallyDisabledIds = getManuallyDisabledKubernetesClusterIDs()
    manuallyDisabledIds.delete(clusterID)
    saveManuallyDisabledKubernetesClusterIDs(manuallyDisabledIds)
    const selectedIds = Array.from(new Set([...this.state.kubernetesSelectedIds, clusterID]))
    this.saveKubernetesClusterSelection(selectedIds, clusterID)
  }

  private disableKubernetesCollection(clusterID?: string) {
    const manuallyDisabledIds = getManuallyDisabledKubernetesClusterIDs()
    if (clusterID) {
      manuallyDisabledIds.add(clusterID)
    } else {
      this.state.kubernetesClusters.forEach((cluster) => manuallyDisabledIds.add(cluster.id))
    }
    saveManuallyDisabledKubernetesClusterIDs(manuallyDisabledIds)
    const selectedIds = clusterID
      ? this.state.kubernetesSelectedIds.filter((id) => id !== clusterID)
      : []
    this.saveKubernetesClusterSelection(selectedIds, clusterID)
  }

  private testKubernetesConnection(clusterID?: string, openDialog = true, quiet = false): Promise<any> {
    const targetID = clusterID || this.state.kubernetesSelectedIds[0]
    if (!targetID || (openDialog && this.state.kubernetesTestLoading)) {
      return Promise.resolve(null)
    }
    const requestSeq = ++this.kubernetesTestRequestSeq
    if (openDialog) {
      this.startKubernetesTestProgress(targetID)
      this.setState({
        kubernetesTestDialogOpen: true,
        kubernetesTestClusterId: targetID,
        kubernetesTestLoading: true,
        kubernetesTestResults: this.kubernetesWaitingChecks("kubeconfig")
      })
    }
    return this.fetchKubernetesAPI("/api/mold/kubernetes-clusters/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: targetID })
    }, 30000).then((data) => {
      if (requestSeq !== this.kubernetesTestRequestSeq && openDialog) {
        return data
      }
      const lastTests = {
        ...this.state.kubernetesLastTests,
        [targetID]: { ok: !!data.ok, checkedAt: new Date().toLocaleString(), message: data.message || "" }
      }
      this.clearKubernetesTestProgress()
      if (openDialog) {
        this.revealKubernetesTestResults(targetID, requestSeq, data.checks || [], {
          kubernetesLastTests: lastTests,
          kubernetesMessage: data.ok ? translate("kubernetesTestSuccess") : translate("kubernetesTestFailed")
        })
      } else {
        const nextState: any = { kubernetesLastTests: lastTests }
        if (!quiet) {
          nextState.kubernetesTestLoading = false
          nextState.kubernetesMessage = data.ok ? translate("kubernetesTestSuccess") : translate("kubernetesTestFailed")
        }
        this.setState(nextState)
      }
      return { ...data, clusterID: targetID }
    }).catch((err) => {
      this.clearKubernetesTestProgress()
      const lastTests = {
        ...this.state.kubernetesLastTests,
        [targetID]: { ok: false, checkedAt: new Date().toLocaleString(), message: translate("kubernetesTestFailed") }
      }
      if (requestSeq === this.kubernetesTestRequestSeq || !openDialog) {
        const nextState: any = {
          kubernetesTestResults: [],
          kubernetesLastTests: lastTests
        }
        if (!quiet) {
          nextState.kubernetesTestLoading = false
          nextState.kubernetesMessage = err && err.name === "AbortError" ? translate("kubernetesRequestTimeout") : translate("kubernetesTestFailed")
        }
        this.setState(nextState)
      }
      console.debug("Failed to test kubernetes connection", err)
      return null
    })
  }

  private kubernetesDefaultCheckKeys() {
    return [
      "kubeconfig",
      "apiserver",
      "client",
      "version",
      "namespaces",
      "nodes",
      "pods",
      "services",
      "networkpolicies"
    ]
  }

  private kubernetesPendingCheck(key: string): KubernetesCheckResult {
    return {
      key,
      label: translate(`kubernetesCheck-${key}`),
      ok: false,
      pending: true,
      message: translate("testing")
    }
  }

  private kubernetesWaitingCheck(key: string): KubernetesCheckResult {
    return {
      key,
      label: translate(`kubernetesCheck-${key}`),
      ok: false,
      waiting: true,
      message: translate("waiting")
    }
  }

  private kubernetesWaitingChecks(activeKey?: string): KubernetesCheckResult[] {
    return this.kubernetesDefaultCheckKeys().map((key) => (
      key === activeKey ? this.kubernetesPendingCheck(key) : this.kubernetesWaitingCheck(key)
    ))
  }

  private clearKubernetesTestProgress() {
    this.kubernetesTestProgressTimers.forEach((timerID) => window.clearTimeout(timerID))
    this.kubernetesTestProgressTimers = []
  }

  private scrollKubernetesCheckListToBottom() {
    window.setTimeout(() => {
      const list = this.kubernetesCheckListRef.current
      if (list) {
        list.scrollTop = list.scrollHeight
      }
    }, 0)
  }

  private startKubernetesTestProgress(targetID: string) {
    this.clearKubernetesTestProgress()
    const keys = this.kubernetesDefaultCheckKeys()
    keys.slice(1).forEach((key, index) => {
      const timerID = window.setTimeout(() => {
        if (!this.state.kubernetesTestLoading || this.state.kubernetesTestClusterId !== targetID) {
          return
        }
        this.setState({
          kubernetesTestResults: this.state.kubernetesTestResults.map((check) => (
            check.key === key ? this.kubernetesPendingCheck(key) : check
          ))
        }, () => this.scrollKubernetesCheckListToBottom())
      }, 220 * (index + 1))
      this.kubernetesTestProgressTimers.push(timerID)
    })
  }

  private revealKubernetesTestResults(targetID: string, requestSeq: number, checks: KubernetesCheckResult[], finalState: any) {
    this.clearKubernetesTestProgress()
    checks = this.normalizeKubernetesTestChecks(checks)
    const orderedChecks = this.kubernetesDefaultCheckKeys().map((key) => checks.find((check) => check.key === key)).filter((check): check is KubernetesCheckResult => !!check)
    const resultChecks = orderedChecks.length > 0 ? orderedChecks : checks

    if (resultChecks.length === 0) {
      this.setState({
        ...finalState,
        kubernetesTestLoading: false,
        kubernetesTestResults: this.kubernetesWaitingChecks()
      })
      return
    }

    if (resultChecks.length === 1) {
      this.setState({
        ...finalState,
        kubernetesTestLoading: false,
        kubernetesTestResults: this.kubernetesWaitingChecks().map((check) => (
          check.key === resultChecks[0].key ? resultChecks[0] : check
        ))
      })
      return
    }

    this.setState({
      kubernetesTestLoading: true,
      kubernetesTestResults: this.kubernetesWaitingChecks(resultChecks[0].key).map((check) => (
        check.key === resultChecks[0].key ? resultChecks[0] : check
      ))
    }, () => this.scrollKubernetesCheckListToBottom())
    resultChecks.slice(1).forEach((check, index) => {
      const resultIndex = index + 1
      const timerID = window.setTimeout(() => {
        if (requestSeq !== this.kubernetesTestRequestSeq || this.state.kubernetesTestClusterId !== targetID) {
          return
        }
        const completed = resultChecks.slice(0, resultIndex + 1)
        const completedByKey = new Map(completed.map((item) => [item.key, item]))
        const isLast = resultIndex === resultChecks.length - 1
        this.setState({
          ...(isLast ? finalState : {}),
          kubernetesTestLoading: !isLast,
          kubernetesTestResults: this.kubernetesWaitingChecks(resultChecks[resultIndex + 1]?.key).map((item) => completedByKey.get(item.key) || item)
        }, () => {
          if (!isLast) {
            this.scrollKubernetesCheckListToBottom()
          }
        })
      }, 180 * resultIndex)
      this.kubernetesTestProgressTimers.push(timerID)
    })
  }

  private normalizeKubernetesTestChecks(checks: KubernetesCheckResult[]) {
    const keys = checks.map((check) => check.key)
    if (keys.indexOf("client") >= 0) {
      return checks
    }
    const apiserverIndex = checks.findIndex((check) => check.key === "apiserver" && check.ok)
    if (apiserverIndex < 0) {
      return checks
    }
    const normalized = checks.slice()
    normalized.splice(apiserverIndex + 1, 0, {
      key: "client",
      label: translate("kubernetesCheck-client"),
      ok: true,
      message: translate("kubernetesClientCreated")
    })
    return normalized
  }

  private testAllKubernetesConnections() {
    if (this.state.kubernetesTestLoading || this.state.kubernetesTestAllLoading || this.state.kubernetesClusters.length === 0) {
      return
    }
    this.setState({ kubernetesTestAllLoading: true, kubernetesMessage: translate("kubernetesTestAllRunning") })
    Promise.all(this.state.kubernetesClusters.map((cluster) => this.testKubernetesConnection(cluster.id, false, true))).then((results) => {
      const total = results.length
      const failed = results.filter((result) => !result || !result.ok).length
      const passedIds = results.filter((result) => result && result.ok && result.clusterID).map((result) => result.clusterID)
      const summaryMessage = failed === 0 ? translate("kubernetesTestAllSuccess") : `${failed} / ${total} ${translate("kubernetesTestAllFailedSuffix")}`
      const finalize = () => this.setState({
        kubernetesTestAllLoading: false,
        kubernetesMessage: summaryMessage
      })
      if (passedIds.length > 0) {
        this.saveKubernetesClusterSelection(Array.from(new Set(passedIds)), passedIds[0], summaryMessage).finally(finalize)
        return
      }
      finalize()
    }).catch(() => {
      this.setState({
        kubernetesTestAllLoading: false,
        kubernetesMessage: translate("kubernetesTestAllFailed")
      })
    })
  }

  private selectedKubernetesCluster(clusterID: string): MoldKubernetesCluster | undefined {
    return this.state.kubernetesClusters.find((cluster) => cluster.id === clusterID)
  }

  private kubernetesTopologySummary(): KubernetesTopologySummary {
    const summary: KubernetesTopologySummary = {
      clusters: 0,
      nodes: 0,
      namespaces: 0,
      workloads: 0,
      pods: 0,
      services: 0,
      clusterNodeIDs: [],
      nodeNodeIDs: [],
      namespaceNodeIDs: [],
      workloadNodeIDs: [],
      podNodeIDs: [],
      serviceNodeIDs: []
    }
    if (!this.tc) {
      return summary
    }
    this.tc.nodes.forEach((node) => {
      if (node.data.Manager !== "k8s") {
        return
      }
      const primaryCategory = kubernetesResourceCategory(node)
      switch (primaryCategory || node.data.Type) {
        case "cluster":
          summary.clusters += 1
          summary.clusterNodeIDs.push(node.id)
          break
        case "node":
          summary.nodes += 1
          summary.nodeNodeIDs.push(node.id)
          break
        case "namespace":
          summary.namespaces += 1
          summary.namespaceNodeIDs.push(node.id)
          break
        case "deployment":
        case "statefulset":
        case "daemonset":
        case "job":
        case "cronjob":
          summary.workloads += 1
          summary.workloadNodeIDs.push(node.id)
          break
        case "pod":
          summary.pods += 1
          summary.podNodeIDs.push(node.id)
          break
        case "service":
          summary.services += 1
          summary.serviceNodeIDs.push(node.id)
          break
        default:
          break
      }
    })
    return summary
  }

  private isKubernetesCollectionRequested(cluster: MoldKubernetesCluster) {
    return this.state.kubernetesSelectedIds.length > 0
      ? this.state.kubernetesSelectedIds.includes(cluster.id)
      : cluster.collectionEnabled
  }

  private isKubernetesCollectionEnabled(cluster: MoldKubernetesCluster) {
    // selectedIds is the persisted collection policy, while Mold lifecycle is
    // the effective runtime gate. A stopped cluster remains selected so it can
    // resume automatically, but must not look like it is currently collecting.
    return this.isKubernetesCollectionRequested(cluster)
      && !isInactiveMoldKubernetesClusterState(cluster.state)
  }

  private localizeMoldState(state: string) {
    switch ((state || "").toLowerCase()) {
      case "running":
        return translate("moldStateRunning")
      case "stopped":
        return translate("moldStateStopped")
      case "error":
        return translate("moldStateError")
      default:
        return state || "-"
    }
  }

  private collectionStateLabel(cluster: MoldKubernetesCluster) {
    if (isInactiveMoldKubernetesClusterState(cluster.state)) {
      return translate("collectionStopped")
    }
    const enabled = this.isKubernetesCollectionEnabled(cluster)
    const last = this.state.kubernetesLastTests[cluster.id]
    if (enabled && last && !last.ok) {
      return translate("collectionError")
    }
    if (enabled && cluster.collectionRunning) {
      return translate("collectionRunning")
    }
    if (enabled) {
      return translate("collectionPending")
    }
    return translate("collectionStopped")
  }

  private middleEllipsis(value: string, max = 30) {
    if (!value || value.length <= max) {
      return value || "-"
    }
    const head = Math.ceil((max - 3) * 0.62)
    const tail = Math.max(max - 3 - head, 4)
    return `${value.slice(0, head)}...${value.slice(value.length - tail)}`
  }

  private compactIdentifier(value: string) {
    if (!value || value.length <= 15) {
      return value || "-"
    }
    return `${value.slice(0, 6)}...${value.slice(value.length - 6)}`
  }

  private copyKubernetesAPIServer(cluster: MoldKubernetesCluster) {
    if (!cluster.apiServer) {
      return
    }
    const done = () => {
      this.setState({ kubernetesCopiedClusterId: cluster.id })
      window.setTimeout(() => {
        if (this.state.kubernetesCopiedClusterId === cluster.id) {
          this.setState({ kubernetesCopiedClusterId: "" })
        }
      }, 1400)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cluster.apiServer).then(done).catch(done)
    } else {
      done()
    }
  }

  private confirmKubernetesEnable() {
    const clusterID = this.state.kubernetesConfirmClusterId
    if (!clusterID) {
      return
    }
    this.setState({ kubernetesConfirmClusterId: "" })
    this.selectKubernetesCluster(clusterID)
  }

  private confirmKubernetesDisable() {
    if (!this.state.kubernetesStopClusterId) {
      return
    }
    const targetID = this.state.kubernetesStopClusterId
    this.setState({ kubernetesStopClusterId: "" })
    this.disableKubernetesCollection(targetID)
  }

  private onKubernetesCollectionToggle(cluster: MoldKubernetesCluster, checked: boolean) {
    if (checked) {
      this.setState({ kubernetesConfirmClusterId: cluster.id })
      return
    }
    if (this.isKubernetesCollectionEnabled(cluster)) {
      this.setState({ kubernetesStopClusterId: cluster.id })
    }
  }

  private kubernetesCheckLabel(check: KubernetesCheckResult) {
    const key = `kubernetesCheck-${check.key}`
    const translated = translate(key)
    return translated === key ? check.label : translated
  }

  private kubernetesTestSummaryText() {
    const checks = this.state.kubernetesTestResults
    const completed = checks.filter((check) => !check.pending && !check.waiting).length
    const failed = checks.filter((check) => !check.pending && !check.waiting && !check.ok).length
    if (checks.length === 0) {
      return translate("kubernetesNoTestResult")
    }
    if (!this.state.kubernetesTestLoading && failed === 0 && completed === checks.length) {
      return translate("kubernetesAllTestsPassed")
    }
    if (!this.state.kubernetesTestLoading && failed > 0) {
      return `${failed}${translate("kubernetesFailedCountSuffix")}`
    }
    return `${completed} / ${checks.length} ${translate("kubernetesCheckedCountSuffix")}`
  }


  loadStaticData(url: string) {
    fetch(url).then(resp => {
      resp.json().then(data => {
        if (!Array.isArray(data)) {
          throw "topology schema error"
        }
        this.parseTopology(data[0])
      }).catch(() => {
        this.notify("Unable to load or parse topology data", "error")
      })
    })
  }

  private applyDefaultFilter(): boolean {
    var filter = this.config.defaultFilter()
    if (filter) {
      this.nextTag = filter.tag
      filter.callback()

      return true
    }

    return false
  }

  private applyFilter(filter: Filter | null) {
    this.state.activeFilter = filter
    this.debSetState(this.state)

    if (filter) {
      this.nextTag = filter.tag
      filter.callback()
    } else {
      this.applyDefaultFilter()
    }
  }

  private updateFilters() {
    if (this.disposed || this.filterRefreshInFlight) return
    this.filterRefreshInFlight = true
    const requestID = ++this.filterRequestID
    this.config.filters().then(filters => {
      if (this.disposed || requestID !== this.filterRequestID) return
      // Replace discovered filters; deleted hosts/namespaces must not remain
      // retained for the lifetime of the browser tab.
      this.filters = new Map(filters.map(filter => [filter.id, filter]))
      this.rebuildSuggestions()

      let fnc = (a: Filter, b: Filter) => {
        if (a.category == b.category) {
          return a.label.localeCompare(b.label)
        }
        return a.category.localeCompare(b.category)
      }

      let configFilters = Array.from(this.filters.values()).sort(fnc)
      this.state.filters = this.customFilters.concat(configFilters)

      this.debSetState(this.state)
    }).catch(error => {
      if (!this.disposed) console.warn('[TopologyFilters] failed to refresh filters', error)
    }).finally(() => { this.filterRefreshInFlight = false })
  }

  private searchSuggestion(node: Node, links?: Link[]): TopologySearchEntry {
    const index = getMoldNetworkIndex(this.state.vmNetworkMap, this.state.vmDetailMap)
    const nic = matchMoldNIC(node, index)
    const networks = String(node.data?.Type || '').toLowerCase() === 'libvirt' ? moldVMNetworks(node, index) : nic ? [nic] : []
    const attrs = this.nodeAttrs?.(node)
    return topologySearchEntry(node, {
      label: nic?.ipAddress || this.nodeDisplayName(node, true),
      configuredFields: this.config.suggestions(),
      additionalAliases: networks.reduce((all, network) => all.concat([network.ipAddress, network.macAddress, network.networkName,
        network.nicId || '', network.networkId || '', network.vmUuid || '']), [] as string[]),
      icon: attrs?.icon, iconClass: attrs?.iconClass, href: attrs?.href,
      status: this.tc?.nodeObjectStatus?.(node, links),
      hidden: !this.topologyDisplayNodeVisible(node)
    })
  }

  private updateSuggestions(node: Node) {
    const entry = this.searchSuggestion(node), existing = this.state.suggestions.findIndex(item => item.id === node.id)
    if (existing >= 0 && JSON.stringify(this.state.suggestions[existing]) === JSON.stringify(entry)) return
    const suggestions = [...this.state.suggestions]
    if (existing >= 0) suggestions[existing] = entry
    else suggestions.push(entry)
    this.state.suggestions = suggestions
    this.debSetState(this.state)
  }

  private rebuildSuggestions() {
    const related = new Map<string, Link[]>()
    this.tc?.links?.forEach(link => [link.source.id, link.target.id].forEach(id => {
      const links = related.get(id) || []; links.push(link); related.set(id, links)
    }))
    this.state.suggestions = Array.from(this.tc?.nodes.values() || []).map(node => this.searchSuggestion(node, related.get(node.id) || []))
  }

  addNode(node: any): boolean {
    if (!this.tc) {
      return false
    }

    // ignore Type ofrule
    if (node.Metadata.Type === "ofrule") {
      return false
    }

    var tags = this.config.nodeTags(node.Metadata)

    let n = this.tc.addNode(node.ID, tags, node.Metadata, (n: Node): number => this.config.nodeAttrs(n).weight)
    if (!n.parent) this.tc.setParent(n, this.tc.root)

    this.updateSuggestions(n)

    this.debUpdateFilters()

    return true
  }

  updatedNode(node: any): boolean {
    if (!this.tc) {
      return false
    }
    if (!node.Metadata) {
      console.warn("no metadata found: " + node)
      return false
    }

    // ignore Type ofrule
    if (node.Metadata.Type === "ofrule") {
      return false
    }

    var n = this.tc.updateNode(node.ID, node.Metadata)
    if (!n) {
      return false
    }

    this.updateSuggestions(n)
    // eventually update the panels
    this.bumpRevision(node.ID)

    this.debUpdateFilters()

    return true
  }

  delNode(node: any): boolean {
    if (!this.tc) {
      return false
    }

    this.pendingTopologyEdges.removeForNode(node.ID)
    this.tc.delNode(node.ID)
    this.state.suggestions = this.state.suggestions.filter(entry => this.tc!.nodes.has(entry.id))
    this.debSetState(this.state)
    this.props.selection.filter(element => element.id === node.ID
      || (element.type === 'link' && (!this.tc!.links.has(element.id))))
      .forEach(element => this.props.unselectElement(element))
    this.debUpdateFilters()

    return true
  }

  addEdge(edge: any): boolean {
    if (!this.tc) {
      return false
    }

    let parent = this.tc.nodes.get(edge.Parent)
    let child = this.tc.nodes.get(edge.Child)

    if (!parent || !child) {
      // Do not lose a live relation when its endpoint is not installed yet.
      // It will be replayed as soon as either endpoint receives NodeAdded.
      this.pendingTopologyEdges.defer(edge)
      return false
    }

    this.pendingTopologyEdges.remove(edge.ID)
    this.tc.recordConnectionRelation?.(edge.ID, parent, child, edge.Metadata)

    if (parent && child) {
      const parentType = String(parent.data?.Type || "").toLowerCase()
      const childType = String(child.data?.Type || "").toLowerCase()
      const parentManager = String(parent.data?.Manager || "").toLowerCase()
      const childManager = String(child.data?.Manager || "").toLowerCase()
      const isKubernetesDetailRelation = (parentManager === "k8s" && KUBERNETES_DETAIL_ONLY_TYPES.has(parentType))
        || (childManager === "k8s" && KUBERNETES_DETAIL_ONLY_TYPES.has(childType))
        || (parentManager === "k8s" && KUBERNETES_INTERMEDIATE_RELATION_TYPES.has(parentType))
        || (childManager === "k8s" && KUBERNETES_INTERMEDIATE_RELATION_TYPES.has(childType))

      if (isKubernetesDetailRelation) {
        // Detail-only Kubernetes resources are intentionally excluded from the
        // execution topology. Their source edges must not create link layers,
        // routing toggles, or dynamic canvas nodes.
        return true
      }
      const isKubernetesPodPlacement = parentManager === "k8s"
        && childManager === "k8s"
        && ((parentType === "node" && childType === "pod") || (parentType === "pod" && childType === "node"))
      const isKubernetesPodClaimRelation = parentManager === "k8s"
        && childManager === "k8s"
        && ((parentType === "pod" && childType === "persistentvolumeclaim")
          || (parentType === "persistentvolumeclaim" && childType === "pod"))

      if (isKubernetesPodClaimRelation) {
        // Pod -> PVC is intentionally available only from Pod storage details.
        // It must not affect the StorageClass -> PVC -> PV topology hierarchy
        // and must not create an auxiliary canvas edge.
        return true
      } else if (isKubernetesPodPlacement) {
        // Scheduling is an auxiliary Node-Pod relation, never topology
        // ownership. Keeping it as a Link prevents expanding a Node from
        // creating Pod or Pod Group children.
        this.tc.addLink(edge.ID, parent, child, [edge.Metadata.RelationType], {
          ...edge.Metadata,
          KubernetesPlacementLink: true
        })
      } else if (this.config.isHierarchyLink(edge.Metadata)) {
        this.tc.setParent(child, parent)
      } else {
        this.tc.addLink(edge.ID, parent, child, [edge.Metadata.RelationType], edge.Metadata)
      }
    }

    return true
  }

  private replayPendingTopologyEdges(endpointNodeID?: string): boolean {
    if (!this.tc) return false
    return this.pendingTopologyEdges.replayReady(
      nodeID => !!this.tc && this.tc.nodes.has(nodeID),
      edge => this.addEdge(edge),
      endpointNodeID
    ) > 0
  }

  private reconcileKubernetesWorkloadHierarchy() {
    if (!this.tc) return
    const nodes = Array.from(this.tc.nodes.values())
    const isKubernetes = (node: Node) => String(node.data?.Manager || "").toLowerCase() === "k8s"
    const clusters = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "cluster")
    const workloads = nodes.filter(node => isKubernetes(node) && KUBERNETES_WORKLOAD_TYPES.has(String(node.data?.Type || "").toLowerCase()))
    const namespaces = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "namespace")
    const pods = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "pod")
    const kubernetesNodes = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "node")
    const storageClasses = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "storageclass")
    const persistentVolumeClaims = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "persistentvolumeclaim")
    const persistentVolumes = nodes.filter(node => isKubernetes(node) && String(node.data?.Type || "").toLowerCase() === "persistentvolume")
    clusters.forEach(clusterNode => {
      const keys = [
        clusterNode.id,
        clusterNode.data?.Name,
        clusterNode.data?.ClusterID,
        clusterNode.data?.ClusterId,
        clusterNode.data?.ClusterName,
        clusterNode.data?.K8s?.ClusterID,
        clusterNode.data?.K8s?.ClusterName
      ].map(value => String(value || '').trim().toLowerCase()).filter(Boolean)
      const configured = this.state.kubernetesClusters.find(cluster =>
        [cluster.id, cluster.name]
          .map(value => String(value || '').trim().toLowerCase())
          .some(value => !!value && keys.includes(value)))
      if (configured) {
        clusterNode.data.MoldClusterState = configured.state
        clusterNode.data.MoldClusterID = configured.id
      }
    })
    const clusterKeys = (node: Node): string[] => {
      const type = String(node.data?.Type || "").toLowerCase()
      return [
        node.data?.ClusterID,
        node.data?.ClusterId,
        node.data?.ClusterName,
        node.data?.K8s?.ClusterID,
        node.data?.K8s?.ClusterName,
        type === "cluster" ? node.id : "",
        type === "cluster" ? node.data?.Name : ""
      ].map(value => String(value || "").trim().toLowerCase()).filter(Boolean)
    }
    const sameCluster = (left: Node, right: Node): boolean => {
      const leftKeys = clusterKeys(left)
      const rightKeys = clusterKeys(right)
      return leftKeys.length > 0 && rightKeys.length > 0 && leftKeys.some(key => rightKeys.indexOf(key) >= 0)
    }
    const namespaceName = (node: Node) => String(
      node.data?.K8s?.Namespace
      || node.data?.K8s?.namespace
      || node.data?.Namespace
      || node.data?.namespace
      || node.data?.K8s?.Extra?.ObjectMeta?.Namespace
      || node.data?.K8s?.Extra?.ObjectMeta?.namespace
      || node.data?.K8s?.Extra?.metadata?.namespace
      || ""
    )
    const setParent = (child: Node, parent?: Node) => {
      if (parent && child.parent !== parent) this.tc!.setParent(child, parent)
    }

    namespaces.forEach(namespace => {
      const existingCluster = String(namespace.parent?.data?.Manager || "").toLowerCase() === "k8s"
        && String(namespace.parent?.data?.Type || "").toLowerCase() === "cluster"
        ? namespace.parent
        : undefined
      const cluster = existingCluster || clusters.find(item => sameCluster(item, namespace))
      setParent(namespace, cluster || this.tc!.root)
    })

    kubernetesNodes.forEach(kubernetesNode => {
      const cluster = clusters.find(item => sameCluster(item, kubernetesNode))
      setParent(kubernetesNode, cluster || this.tc!.root)
    })

    // Controllers are presented as one flat Namespace layer. Owner chains such as
    // CronJob -> Job and Deployment -> ReplicaSet remain source metadata used for
    // relation calculation instead of becoming extra topology depth.
    workloads.forEach(workload => {
      const existingNamespace = String(workload.parent?.data?.Manager || "").toLowerCase() === "k8s"
        && String(workload.parent?.data?.Type || "").toLowerCase() === "namespace"
        ? workload.parent
        : undefined
      const namespace = existingNamespace || namespaces.find(item => sameCluster(item, workload) && String(item.data?.Name || item.data?.K8s?.Name || "") === namespaceName(workload))
      setParent(workload, namespace || this.tc!.root)
    })

    pods.forEach(pod => {
      const workload = resolveKubernetesPodController(pod, nodes)
      pod.data.TopologyWorkloadControllerID = workload?.id || ""
      // Preserve the verified scope even when the intermediate owner (such as
      // a ReplicaSet) is absent from the collected graph. Explicit navigation
      // can then expand Cluster -> Namespace -> Pod instead of displaying an
      // isolated root-level card. Never infer a Workload from a similar name.
      const namespace = namespaces.find(item => sameCluster(item, pod)
        && String(item.data?.Name || item.data?.K8s?.Name || "") === namespaceName(pod))
      const cluster = clusters.find(item => sameCluster(item, pod))
      setParent(pod, workload || namespace || cluster || this.tc!.root)
    })

    const resourceName = (node: Node): string => String(
      node.data?.Name
      || node.data?.name
      || node.data?.K8s?.Name
      || node.data?.K8s?.name
      || node.data?.K8s?.Extra?.ObjectMeta?.Name
      || node.data?.K8s?.Extra?.ObjectMeta?.name
      || node.data?.K8s?.Extra?.metadata?.name
      || ""
    )
    const firstStorageValue = (node: Node, paths: string[]): string => {
      const read = (source: any, path: string): any => path.split(".").reduce((value, key) => value == null ? undefined : value[key], source)
      for (const path of paths) {
        const value = read(node.data, path)
        if (value !== undefined && value !== null && value !== "") return String(value)
      }
      return ""
    }

    // Storage is a separate branch from the Namespace -> Workload -> Pod
    // execution hierarchy. The display order favors navigation:
    // StorageClass -> PVC -> bound PV.
    storageClasses.forEach(storageClass => {
      const cluster = clusters.find(item => sameCluster(item, storageClass))
      setParent(storageClass, cluster || this.tc!.root)
    })
    persistentVolumeClaims.forEach(claim => {
      const storageClassName = firstStorageValue(claim, [
        "K8s.Extra.Spec.StorageClassName",
        "K8s.Extra.Spec.storageClassName",
        "K8s.Extra.spec.storageClassName",
        "K8s.Spec.StorageClassName",
        "K8s.Spec.storageClassName",
        "Spec.StorageClassName",
        "spec.storageClassName",
        "StorageClassName",
        "storageClassName"
      ])
      const storageClass = storageClasses.find(item => sameCluster(item, claim) && resourceName(item) === storageClassName)
      const cluster = clusters.find(item => sameCluster(item, claim))
      setParent(claim, storageClass || cluster || this.tc!.root)
    })
    const boundClaims = new Map(kubernetesStorageBindings(nodes).map(pair => [pair.target, pair.source]))
    persistentVolumes.forEach(volume => {
      const boundClaim = boundClaims.get(volume)
      const storageClassName = firstStorageValue(volume, [
        "K8s.Extra.Spec.StorageClassName",
        "K8s.Extra.Spec.storageClassName",
        "K8s.Extra.spec.storageClassName",
        "K8s.Spec.StorageClassName",
        "K8s.Spec.storageClassName",
        "Spec.StorageClassName",
        "spec.storageClassName",
        "StorageClassName",
        "storageClassName"
      ])
      const storageClass = storageClasses.find(item => sameCluster(item, volume) && resourceName(item) === storageClassName)
      const cluster = clusters.find(item => sameCluster(item, volume))
      setParent(volume, boundClaim || storageClass || cluster || this.tc!.root)
    })
  }

  private kubernetesTopologyNodeVisible(node: Node): boolean {
    // Tag filtering is the primary layer switch, but legacy/synthetic K8s
    // objects can have an incomplete Manager/tag. Keep a final visibility
    // guard here so Pod/Workload/Namespace rows can never leak into the
    // Infrastructure layer.
    if (!isTopologyNodeVisibleInLayer(node.data, node.tags, this.isKubernetesLayerActive())) return false
    if (!isKubernetesTopologyData(node.data, node.tags)) return true
    const type = String(node.data?.Type || "").toLowerCase()
    if (type !== "cluster" && kubernetesTopologyHasInactiveClusterAncestor(node)) return false
    if (KUBERNETES_INTERMEDIATE_RELATION_TYPES.has(type)) return false
    if (type === "cluster" || type === "node" || type === "namespace") return true
    if (KUBERNETES_WORKLOAD_TYPES.has(type)) return true
    if (type === "pod") {
      // An explicitly selected current Pod must remain reachable even when
      // its controller chain has not been collected. Keep its real parent;
      // selection must not invent a Workload ownership relationship.
      return isCurrentKubernetesPod(node) && (!!node.data?.TopologyWorkloadControllerID || node.state.selected)
    }
    if (type === "storageclass" || type === "persistentvolumeclaim" || type === "persistentvolume") return true
    // Logical/relationship resources remain addressable by resource explorers
    // and detail panels, but are never rendered in the base topology.
    return false
  }

  private topologyDisplayNodeVisible(node: Node): boolean {
    if (this.isKubernetesLayerActive()) return true
    return !this.state.topologyDisplayOptions.hideDownNodes || !isTopologyDownNode(node)
  }

  private setTopologyDisplayOption<K extends keyof TopologyDisplayOptions>(key: K, value: TopologyDisplayOptions[K]) {
    this.setState(prevState => ({
      topologyDisplayOptions: {
        ...prevState.topologyDisplayOptions,
        [key]: value
      }
    }), () => {
      saveTopologyDisplayOptions(this.state.topologyDisplayOptions)
      if (key === 'hideDownNodes') {
        if (this.tc) this.tc.refreshDisplayFilters()
        this.rebuildSuggestions()
        this.setState({ suggestions: this.state.suggestions })
      }
    })
  }

  updatedEdge(edge: any): boolean {
    if (!this.tc) {
      return false
    }

    if (this.config.isHierarchyLink(edge.Metadata) || this.pendingTopologyEdges.has(edge.ID)) {
      // Hierarchy edges are represented by Node.parent, not by Topology.links.
      // Re-apply the full edge so an endpoint/relation update cannot leave a
      // stale root-level switch port behind.
      return this.addEdge(edge)
    }

    const source = this.tc.nodes.get(edge.Parent), target = this.tc.nodes.get(edge.Child)
    if (source && target) this.tc.recordConnectionRelation?.(edge.ID, source, target, edge.Metadata)
    this.tc.updateLink(edge.ID, edge.Metadata)

    return true
  }

  delEdge(edge: any): boolean {
    if (!this.tc) {
      return false
    }

    this.tc.forgetConnectionRelation?.(edge.ID)
    this.pendingTopologyEdges.remove(edge.ID)

    if (this.config.isHierarchyLink(edge.Metadata)) {
      const child = this.tc.nodes.get(edge.Child)
      // Only detach the relationship being deleted. A newer ownership edge
      // may already have moved the child to another parent.
      if (child && child.parent && child.parent.id === edge.Parent) {
        this.tc.setParent(child, this.tc.root)
      }
    } else {
      this.tc.delLink(edge.ID)
    }

    return true
  }

  parseTopology(data: { Nodes: any, Edges: any }) {
    if (!this.tc) {
      return
    }

    if (!data.Nodes) {
      return
    }

    // first add all the nodes
    for (let node of data.Nodes) {
      this.addNode(node)
    }

    if (data.Edges) {
      // then add ownership links
      for (let edge of data.Edges) {
        if (edge.Metadata.RelationType === "ownership") {
          this.addEdge(edge)
        }
      }

      // finally add remaining links
      // then add ownership links
      for (let edge of data.Edges) {
        if (edge.Metadata.RelationType !== "ownership") {
          this.addEdge(edge)
        }
      }
    }

    this.reconcileKubernetesWorkloadHierarchy()
    this.reconcileManualPortMappingLinks()

    if (this.initialTopologyLayerPending) {
      // Kubernetes remains selectable while collection is empty or loading.
      const initialTag = this.state.initialTopologyLayer === "kubernetes"
        ? "kubernetes"
        : this.config.defaultNodeTag()
      this.tc.activeNodeTag(initialTag)
      this.initialTopologyLayerPending = false
      this.nextTag = ""
    } else if (this.nextTag) {
      this.tc.activeNodeTag(this.nextTag)
      this.nextTag = ""
    } else {
      this.tc.activeNodeTag(this.activeNodeTagName())
    }

    this.state.nodeTagStates = this.tc.nodeTagStates
    this.debSetState(this.state)

    this.updateFilters()

    // The initial layer switch removes non-layer nodes with a D3 transition.
    // Fit only after that render settles so a refresh uses the visible layer's
    // final bounds instead of the temporary all-node bounding box.
    this.tc.zoomFitAfterRender()
    this.pruneRecentViewedNodes()
  }

  nodeAttrs(node: Node): NodeAttrs {
    var attrs = this.config.nodeAttrs(node)
    if (node.data.State) {
      attrs.classes.push(node.data.State.toLowerCase())
    }

    return attrs
  }

  linkAttrs(link: Link): LinkAttrs {
    return this.config.linkAttrs(link)
  }

  onNodeSelected(node: Node, active: boolean, showDetails = true) {
    if (active) {
      this.recordSelectionHistory(node)
      this.props.selectElement(node)
      this.addRecentViewedNode(node)
      if (showDetails) this.openSelection()
      this.syncGroupVisibleNodeIDs()
    } else {
      if (this.tc) {
        this.tc.pinNode(node, false)
      }
      this.props.unselectElement(node)
      this.syncGroupVisibleNodeIDs()
    }
  }

  private recordSelectionHistory(node: Node) {
    // Synthetic group nodes are navigation containers rather than real
    // resources. Keep the quick-back stack focused on actual topology nodes.
    if (this.selectionHistoryNavigating || !this.tc || !this.tc.nodes.has(node.id)) return
    const item: SelectionHistoryItem = { id: node.id, name: this.nodeDisplayName(node) }
    this.setState((currentState) => {
      const next = appendSelectionHistoryAt(
        currentState.selectionHistory,
        currentState.selectionHistoryIndex,
        item
      )
      return { selectionHistory: next.history, selectionHistoryIndex: next.index }
    })
  }

  private previousSelection() {
    if (!this.tc) return undefined
    return previousSelectionTarget(
      this.state.selectionHistory,
      this.state.selectionHistoryIndex,
      id => !!this.tc && this.tc.nodes.has(id)
    )
  }

  private nextSelection() {
    if (!this.tc) return undefined
    return nextSelectionTarget(
      this.state.selectionHistory,
      this.state.selectionHistoryIndex,
      id => !!this.tc && this.tc.nodes.has(id)
    )
  }

  private navigateToPreviousSelection() {
    if (!this.tc) return
    const target = this.previousSelection()
    if (!target) return
    this.setState({ selectionHistoryIndex: target.index }, () => {
      if (!this.tc || !this.tc.nodes.has(target.item.id)) {
        this.navigateToPreviousSelection()
        return
      }
      this.selectionHistoryNavigating = true
      try {
        this.syncTopologyNodeTagForNodes([target.item.id])
        this.tc.navigateConnectedResources([target.item.id], undefined, true)
        this.openSelection()
      } finally {
        this.selectionHistoryNavigating = false
      }
    })
  }

  private navigateToNextSelection() {
    if (!this.tc) return
    const target = this.nextSelection()
    if (!target) return
    this.setState({ selectionHistoryIndex: target.index }, () => {
      if (!this.tc || !this.tc.nodes.has(target.item.id)) {
        this.navigateToNextSelection()
        return
      }
      this.selectionHistoryNavigating = true
      try {
        this.syncTopologyNodeTagForNodes([target.item.id])
        this.tc.navigateConnectedResources([target.item.id], undefined, true)
        this.openSelection()
      } finally {
        this.selectionHistoryNavigating = false
      }
    })
  }

  private captureRelationshipSelection = () => ({
    items: this.props.selection.map(({ id, type }) => ({ id, type })),
    panelOpen: this.state.isSelectionOpen
  })

  private restoreRelationshipSelection = (selection: Array<Node | Link>, panelOpen: boolean) => {
    this.props.restoreSelection(selection)
    this.setState({
      isSelectionOpen: panelOpen,
      groupVisibleNodeIDs: this.tc ? this.tc.groupVisibleNodeIDs() : new Set<string>()
    })
  }

  onLinkSelected(link: Link, active: boolean) {
    if (active) {
      this.props.selectElement(link)
      this.openSelection()
    } else {
      this.props.unselectElement(link)
    }
  }

  sortNodesFnc(a: Node, b: Node) {
    return this.config.nodeSortFnc(a, b)
  }

  _refreshTopology() {
    if (this.tc) {
      this.reconcileManualPortMappingLinks()
      this.reconcileKubernetesWorkloadHierarchy()
      this.tc.refreshLiveTopology()
      this.pruneRecentViewedNodes()
      if (this.state.isEventHistoryOpen || this.state.isProblemsOpen) this.forceUpdate()
    }
  }

  onWebSocketMessage(msg: string) {
    var data: { Type: string, Obj: any } = JSON.parse(msg)
    switch (data.Type) {
      case "SyncReply":
        this.state.suggestions = []
        // SyncReply is authoritative; pending events from the previous graph
        // snapshot must never be replayed into the rebuilt tree.
        this.pendingTopologyEdges.clear()
        if (this.tc) {
          if (!this.initialTopologyLayerPending && !this.nextTag) {
            this.nextTag = this.activeNodeTagName()
          }
          // Install an authoritative snapshot before rendering. Painting the
          // empty reset tree only to replace it in the same task wastes a pass.
          this.tc.resetTree(true, Array.isArray(data.Obj?.Nodes))
          try {
            this.parseTopology(data.Obj)
          } finally {
            this.tc.completeTopologySync()
          }
        }
        this.synced = true
        this.externalObjectGraphReady = true
        // An authoritative refresh replaces the graph and its explorer state.
        // Re-resolve the URL against that snapshot instead of reusing old IDs.
        this.externalObjectApplied = false
        this.applyExternalObjectNavigation()
        this.refreshManualPortMappingLinks()
        if (this.state.isEventHistoryOpen || this.state.isProblemsOpen) this.forceUpdate()
        break
      case "NodeAdded":
        if (!this.synced) {
          return
        }
        if (this.addNode(data.Obj)) {
          this.replayPendingTopologyEdges(data.Obj.ID)
          this.refreshTopology()
        }
        break
      case "NodeUpdated":
        if (!this.synced) {
          return
        }

        if (this.updatedNode(data.Obj)) {
          this.refreshTopology()
        }
        break
      case "NodeDeleted":
        if (!this.synced) {
          return
        }
        if (this.delNode(data.Obj)) {
          this.refreshTopology()
        }
        break
      case "EdgeAdded":
        if (!this.synced) {
          return
        }
        if (String(data.Obj?.Metadata?.RelationType || '').toLowerCase() !== 'ownership') {
          this.scheduleManualPortMappingRefresh()
        }
        if (this.addEdge(data.Obj)) {
          this.refreshTopology()

          if (this.tc) {
            this.state.linkTagStates = this.tc.linkTagStates
            this.debSetState(this.state)
          }
        }
        break
      case "EdgeUpdated":
        if (!this.synced) {
          return
        }

        if (String(data.Obj?.Metadata?.RelationType || '').toLowerCase() !== 'ownership') {
          this.scheduleManualPortMappingRefresh()
        }

        if (this.updatedEdge(data.Obj)) {
          this.refreshTopology()
        }
        break
      case "EdgeDeleted":
        if (!this.synced) {
          return
        }
        if (this.delEdge(data.Obj)) {
          this.refreshTopology()
        }
        break
      default:
        break
    }
  }

  onWebSocketClose() {
    if (this.disposed) return
    this.connected = false
    if (!this.connectionInterrupted) {
      this.connectionInterrupted = true
      this.showAppNotification('error', { title: 'Netdive 서버 연결 끊김',
        description: '브라우저와 Netdive 서버의 실시간 연결이 끊겼습니다. 자동 재연결을 시도합니다.' }, { connectionState: 'disconnected' })
    }

    this.state.appVersion = ""
    this.setState(this.state)

    this.synced = false

    // check if still authenticated
    this.checkAuth()
  }

  checkAuth() {
    var conf = new Configuration({ basePath: this.props.session.endpoint + "/api", accessToken: this.props.session.token })
    var api = new StatusApi(conf)

    api.getStatus().catch(err => {
      if (err.status === 401) {
        this.logout()
      }
    })
  }

  getAppVersion() {
    var conf = new Configuration({ basePath: this.props.session.endpoint + "/api", accessToken: this.props.session.token })
    var api = new APIInfoApi(conf)

    api.getApi().then(data => {
      this.state.appVersion = data.Version || ""
      this.setState(this.state)
    })
  }

  sendMessage(data: any) {
    if (this.websocket) {
      this.websocket.sendMessage(JSON.stringify(data))
    }
  }

  setWSContext(context: WSContext) {
    this.state.wsContext = context
    this.setState(this.state)
    this.sync()
  }

  setGremlinFilter(gremlin: string) {
    if (this.state.wsContext.GremlinFilter !== gremlin) {
      this.state.wsContext.GremlinFilter = gremlin
      this.setWSContext(this.state.wsContext)
    }
  }

  sync() {
    if (!this.tc || !this.connected) {
      return
    }

    this.nextTag = this.activeNodeTagName()

    var obj = {}
    if (this.state.wsContext.GremlinFilter) {
      obj["GremlinFilter"]
    }
    if (this.state.wsContext.Time) {
      obj["Time"] = this.state.wsContext.Time
    }

    this.tc.beginTopologyLoad()
    this.topologyMessages?.beforeNextPaint()
    // then reset the topology view and re-sync
    var msg = { "Namespace": "Graph", "Type": "SyncRequest", "Obj": obj }
    this.sendMessage(msg)
  }

  onWebSocketOpen() {
    if (this.disposed) return
    this.connected = true
    if (this.connectionInterrupted) {
      this.showAppNotification('success', { title: 'Netdive 서버 연결 복구',
        description: '브라우저와 Netdive 서버의 실시간 연결이 복구되었습니다.' }, { connectionState: 'connected' })
    }
    this.connectionInterrupted = false

    if (!this.tc) {
      return
    }

    if (!this.applyDefaultFilter()) {
      this.sync()
    }

    // set API configuration
    this.apiConf = new Configuration({ basePath: this.props.session.endpoint + "/api", accessToken: this.props.session.token })

    this.getAppVersion()
  }

  private showAppNotification(type: NotificationTone, options: Parameters<typeof antNotification.open>[0],
    history: Pick<AppNotification, 'moldState' | 'connectionState'> & { occurredAt?: number } = {}) {
    if (!this.props.dataURL) recordAppNotification(this.props.session, {
      title: notificationText(options.title || options.message), description: notificationText(options.description), tone: type, ...history
    })
    antNotification[type]({ placement: 'bottomRight', closable: { 'aria-label': '알림 닫기' }, ...options })
  }

  notify(msg, variant) {
    this.showAppNotification(variant, { title: msg, duration: 1 })
  }

  onLinkTagStateChange(event) {
    this.cycleLinkTagState(event.target.value)
  }

  private cycleLinkTagState(tag: string) {
    if (!this.tc) {
      return
    }

    switch (this.tc.linkTagStates.get(tag)) {
      case LinkTagState.Hidden:
        this.tc.setLinkTagState(tag, LinkTagState.EventBased)
        break
      case LinkTagState.EventBased:
        this.tc.setLinkTagState(tag, LinkTagState.Visible)
        break
      case LinkTagState.Visible:
        this.tc.setLinkTagState(tag, LinkTagState.Hidden)
        break
    }
  }

  private linkTagMeta(tag: string) {
    const normalized = tag.toLowerCase()
    const meta: { [key: string]: { key: string, name: string, summary: string, description: string, badge?: string } } = {
      layer2: {
        key: "L2",
        name: translate("connectionDisplayLayer2Name"),
        summary: "Layer 2",
        description: translate("connectionDisplayLayer2Description"),
        badge: translate("connectionDisplayPhysicalBadge")
      },
      vlayer2: {
        key: "vL2",
        name: translate("connectionDisplayVLayer2Name"),
        summary: "Virtual Layer 2",
        description: translate("connectionDisplayVLayer2Description"),
        badge: translate("connectionDisplayVirtualBadge")
      },
      node: {
        key: "Node",
        name: translate("connectionDisplayNodeName"),
        summary: translate("connectionDisplayRelatedResourceSummary"),
        description: translate("connectionDisplayNodeDescription"),
        badge: "K8s"
      },
      daemonset: {
        key: "DaemonSet",
        name: translate("connectionDisplayDaemonSetName"),
        summary: translate("connectionDisplayPodNodeSummary"),
        description: translate("connectionDisplayDaemonSetDescription"),
        badge: "K8s"
      }
    }
    return meta[normalized] || {
      key: tag,
      name: translate("connectionDisplayGenericLayerNamePattern").replace("{name}", translate(tag)),
      summary: translate("connectionDisplayAdditionalLayerSummary"),
      description: translate("connectionDisplayAdditionalLayerDescription")
    }
  }

  private orderedLinkTagsForActiveLayer(): string[] {
    const tags = Array.from(this.state.linkTagStates.keys())
    const preferred = this.isKubernetesLayerActive()
      ? ["node", "daemonset"]
      : ["layer2", "vlayer2"]
    const preferredSet = new Set(preferred)
    const infraSet = new Set(["layer2", "vlayer2"])
    const kubernetesSet = new Set([
      "cluster",
      "namespace",
      "node",
      "pod",
      "deployment",
      "daemonset",
      "statefulset"
    ])
    const normalizedToTag = new Map(tags.map((tag) => [tag.toLowerCase(), tag]))
    const ordered = preferred
      .map((tag) => normalizedToTag.get(tag))
      .filter((tag): tag is string => !!tag)
    const extras = tags.filter((tag) => {
      const normalized = tag.toLowerCase()
      if (preferredSet.has(normalized)) {
        return false
      }
      return this.isKubernetesLayerActive() ? !infraSet.has(normalized) : !kubernetesSet.has(normalized)
    })
    return ordered.concat(extras)
  }

  private linkTagStateInfo(state: LinkTagState | undefined) {
    switch (state) {
      case LinkTagState.Visible:
        return {
          icon: "V",
          label: translate("connectionDisplayVisibleLabel"),
          description: translate("connectionDisplayVisibleDescription"),
          className: "visible"
        }
      case LinkTagState.EventBased:
        return {
          icon: "-",
          label: translate("connectionDisplayRelatedLabel"),
          description: translate("connectionDisplayRelatedDescription"),
          className: "event"
        }
      default:
        return {
          icon: "",
          label: translate("connectionDisplayHiddenLabel"),
          description: translate("connectionDisplayHiddenDescription"),
          className: "hidden"
        }
    }
  }

  private renderLinkUsageDiagram(classes: any, mode: "event" | "visible" | "hidden") {
    const active = mode === "visible" ? [1, 2, 3, 4, 5] : mode === "event" ? [2, 3, 4] : [3]
    const lineClass = (index: number) => active.indexOf(index) !== -1 ? classes.linkUsageLineActive : classes.linkUsageLineMuted
    const nodeClass = (index: number) => active.indexOf(index) !== -1 ? classes.linkUsageNodeActive : classes.linkUsageNodeMuted
    return (
      <svg className={classes.linkUsageDiagram} viewBox="0 0 120 64" aria-hidden="true">
        <line x1="24" y1="18" x2="58" y2="32" className={lineClass(2)} />
        <line x1="24" y1="48" x2="58" y2="32" className={lineClass(3)} />
        <line x1="58" y1="32" x2="96" y2="18" className={lineClass(4)} />
        <line x1="58" y1="32" x2="96" y2="48" className={lineClass(5)} />
        <circle cx="24" cy="18" r="6" className={nodeClass(1)} />
        <circle cx="24" cy="48" r="6" className={nodeClass(2)} />
        <circle cx="58" cy="32" r="8" className={classes.linkUsageNodeSelected} />
        <circle cx="96" cy="18" r="6" className={nodeClass(4)} />
        <circle cx="96" cy="48" r="6" className={nodeClass(5)} />
      </svg>
    )
  }

  private renderLinkUsageExamples(classes: any) {
    const examples = [
      {
        mode: "event" as const,
        state: LinkTagState.EventBased,
        title: translate("connectionDisplayUsageRelatedTitle"),
        points: [translate("connectionDisplayUsageRelatedPoint1"), translate("connectionDisplayUsageRelatedPoint2")]
      },
      {
        mode: "visible" as const,
        state: LinkTagState.Visible,
        title: translate("connectionDisplayUsageVisibleTitle"),
        points: [translate("connectionDisplayUsageVisiblePoint1"), translate("connectionDisplayUsageVisiblePoint2")]
      },
      {
        mode: "hidden" as const,
        state: LinkTagState.Hidden,
        title: translate("connectionDisplayUsageHiddenTitle"),
        points: [translate("connectionDisplayUsageHiddenPoint1"), translate("connectionDisplayUsageHiddenPoint2")]
      }
    ]

    return (
      <div className={classes.linkTagsUsageExamples}>
        <button
          type="button"
          className={classes.linkTagsUsageToggle}
          onClick={() => this.setState({ isLinkTagExamplesOpen: !this.state.isLinkTagExamplesOpen })}>
          <span>{translate("connectionDisplayUsageToggle")}</span>
          {this.state.isLinkTagExamplesOpen ? <UnfoldLessIcon fontSize="small" /> : <UnfoldMoreIcon fontSize="small" />}
        </button>
        {this.state.isLinkTagExamplesOpen &&
          <div className={classes.linkTagsUsageGrid}>
            {examples.map((example) => {
              const stateInfo = this.linkTagStateInfo(example.state)
              return (
                <div key={example.mode} className={classes.linkTagsUsageCard}>
                  <div className={classes.linkTagsUsageHeader}>
                    <span className={clsx(classes.linkLayerStateIcon, classes[`linkLayerStateIcon${stateInfo.className}`])}>
                      {stateInfo.icon}
                    </span>
                    <strong>{example.title}</strong>
                  </div>
                  {this.renderLinkUsageDiagram(classes, example.mode)}
                  <ul>
                    {example.points.map((point) => <li key={point}>{point}</li>)}
                  </ul>
                </div>
              )
            })}
          </div>
        }
      </div>
    )
  }

  private primaryCompactLinkTag(tags: string[]) {
    return tags.find((tag) => this.state.linkTagStates.get(tag) !== LinkTagState.Hidden) || tags[0] || ""
  }

  private compactLinkRangeLabel(tag: string) {
    const state = this.state.linkTagStates.get(tag)
    if (state === LinkTagState.Visible) {
      return translate("connectionDisplayVisibleShort")
    }
    if (state === LinkTagState.EventBased) {
      return translate("connectionDisplayRelatedShort")
    }
    return translate("connectionDisplayHiddenShort")
  }

  private compactLinkLayerLabel(tag: string) {
    const meta = this.linkTagMeta(tag)
    const normalized = tag.toLowerCase()
    if (normalized === "layer2") {
      return "L2"
    }
    if (normalized === "vlayer2") {
      return "vL2"
    }
    return meta.key
  }

  private compactLinkLayerDescription() {
    return this.isKubernetesLayerActive()
      ? translate("connectionDisplayKubernetesDescription")
      : translate("connectionDisplayInfrastructureDescription")
  }

  private connectionDisplaySummary(tags: string[]) {
    const primaryTag = this.primaryCompactLinkTag(tags)
    if (!primaryTag) {
      return translate("loading")
    }
    return `${this.compactLinkLayerLabel(primaryTag)} · ${this.compactLinkRangeLabel(primaryTag)}`
  }

  private selectCompactLinkTag(tag: string, tags: string[]) {
    if (!this.tc) {
      return
    }
    tags.forEach((candidate) => {
      this.tc!.setLinkTagState(candidate, candidate === tag ? LinkTagState.EventBased : LinkTagState.Hidden)
    })
  }

  private setCompactLinkRange(tag: string, state: LinkTagState) {
    if (!this.tc || !tag) {
      return
    }
    this.tc.setLinkTagState(tag, state)
  }

  private renderCompactLinkTagControls(classes: any, tags: string[]) {
    const primaryTag = this.primaryCompactLinkTag(tags)
    const activeState = this.state.linkTagStates.get(primaryTag) || LinkTagState.Hidden
    const rangeOptions = [
      {
        state: LinkTagState.EventBased,
        label: translate("connectionDisplayRelatedShort"),
        tooltip: translate("connectionDisplayRelatedTooltip")
      },
      {
        state: LinkTagState.Visible,
        label: translate("connectionDisplayVisibleShort"),
        tooltip: translate("connectionDisplayVisibleDescription")
      },
      {
        state: LinkTagState.Hidden,
        label: translate("connectionDisplayHiddenShort"),
        tooltip: translate("connectionDisplayHiddenDescription")
      }
    ]

    return (
      <div className={classes.linkTagsCompactBody}>
        <div className={classes.linkTagsCompactRow}>
          <span className={classes.linkTagsCompactRowLabel}>계층</span>
          <div className={classes.linkTagsCompactSegment}>
            {tags.map((tag) => {
              const meta = this.linkTagMeta(tag)
              const isActive = tag === primaryTag
              return (
                <Tooltip key={tag} title={meta.description}>
                  <button
                    type="button"
                    className={clsx(classes.linkTagsCompactControl, isActive && classes.linkTagsCompactControlActive)}
                    onClick={(event) => {
                      event.stopPropagation()
                      this.selectCompactLinkTag(tag, tags)
                    }}>
                    {this.compactLinkLayerLabel(tag)}
                  </button>
                </Tooltip>
              )
            })}
          </div>
        </div>
        <div className={classes.linkTagsCompactDivider} />
        <div className={classes.linkTagsCompactRow}>
          <span className={classes.linkTagsCompactRowLabel}>{translate("connectionDisplayRangeTitle")}</span>
          <div className={classes.linkTagsCompactSegment}>
            {rangeOptions.map((option) => (
              <Tooltip key={option.label} title={option.tooltip}>
                <button
                  type="button"
                  className={clsx(classes.linkTagsCompactControl, activeState === option.state && classes.linkTagsCompactControlActive)}
                  onClick={(event) => {
                    event.stopPropagation()
                    this.setCompactLinkRange(primaryTag, option.state)
                  }}>
                  {option.label}
                </button>
              </Tooltip>
            ))}
          </div>
        </div>
      </div>
    )
  }

  private additionalLinkTagCount(tags: string[]) {
    const baseCount = this.isKubernetesLayerActive() ? 3 : 2
    return Math.max(0, tags.length - baseCount)
  }

  onLinkTagChange(tags: Map<string, LinkTagState>) {
    this.state.linkTagStates = tags
    this.debSetState(this.state)
  }

  onSearchChange(selected: Array<string>) {
    if (!this.tc) {
      return
    }

    const matchedNodes = this.searchTopologyNodes(selected)
    this.syncTopologyNodeTagForNodes(matchedNodes.map(node => node.id))
    this.tc.unpinNodes()
    matchedNodes.forEach(node => {
      if (this.tc) {
        this.tc.pinNode(node, true)
      }
    })
  }

  onSearchSelect(id: string) {
    // Use the ordinary selection callback so details and view history stay in sync.
    const node = this.tc?.nodes.get(id)
    if (!node || !this.tc) return
    // A previous multi-search pin may belong to another layer.
    this.syncTopologyNodeTagForNodes([id])
    this.tc.pinNode(node, true)
    this.tc.selectNode(id, true)
  }

  private searchTopologyNodes(values: string[]): Node[] {
    if (!this.tc) {
      return []
    }
    const terms = values
      .filter((value) => typeof value === "string")
      .map((value) => value.trim())
      .filter((value, index, array) => !!value && array.indexOf(value) === index)
    if (terms.length === 0) {
      return []
    }

    const matched = new Map<string, Node>()
    const rank = createTopologySearchIndex(this.state.suggestions)
    for (const term of terms) {
      const direct = this.tc.nodes.get(term)
      if (direct) { matched.set(direct.id, direct); continue }
      const normalized = normalizeTopologySearch(term)
      const exact = this.state.suggestions.filter(entry => entry.aliases.some(alias => normalizeTopologySearch(alias) === normalized))
      const entries = exact.length ? exact : rank(term).map(match => match.entry)
      entries.forEach(entry => { const node = this.tc!.nodes.get(entry.id); if (node) matched.set(node.id, node) })
    }
    return Array.from(matched.values())
  }

  subscriberURL(): string {
    var url = new URL(`/ws/subscriber?x-client-type=webui&x-auth-token=${this.props.session.token}`, this.props.session.endpoint)
    if (url.protocol.startsWith('https')) {
      url.protocol = 'wss:'
    } else {
      url.protocol = 'ws'
    }

    return url.toString()
  }

  openMenu(id: string, event: React.MouseEvent<HTMLElement>) {
    this.state.anchorEl.set(id, event.currentTarget)
    this.setState(this.state)
  }

  closeMenu(id) {
    this.state.anchorEl.set(id, null)
    this.setState(this.state)
  }

  logout() {
    this.props.closeSession()
    this.props.history.push('/login', { from: safeLocalReturn(this.props.history.location.pathname + this.props.history.location.search) })
  }

  activeNodeTag(tag: string) {
    if (!this.tc) {
      return
    }

    const layerChanged = tag !== this.activeNodeTagName()
    if (layerChanged) {
      this.clearSelectionForLayerChange()
    }

    this.tc.activeNodeTag(tag)

    this.state.nodeTagStates = this.tc.nodeTagStates
    this.setState(this.state)
    this.pruneRecentViewedNodes()

    // An explicit layer selection restores Fit, including reselecting the
    // active layer. Background metric refreshes keep the user's viewport.
    this.tc.zoomFitAfterRender()
  }

  private activeNodeTagName(): string {
    for (const [tag, active] of this.state.nodeTagStates.entries()) {
      if (active) {
        return tag
      }
    }
    return this.config.defaultNodeTag()
  }

  private isKubernetesLayerActive(): boolean {
    return this.activeNodeTagName() === "kubernetes"
  }

  private saveRecentViewedNodes(items: RecentViewedNodeItem[]) {
    localStorage.setItem(RECENT_VIEWED_NODES_STORAGE_KEY, JSON.stringify(items.slice(0, 10)))
  }

  private sameRecentViewedNodes(a: RecentViewedNodeItem[], b: RecentViewedNodeItem[]) {
    return a.length === b.length && a.every((item, index) => item.id === b[index].id)
  }

  private recentViewedNodeExists(item: RecentViewedNodeItem) {
    if (!this.tc) {
      return false
    }
    const node = this.tc.nodes.get(item.id)
    return Boolean(node)
  }

  private pruneRecentViewedNodes() {
    if (!this.tc) {
      return
    }
    const next = this.state.recentViewedNodes
      .filter((item) => this.recentViewedNodeExists(item))
      .slice(0, 10)

    if (this.sameRecentViewedNodes(this.state.recentViewedNodes, next)) {
      return
    }

    this.saveRecentViewedNodes(next)
    this.setState({ recentViewedNodes: next })
  }

  private removeRecentViewedNode(nodeID: string) {
    const next = this.state.recentViewedNodes.filter((item) => item.id !== nodeID)
    if (next.length === this.state.recentViewedNodes.length) {
      return
    }
    this.saveRecentViewedNodes(next)
    this.setState({ recentViewedNodes: next })
  }

  private nodeDisplayName(node: Node, fullName = false): string {
    const attrs = this.nodeAttrs(node)
    const attrsName = fullName && String(node.data?.Type || '').toLowerCase() !== 'switch'
      ? node.data?.Name || attrs.name || node.id
      : attrs.name || node.data?.Name || node.id
    if (String(node.data?.Type || "").toLowerCase() !== "libvirt") {
      return attrsName
    }

    const vmNameMap = this.state.vmNameMap || {}
    const candidates = [
      attrsName,
      node.data?.Name,
      node.data?.LibvirtName,
      node.data?.UUID,
      node.data?.ID,
      node.data?.ExtID,
      node.data?.VirtualMachineID,
      node.data?.instanceName
    ]
      .map((value) => typeof value === "string" ? value.trim() : "")
      .filter((value, index, array) => !!value && array.indexOf(value) === index)

    for (const key of candidates) {
      if (vmNameMap[key]) {
        return vmNameMap[key]
      }
    }

    return attrsName
  }

  private recentViewedNodeDisplayName(item: RecentViewedNodeItem): string {
    const node = this.tc && this.tc.nodes.get(item.id)
    return node ? this.nodeDisplayName(node) : item.name
  }

  private nodePrimaryLayerTag(node: Node): RecentNodeLayerTag {
    return node.tags.includes("kubernetes") ? "kubernetes" : "infrastructure"
  }

  private recentNodeRawType(node: Node): string {
    return String(node.data?.Type || "").toLowerCase()
  }

  private recentNodeIconTone(node: Node): string {
    const type = this.recentNodeRawType(node)
    if (node.tags.includes("kubernetes")) {
      switch (type) {
        case "node":
          return "host"
        case "pod":
        case "deployment":
        case "daemonset":
        case "statefulset":
        case "replicaset":
          return "system-vm"
        case "namespace":
        case "cluster":
        case "service":
        default:
          return "network"
      }
    }
    switch (type) {
      case "host":
        return "host"
      case "libvirt":
        return "user-vm"
      case "system":
        return "system-vm"
      case "router":
      case "vrouter":
        return "router"
      default:
        return "network"
    }
  }

  private recentNodeFallbackIcon(item: RecentViewedNodeItem): { glyph: string, tone: string } {
    const type = item.rawType || ""
    if (item.layerTag === "kubernetes") {
      switch (type) {
        case "node":
          return { glyph: "\uf233", tone: "host" }
        case "namespace":
          return { glyph: "\uf07b", tone: "network" }
        case "deployment":
        case "daemonset":
        case "replicaset":
          return { glyph: "\uf5fd", tone: "system-vm" }
        case "statefulset":
          return { glyph: "\uf1c0", tone: "system-vm" }
        case "pod":
          return { glyph: "\uf1b3", tone: "system-vm" }
        case "service":
          return { glyph: "\uf1e0", tone: "network" }
        case "cluster":
        default:
          return { glyph: "\uf542", tone: "network" }
      }
    }
    switch (type) {
      case "host":
        return { glyph: "\uf233", tone: "host" }
      case "libvirt":
        return { glyph: "\uf108", tone: "user-vm" }
      case "system":
        return { glyph: "\uf085", tone: "system-vm" }
      case "router":
      case "vrouter":
        return { glyph: "\uf4d7", tone: "router" }
      case "switchport":
      case "port":
      case "patch":
        return { glyph: "\uf796", tone: "network" }
      case "bridge":
        return { glyph: "\uf542", tone: "network" }
      case "bond":
        return { glyph: "\uf0c1", tone: "network" }
      default:
        return { glyph: "\uf6ff", tone: "network" }
    }
  }

  private addRecentViewedNode(node: Node) {
    if (!this.tc || !this.tc.nodes.has(node.id)) {
      return
    }
    const attrs = this.nodeAttrs(node)
    const item: RecentViewedNodeItem = {
      id: node.id,
      name: this.nodeDisplayName(node),
      rawType: this.recentNodeRawType(node),
      layerTag: this.nodePrimaryLayerTag(node),
      iconGlyph: attrs.icon,
      iconHref: attrs.href,
      iconTone: this.recentNodeIconTone(node)
    }
    const next = [item]
      .concat(this.state.recentViewedNodes.filter((existing) => existing.id !== item.id))
      .slice(0, 10)
    this.saveRecentViewedNodes(next)
    this.setState({ recentViewedNodes: next })
  }

  private recentNodeTypeLabel(item: RecentViewedNodeItem) {
    const isKo = currentLanguage === "ko"
    const type = item.rawType || ""

    if (item.layerTag === "kubernetes") {
      switch (type) {
        case "cluster":
          return isKo ? "쿠버네티스 클러스터" : "Kubernetes Cluster"
        case "node":
          return isKo ? "쿠버네티스 노드" : "Kubernetes Node"
        case "namespace":
          return isKo ? "쿠버네티스 네임스페이스" : "Kubernetes Namespace"
        case "pod":
          return isKo ? "쿠버네티스 파드" : "Kubernetes Pod"
        case "service":
          return isKo ? "쿠버네티스 서비스" : "Kubernetes Service"
        default:
          return isKo ? "쿠버네티스 리소스" : "Kubernetes Resource"
      }
    }

    switch (type) {
      case "host":
        return isKo ? "호스트" : "Host"
      case "switch":
        return isKo ? "스위치" : "Switch"
      case "bridge":
        return isKo ? "브리지" : "Bridge"
      case "switchport":
      case "port":
      case "patch":
        return isKo ? "포트" : "Port"
      case "libvirt":
        return isKo ? "사용자 VM" : "User VM"
      case "system":
        return isKo ? "시스템 VM" : "System VM"
      case "router":
      case "vrouter":
        return isKo ? "가상 라우터" : "Virtual Router"
      case "device":
        return isKo ? "네트워크 장치" : "Network Device"
      default:
        return type || (isKo ? "노드" : "Node")
    }
  }

  private renderRecentNodeIcon(classes: any, item: RecentViewedNodeItem) {
    const fallback = this.recentNodeFallbackIcon(item)
    const glyph = item.iconGlyph || fallback.glyph
    const maskImage = item.iconHref ? `url(${JSON.stringify(item.iconHref)})` : undefined
    return (
      <span className={classes.recentViewedNodeIcon} aria-hidden="true">
        {item.iconHref
          ? <span className={classes.recentViewedNodeImage} style={{ maskImage, WebkitMaskImage: maskImage }} />
          : this.infrastructureIcon(glyph, "connected-resource")}
      </span>
    )
  }

  private focusRecentViewedNode(item: RecentViewedNodeItem) {
    const focusNode = () => {
      if (!this.tc) {
        return
      }
      const node = this.tc.nodes.get(item.id)
      if (!node || this.nodePrimaryLayerTag(node) !== item.layerTag) {
        this.removeRecentViewedNode(item.id)
        this.notify(translate("recentViewedNodeNotFound"), "info")
        return
      }
      this.tc.selectNode(item.id, true)
      this.tc.unpinNodes()
      this.tc.pinNode(node, true)
      this.openSelection()
    }

    if (item.layerTag === "kubernetes" && !this.isKubernetesLayerActive()) {
      this.activeNodeTag("kubernetes")
      window.setTimeout(focusNode, 0)
      return
    }

    if (item.layerTag === "infrastructure" && this.isKubernetesLayerActive()) {
      this.activeNodeTag(this.config.defaultNodeTag())
      window.setTimeout(focusNode, 0)
      return
    }

    focusNode()
  }

  private selectedNodeID(): string {
    const selected = this.props.selection.find((element) => element.type === "node") as Node | undefined
    return selected ? selected.id : ""
  }

  private searchPlaceholder(): string {
    return this.isKubernetesLayerActive()
      ? translate("searchKubernetesByNameExample")
      : "이름 일부, IP, MAC, UUID로 검색"
  }

  private selectTopologyLayer(tag: string) {
    this.closeMenu("layer-filter")
    this.activeNodeTag(tag)
  }

  private clearSelectionForLayerChange() {
    if (!this.tc) {
      return
    }

    this.props.selection.slice().forEach((el) => {
      if (el.type === 'node') {
        this.tc!.selectNode(el.id, false)
      } else {
        this.tc!.selectLink(el.id, false)
      }
    })
    this.tc.unpinNodes()
    this.setState({
      isSelectionOpen: false,
      isTimetravelOpen: false
    })
  }

  private syncTopologyNodeTagForNodes(nodeIDs: string[]) {
    if (!this.tc || nodeIDs.length === 0) {
      return
    }
    if (this.tc.activateNodeTagForNodes(nodeIDs)) {
      this.state.nodeTagStates = this.tc.nodeTagStates
      this.setState(this.state)
    }
  }

  onSelectionLocation(el: Node | Link) {
    if (!this.tc) {
      return
    }

    if (el.type === 'node') {
      this.tc.unpinNodes()
      this.tc.pinNode(el, true)
    } else {
      this.tc.centerLink(el)
    }
  }

  onTopologyClick() {
    this.tc?.clearInfrastructureFocus()
    this.closeSidePanels({
      isSelectionOpen: false,
      isTimetravelOpen: false
    })
  }

  onSelectionClose(el: Node | Link) {
    this.selectionClose(el)
  }

  syncGroupVisibleNodeIDs() {
    if (!this.tc || !this.tc.groupVisibleNodeIDs) {
      return
    }
    this.setState({ groupVisibleNodeIDs: this.tc.groupVisibleNodeIDs() })
  }

  toggleGroupChildDisplayFromPanel(node: Node) {
    if (!this.tc || !node) {
      return
    }
    this.tc.toggleGroupChildDisplay(node)
    this.syncGroupVisibleNodeIDs()
  }

  focusGroupChildFromPanel(node: Node) {
    if (!this.tc || !node) {
      return
    }
    // The detail action is also an explicit request to reveal the resource.
    // Make hidden group children visible before selecting them so the opened
    // detail panel always has a corresponding node on the topology canvas.
    this.tc.setGroupChildrenDisplay([node], true)
    this.tc.selectNode(node.id, true)
    this.tc.centerNode(node)
    this.syncGroupVisibleNodeIDs()
  }

  setGroupChildrenDisplayFromPanel(nodes: Node[], visible: boolean) {
    if (!this.tc || !nodes || nodes.length === 0) {
      return
    }
    this.tc.setGroupChildrenDisplay(nodes, visible)
    this.syncGroupVisibleNodeIDs()
  }

  selectionClose(el: Node | Link) {
    if (!this.tc) {
      return
    }

    if (el.type === 'node') {
      this.tc.selectNode(el.id, false)
    } else {
      this.tc.selectLink(el.id, false)
    }

    if (this.props.selection.length == 1) {
      this.state.isSelectionOpen = false
      this.setState(this.state)
    }
  }

  openSelection() {
    // Do not enqueue the full state snapshot: it would overwrite the history
    // update queued by onNodeSelected in the same React event.
    this.setState({ isSelectionOpen: true, isTimetravelOpen: false })
  }

  unselectAll() {
    this.props.selection.forEach(el => {
      this.selectionClose(el)
    })
  }

  openTimetravel() {
    this.state.isTimetravelOpen = true
    this.setState(this.state)
  }

  resetTimetravel() {
    this.state.timeContext = null
    this.state.wsContext.Time = null
    this.setState(this.state)
    this.sync()
  }

  // 모든 노드를 확 펼치는 버튼에서 사용할 메서드입니다.
  // Topology 컴포넌트에 구현된 expandAllNodes()를 호출합니다.
  expandAllNodes() {
    if (!this.tc) {
      return
    }

    this.tc.expandAllNodes()
  }

  collapseAllNodes() {
    if (!this.tc) {
      return
    }
  
    this.tc.collapseAllNodes()
  }

  toggleKubernetesProblemsOnly() {
    const enabled = !this.state.kubernetesProblemsOnly
    this.setState({ kubernetesProblemsOnly: enabled })
    if (this.tc) this.tc.setKubernetesProblemsOnly(enabled)
  }

  onTopologyZoomChange(zoom: number) {
    this.currentTopologyZoom = Math.max(0.02, Math.min(1.5, zoom || 1))
    this.topologyZoomControls.current?.setZoom(this.currentTopologyZoom)
  }

  zoomTopology(delta: number) {
    if (!this.tc) {
      return
    }
    const current = this.tc.currentZoom ? this.tc.currentZoom() : this.currentTopologyZoom
    this.tc.setZoomLevel(current + delta)
  }

  resetTopologyZoom() {
    if (!this.tc) {
      return
    }
    this.tc.resetZoom()
  }

  fitTopology() {
    if (!this.tc) {
      return
    }
    this.tc.zoomFit()
  }

  renderTopologyZoomControls(classes: any) {
    return <TopologyZoomControls ref={this.topologyZoomControls} classes={classes}
      initialZoom={this.currentTopologyZoom} onZoom={delta => this.zoomTopology(delta)}
      onReset={() => this.resetTopologyZoom()} />
  }

  renderSelectionMenuItem(classes: any) {
    return this.props.selection.map((el: Node | Link, i: number) => {
      var className = classes.menuItemIconFree

      if (el.type === 'node') {
        let attrs = this.config.nodeAttrs(el)
        var icon: string = attrs.icon
        var href: string = attrs.href

        if (attrs.iconClass === "font-brands") {
          className = classes.menuItemIconBrands
        }

        var title = this.config.nodeTabTitle(el)
      } else {
        let attrs = this.config.linkAttrs(el)
        var icon: string = attrs.icon
        var href: string = attrs.href

        if (attrs.iconClass === "font-brands") {
          className = classes.menuItemIconBrands
        }

        var title = this.config.linkTabTitle(el)
      }

      const iconRender = () => {
        if (href) {
          return (
            <img src={href} className={classes.menuItemIconImg} />
          )
        }
        return icon
      }

      return (
        <MenuItem key={"menu-item-" + i} >
          <span className={className}>{iconRender()}</span>
          <Typography>{title}</Typography>
        </MenuItem>
      )
    })
  }

  connection() {
    return (
      <React.Fragment>
        {
          this.props.dataURL === undefined &&
          <Websocket ref={node => this.websocket = node} url={this.subscriberURL()} onOpen={this.wsOnOpen}
            onMessage={this.wsOnMessage} onClose={this.wsOnClose}
            reconnectIntervalInMilliSeconds={2500} />
        }
      </React.Fragment>
    )
  }

  private isPacketCaptureAvailable(el: Node | Link): el is Node {
    if (el.type !== 'node') {
      return false
    }

    const node = el as Node
    const type = typeof node.data?.Type === "string" ? node.data.Type.toLowerCase() : ""
    const manager = typeof node.data?.Manager === "string" ? node.data.Manager.toLowerCase() : ""
    const tid = node.data?.TID

    if (manager === "k8s" || !tid) {
      return false
    }

    const disallowedCaptureTypes = new Set([
      "switch",
      "switchport",
      "host",
      "libvirt",
      "system",
      "tuntap",
      "ovsbridge"
    ])

    return !disallowedCaptureTypes.has(type)
  }

  private captureSessionKey(node: Node): string {
    return node.data?.TID || node.id
  }

  private setCaptureSession(node: Node, capture?: SimpleCaptureSession) {
    if (!capture) {
      return
    }

    const key = this.captureSessionKey(node)
    this.setState({
      captureSessions: {
        ...this.state.captureSessions,
        [key]: capture
      },
      isCapturePanelOpen: false
    })
    this.showAppNotification("success", { title: "패킷 캡처를 시작했습니다.", description: "오른쪽 상세 패널에서 진행 상태를 확인할 수 있습니다." })
  }

  private updateCaptureSession(node: Node, capture: SimpleCaptureSession) {
    const key = this.captureSessionKey(node)
    this.setState({
      captureSessions: {
        ...this.state.captureSessions,
        [key]: capture
      }
    })
  }

  private clearCaptureSession(node: Node) {
    const key = this.captureSessionKey(node)
    const captureSessions = { ...this.state.captureSessions }
    delete captureSessions[key]
    this.setState({ captureSessions })
  }

  actionButtons(el: Node | Link) {
    const showVMConsoleButton = this.state.isVMConsoleEnabled && el.type === 'node' && this.isVMNode(el)
    const vmNode = showVMConsoleButton ? (el as Node) : undefined
    const vmID = vmNode ? this.getMoldVMID(vmNode) : undefined
    const instanceName = vmNode ? this.getMoldInstanceName(vmNode) : undefined
    const showCaptureButton = this.isPacketCaptureAvailable(el)
    const kubeVM = el.type === 'node' ? this.tc?.nodeResourceSnapshot(el as Node).nodeVM : undefined
    const wallUUID = el.type === 'node' && String(el.data?.Type).toLowerCase() === 'libvirt' ? canonicalVMUUID(el.data?.UUID) : kubeVM?.uuid
    const wallDomain = kubeVM?.domain || String(el.data?.Name || '')
    const wallIdentity = wallUUID && String(el.data?.Type).toLowerCase() === 'libvirt'
      ? this.tc?.resolveExternalObject({ kind: 'vm', id: wallUUID }) : undefined
    const wallIdentityReason = wallIdentity && (wallIdentity.state !== 'ready' || wallIdentity.nodeID !== el.id)
      ? '현재 수집 그래프의 VM UUID가 중복되었거나 일치하지 않아 Wall 연결을 제공하지 않습니다.' : undefined

    return (
      <React.Fragment>
        {wallUUID && <WallObjectNavigation userSession={this.props.session} uuid={wallUUID} domain={wallDomain}
          context={this.externalObjectRequest?.request?.context} identityReason={wallIdentityReason} />}
        {showCaptureButton &&
          <CaptureButton el={el} onClick={() => {
            this.setState({ isCapturePanelOpen: true })
          }} />
        }
        {showVMConsoleButton &&
          <VMConsoleButton
            el={vmNode as Node}
            onClick={() => this.openVMConsole(el as Node)}
            disabled={this.state.isVMConsoleOpening || (!vmID && !instanceName)}
          />
        }
      </React.Fragment>
    )
  }

  private getNodeMetadataValue(node: Node, key: string): string {
    const value = node.data ? node.data[key] : undefined
    if (value === undefined || value === null) {
      return ""
    }
    return String(value).toLowerCase()
  }

  private getNodeMetadataRawValue(node: Node, key: string): string | undefined {
    const value = node.data ? node.data[key] : undefined
    if (value === undefined || value === null) {
      return undefined
    }
    return String(value)
  }

  private isUUID(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  }

  private getMoldVMID(node: Node): string | undefined {
    const candidates = [
      this.getNodeMetadataRawValue(node, "UUID"),
      this.getNodeMetadataRawValue(node, "uuid"),
      this.getNodeMetadataRawValue(node, "VmUUID"),
      this.getNodeMetadataRawValue(node, "vmUUID"),
      this.getNodeMetadataRawValue(node, "vmUuid"),
      this.getNodeMetadataRawValue(node, "virtualMachineId"),
      this.getNodeMetadataRawValue(node, "VirtualMachineId"),
      this.getNodeMetadataRawValue(node, "vmId"),
      this.getNodeMetadataRawValue(node, "VmId"),
      this.getNodeMetadataRawValue(node, "id"),
    ]

    for (const candidate of candidates) {
      if (candidate && this.isUUID(candidate)) {
        return candidate
      }
    }
    return undefined
  }

  private getMoldInstanceName(node: Node): string | undefined {
    const candidates = [
      this.getNodeMetadataRawValue(node, "instance_name"),
      this.getNodeMetadataRawValue(node, "InstanceName"),
      this.getNodeMetadataRawValue(node, "instanceName"),
      this.getNodeMetadataRawValue(node, "Name"),
      this.getNodeMetadataRawValue(node, "name"),
    ]

    for (const candidate of candidates) {
      if (candidate && /^[irsv]-\d+(?:-\d+)?-VM$/i.test(candidate)) {
        return candidate
      }
    }
    return undefined
  }

  private isVMNode(node: Node): boolean {
    const candidates = [
      this.getNodeMetadataValue(node, "Type"),
      this.getNodeMetadataValue(node, "type"),
      this.getNodeMetadataValue(node, "Manager"),
      this.getNodeMetadataValue(node, "manager"),
      this.getNodeMetadataValue(node, "HostType"),
      this.getNodeMetadataValue(node, "hostType"),
      this.getNodeMetadataValue(node, "Name"),
      this.getNodeMetadataValue(node, "name"),
      this.getNodeMetadataValue(node, "UUID"),
      this.getNodeMetadataValue(node, "uuid"),
    ]

    const vmKeywords = ["vm", "virtualmachine", "virtual-machine", "instance"]
    return candidates.some(value => vmKeywords.some(keyword => value.indexOf(keyword) >= 0))
  }

  private openVMConsole(node: Node) {
    const vmID = this.getMoldVMID(node)
    const instanceName = this.getMoldInstanceName(node)
    if (!vmID && !instanceName) {
      this.notify("VM ID를 찾을 수 없습니다.", "error")
      console.debug("VM UUID/instanceName not found from node metadata", node.data)
      return
    }

    if (this.state.isVMConsoleOpening) {
      return
    }

    this.state.isVMConsoleOpening = true
    this.setState(this.state)

    this.fetchVMConsoleURL(node, vmID, instanceName).then((result) => {
      if (!result.url) {
        this.notify("콘솔 URL을 가져오지 못했습니다.", "error")
        console.debug("No console url in response", result)
        return
      }

      window.open(result.url, "_blank", "noopener,noreferrer")
    }).catch((err: VMConsoleAPIError) => {
      this.notify(this.getVMConsoleErrorMessage(err.status), "error")
      console.debug("Failed to open VM console", err)
    }).finally(() => {
      this.state.isVMConsoleOpening = false
      this.setState(this.state)
    })
  }

  private getVMConsoleErrorMessage(status?: number): string {
    switch (status) {
      case 401:
        return "Mold API 인증에 실패했습니다."
      case 403:
        return "콘솔 접근 권한이 없습니다."
      case 404:
        return "대상 VM을 찾을 수 없습니다."
      case 503:
        return "콘솔 기능이 비활성화 상태입니다. (API Key/Secret 확인 필요)"
      case 502:
        return "Mold 콘솔 API 호출에 실패했습니다."
      default:
        return "콘솔 열기에 실패했습니다."
    }
  }

  private fetchVMConsoleURL(node: Node, vmID?: string, instanceName?: string): Promise<VMConsoleResponse> {
    const endpoint = `${this.props.session.endpoint}/api/mold/vmconsole`
    const params = new URLSearchParams()
    if (vmID) {
      params.set("vmId", vmID)
    }
    params.set("nodeId", node.id)
    if (instanceName) {
      params.set("instanceName", instanceName)
    }

    const headers: HeadersInit = {
      "Content-Type": "application/json",
      "X-Auth-Token": this.props.session.token,
    }

    return fetch(`${endpoint}?${params.toString()}`, {
      method: "GET",
      headers: headers,
    }).then((resp) => {
      if (!resp.ok) {
        const error: VMConsoleAPIError = new Error(`vm console api failed: ${resp.status}`)
        error.status = resp.status
        throw error
      }
      return resp.json()
    })
  }

  dataPanels(el: Node | Link) {
    return (
      <React.Fragment>
        {el.type === 'node' && this.state.captureSessions[this.captureSessionKey(el as Node)] &&
          <CaptureStatusPanel
            el={el as Node}
            capture={this.state.captureSessions[this.captureSessionKey(el as Node)]}
            session={this.props.session}
            onUpdate={(capture) => this.updateCaptureSession(el as Node, capture)}
            onClear={() => this.clearCaptureSession(el as Node)}
            onRetry={() => this.setState({ isCapturePanelOpen: true })}
          />
        }
        {this.isPacketCaptureAvailable(el) &&
          <CapturePanel
            el={el}
            expanded={this.state.isCapturePanelOpen}
            config={this.config}
            onClose={() => this.setState({ isCapturePanelOpen: false })}
            onCaptureCreated={(node, capture) => this.setCaptureSession(node, capture)}
          />
        }
        {el.data!.Captures && !(el.type === 'node' && this.state.captureSessions[this.captureSessionKey(el as Node)]) &&
          <FlowPanel el={el} />
        }
      </React.Fragment>
    )
  }

  handleAddFilterOpen() {
    this.state.addFilterOpened = true
    this.state.addFilterValue.label = ""
    this.setState(this.state)
  }

  handleAddFilterClose() {
    this.state.addFilterOpened = false
    this.setState(this.state)
  }

  setAddFilterDialogLabel(label: string) {
    this.state.addFilterValue.label = label
    this.setState(this.state)
  }

  setAddFilterDialogGremlin(gremlin: string) {
    this.state.addFilterValue.gremlinFilter = gremlin
    this.setState(this.state)
  }

  updateFilterInput(value: string) {
    this.filterInput = value
  }

  handleAddFilterSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    var filter = {
      id: this.state.addFilterValue.label,
      label: this.state.addFilterValue.label,
      category: "User defined",
      callback: () => {
        this.setGremlinFilter(this.state.addFilterValue.gremlinFilter + ".SubGraph()")
      }
    }

    this.customFilters.push(filter)
    this.updateFilters()

    this.handleAddFilterClose()
  }

  renderFilters(classes: any) {
    return (
      <Container className={classes.filtersPanel}>
        <Autocomplete
          options={this.state.filters}
          value={this.state.activeFilter}
          onChange={(event: any, newValue: any) => {
            if (typeof newValue === 'string') {
              // timeout to avoid instant validation of the dialog's form.
              setTimeout(() => {
                this.handleAddFilterOpen()
                this.setAddFilterDialogGremlin(newValue)
              })
            } else if (newValue && newValue.label && !newValue.id) {
              this.handleAddFilterOpen()
              this.setAddFilterDialogGremlin(newValue.gremlinFilter)
            } else {
              this.applyFilter(newValue)
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              this.setGremlinFilter(this.filterInput)
            }
          }}
          filterOptions={(options, params) => {
            const filtered = addFilterValue(options, params) as AddFilterValue[]

            if (params.inputValue !== '') {
              filtered.push({
                label: `Add "${params.inputValue}"`,
                gremlinFilter: params.inputValue
              })
            }

            return filtered
          }}
          getOptionLabel={(filter: Filter) => filter.label}
          groupBy={(filter: Filter) => filter.category}
          style={{ width: 300 }}
          size="small"
          renderInput={(params) => <TextField {...params} label="Filter" variant="outlined" onChange={(event) => {
            let fnc = this.updateFilterInput.bind(this)
            fnc(event.target.value + ".SubGraph()")
          }} />}
        />
        <Dialog open={this.state.addFilterOpened} onClose={this.handleAddFilterClose.bind(this)} aria-labelledby="form-dialog-title">
          <form onSubmit={this.handleAddFilterSubmit.bind(this)}>
            <DialogTitle id="form-dialog-title">Add a new filter</DialogTitle>
            <DialogContent>
              <TextField
                autoFocus
                margin="dense"
                id="label"
                value={this.state.addFilterValue.label}
                onChange={(event) => {
                  let fnc = this.setAddFilterDialogLabel.bind(this)
                  fnc(event.target.value)
                }}
                label="Label"
                type="text"
              />
              <TextField
                margin="dense"
                id="name"
                value={this.state.addFilterValue.gremlinFilter}
                onChange={(event) => {
                  let fnc = this.setAddFilterDialogGremlin.bind(this)
                  fnc(event.target.value)
                }}
                label="Gremlin Filter"
                type="text"
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={this.handleAddFilterClose.bind(this)} color="primary">
                Cancel
            </Button>
              <Button type="submit" color="primary">
                Add
            </Button>
            </DialogActions>
          </form>
        </Dialog>
      </Container>
    )
  }

  renderLinkTagButtons(classes: any) {
    const selectedNodeID = this.selectedNodeID()
    const isCollapsed = this.state.isRecentViewedNodesCollapsed
    return (
      <React.Fragment>
        <Container className={classes.recentViewedNodesPanel} data-netdive-recent-nodes="true">
          <Paper className={clsx(
            classes.recentViewedNodesPaper,
            isCollapsed ? classes.recentViewedNodesPaperCollapsed : classes.recentViewedNodesPaperExpanded
          )}>
            <div className={classes.recentViewedNodesHeader}>
              <div className={classes.recentViewedNodesHeaderTitle}>
                <HistoryOutlined className={classes.recentViewedNodesHeaderIcon} />
                <span>{translate("recentViewedNodes")}</span>
              </div>
              <div className={classes.recentViewedNodesHeaderActions}>
                {this.state.recentViewedNodes.length > 0 &&
                  <span className={classes.recentViewedNodesCount}>{this.state.recentViewedNodes.length}</span>
                }
                <Tooltip title={`${translate("recentViewedNodes")} ${isCollapsed ? translate("expand") : translate("collapse")}`}>
                  <AntButton
                    type="text"
                    size="small"
                    aria-label={`${translate("recentViewedNodes")} ${isCollapsed ? translate("expand") : translate("collapse")}`}
                    aria-expanded={!isCollapsed}
                    aria-controls="netdive-recent-nodes-list"
                    icon={isCollapsed ? <UpOutlined /> : <DownOutlined />}
                    className={classes.recentViewedNodesCollapseButton}
                    onClick={() => this.setState((currentState) => ({
                      isRecentViewedNodesCollapsed: !currentState.isRecentViewedNodesCollapsed
                    }))} />
                </Tooltip>
              </div>
            </div>
            {!isCollapsed &&
              <div className={classes.recentViewedNodesBody} id="netdive-recent-nodes-list">
                {this.state.recentViewedNodes.length === 0 &&
                  <div className={classes.recentViewedNodesEmpty}>{translate("recentViewedNodesEmpty")}</div>
                }
                {this.state.recentViewedNodes.map((item) => {
                  const displayName = this.recentViewedNodeDisplayName(item)
                  return (
                    <button
                      type="button"
                      key={item.id}
                      aria-current={selectedNodeID === item.id ? 'true' : undefined}
                      className={clsx(classes.recentViewedNodeItem, selectedNodeID === item.id && classes.recentViewedNodeItemActive)}
                      onClick={() => this.focusRecentViewedNode(item)}>
                      {this.renderRecentNodeIcon(classes, item)}
                      <span className={classes.recentViewedNodeText}>
                        <Tooltip title={displayName}>
                          <span className={classes.recentViewedNodeName}>{displayName}</span>
                        </Tooltip>
                        <span className={classes.recentViewedNodeType}>{this.recentNodeTypeLabel(item)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            }
          </Paper>
        </Container>
      </React.Fragment>
    )
  }

  private connectionDisplayTags(): string[] {
    return this.orderedLinkTagsForActiveLayer().filter(tag =>
      !['ownership', 'vownership'].includes(tag.toLowerCase()))
  }

  private connectionDisplayState(): LinkTagState {
    const states = this.connectionDisplayTags().map(tag => this.state.linkTagStates.get(tag))
    if (!states.length) return LinkTagState.EventBased
    if (states.every(state => state === LinkTagState.Hidden)) return LinkTagState.Hidden
    if (states.every(state => state === LinkTagState.Visible)) return LinkTagState.Visible
    return LinkTagState.EventBased
  }

  private cycleConnectionDisplay() {
    const state = this.connectionDisplayState()
    const next = state === LinkTagState.Hidden ? LinkTagState.EventBased
      : state === LinkTagState.EventBased ? LinkTagState.Visible : LinkTagState.Hidden
    this.connectionDisplayTags().forEach(tag => this.tc?.setLinkTagState(tag, next))
  }

  private relationshipAnchorID(): string {
    // A previous synthetic group can remain in the detail-tab selection list
    // after a full group rebuild. Use the currently selected canonical object.
    const selected = this.props.selection.slice().reverse().find(element => element.type === 'node'
      && this.tc?.nodes?.get(element.id)?.state.selected)
    return selected?.id || ''
  }

  renderTopologyDisplayOptions(classes: any) {
    const connectionState = this.connectionDisplayState()
    return <div className="netdive-topology-view-checks" data-netdive-display-options="true" role="group" aria-label="보기 설정">
      <div className="netdive-topology-view-checks__header">
        <span className="netdive-topology-view-checks__title"><SettingOutlined /> 보기 설정</span>
        <AntButton type="text" size="small" className="netdive-topology-view-checks__toggle"
          icon={this.state.isViewSettingsCollapsed ? <DownOutlined /> : <UpOutlined />}
          aria-label={this.state.isViewSettingsCollapsed ? '보기 설정 펼치기' : '보기 설정 접기'}
          aria-expanded={!this.state.isViewSettingsCollapsed} aria-controls="netdive-topology-view-options"
          onClick={() => this.setState(previous => ({ isViewSettingsCollapsed: !previous.isViewSettingsCollapsed }))} />
      </div>
      <div id="netdive-topology-view-options" className="netdive-topology-view-checks__body" hidden={this.state.isViewSettingsCollapsed}>
        <Tooltip title={this.linkTagStateInfo(connectionState).description} placement="left" autoAdjustOverflow
          trigger={['hover', 'focus']} getPopupContainer={() => document.body} classNames={{ root: 'netdive-view-option-tooltip' }}>
          <AntCheckbox checked={connectionState === LinkTagState.Visible}
            indeterminate={connectionState === LinkTagState.EventBased}
            aria-checked={connectionState === LinkTagState.EventBased ? 'mixed' : connectionState === LinkTagState.Visible}
            onChange={() => this.cycleConnectionDisplay()}>연결 표시</AntCheckbox>
        </Tooltip>
        <div className="topology-canvas-pattern-control">
          <span>캔버스 배경</span>
          <AntSegmented<TopologyCanvasPattern> size="small" aria-label="캔버스 배경"
            value={this.state.topologyDisplayOptions.canvasPattern || 'plain'}
            options={[{ label: '순백색', value: 'plain' }, { label: '도트', value: 'dots' }]}
            onChange={value => this.setTopologyDisplayOption('canvasPattern', value)} />
        </div>
        {this.isKubernetesLayerActive() && <React.Fragment>
          <AntCheckbox checked={this.state.kubernetesObjectNodes}
            onChange={event => this.setState({ kubernetesObjectNodes: event.target.checked })}>간결한 객체 노드</AntCheckbox>
          <AntButton size="small" icon={<NodeIndexOutlined />} disabled={!this.relationshipAnchorID()}
            onClick={() => this.tc?.openRelationshipExplorer(this.relationshipAnchorID(), true)}>주변 관계 탐색</AntButton>
        </React.Fragment>}
        {!this.isKubernetesLayerActive() && <React.Fragment>
          <AntCheckbox checked={this.state.infrastructureObjectNodes}
            onChange={event => this.setState({ infrastructureObjectNodes: event.target.checked })}>간결한 객체 노드</AntCheckbox>
          <AntButton size="small" icon={<NodeIndexOutlined />} disabled={!this.relationshipAnchorID()}
            onClick={() => this.tc?.openRelationshipExplorer(this.relationshipAnchorID(), true)}>주변 관계 탐색</AntButton>
          <InfrastructureVMLayoutControl inline value={this.state.infrastructureVMLayout} result={this.state.infrastructureVMLayoutResult}
            onChange={infrastructureVMLayout => this.setState({ infrastructureVMLayout })} />
          <AntCheckbox checked={this.state.topologyDisplayOptions.hideDownNodes}
            onChange={event => this.setTopologyDisplayOption('hideDownNodes', event.target.checked)}>다운된 객체 숨김</AntCheckbox>
          {this.spaceComparisonEnabled() && <div className="netdive-staggered-comparison">
            <span>개발용 공간 배치 비교</span>
            <AntSegmented<'current' | 'adaptive-grid' | 'shared-bands'> size="small" aria-label="개발용 공간 배치 비교"
              value={this.state.topologySpaceMode}
              options={[{ label: '기존', value: 'current' }, { label: 'A 적응형', value: 'adaptive-grid' }, { label: 'B 공간 배분', value: 'shared-bands' }]}
              onChange={topologySpaceMode => this.setState({ topologySpaceMode })} />
            <span>스위치 포트 그리드</span>
            <AntSegmented<'auto' | SwitchPortGridColumns> size="small" aria-label="스위치 포트 그리드 비교"
              value={this.state.switchPortGridColumns ?? 'auto'}
              options={[{ label: '자동', value: 'auto' }, { label: '5열', value: 5 }, { label: '6열', value: 6 }]}
              onChange={columns => this.setState({ switchPortGridColumns: columns === 'auto' ? undefined : columns })} />
          </div>}
          {this.state.infrastructureObjectNodes && topologySwitchBundleComparisonEnabled(process.env.NODE_ENV === 'development', window.location.search)
            && <div className="netdive-staggered-comparison">
              <span>개발용 스위치 연결선 비교</span>
              <AntSegmented<'direct' | 'bundled'> size="small" aria-label="개발용 스위치 연결선 비교"
                value={this.state.topologySwitchBundles ? 'bundled' : 'direct'}
                options={[{ label: '기존 곡선', value: 'direct' }, { label: '연결선 정리', value: 'bundled' }]}
                onChange={mode => this.setState({ topologySwitchBundles: mode === 'bundled' })} />
            </div>}
          {this.staggeredComparisonEnabled() && <div className="netdive-staggered-comparison">
            <span>개발용 그룹 배치 비교</span>
            <AntSegmented<'current' | 'staggered'> size="small" aria-label="개발용 그룹 배치 비교"
              value={this.state.staggeredGroups ? 'staggered' : 'current'}
              options={[{ label: 'A 중앙', value: 'current' }, { label: 'B 지그재그', value: 'staggered' }]}
              onChange={mode => this.setState({ staggeredGroups: mode === 'staggered' })} />
            {this.state.staggeredGroups && this.renderStaggeredComparisonResult()}
          </div>}
        </React.Fragment>}
      </div>
    </div>
  }

  renderTopologyFloatingPanel(classes: any) {
    const detailPanelOpen = this.state.isTimetravelOpen
    return <aside className={clsx('netdive-topology-floating-panel', detailPanelOpen && 'has-detail-panel',
      this.state.isViewSettingsCollapsed && 'is-collapsed')}
      data-netdive-display-options="true" aria-label="토폴로지 보기 도구">
      {this.renderTopologyDisplayOptions(classes)}
    </aside>
  }

  private spaceComparisonEnabled() {
    return topologySpaceComparisonEnabled(process.env.NODE_ENV === 'development', window.location.search)
      && !this.isKubernetesLayerActive() && this.state.infrastructureObjectNodes
  }

  private staggeredComparisonEnabled() {
    return !this.spaceComparisonEnabled() && topologyStructureComparisonEnabled(process.env.NODE_ENV === 'development', window.location.search)
      && !this.isKubernetesLayerActive() && this.state.infrastructureObjectNodes
  }

  private onStructureComparisonResult = (result: StaggeredGroupResult | undefined) => {
    if (result !== this.state.staggeredGroupResult) this.setState({ staggeredGroupResult: result })
  }

  private renderStaggeredComparisonResult() {
    const result = this.state.staggeredGroupResult
    if (!result) return <small>배치 계산 중</small>
    const { before, after } = result
    if (!before || !after) return <small>계산량 제한으로 기존 배치 유지</small>
    const integer = (value: number) => Math.round(value).toLocaleString()
    return <div className="netdive-staggered-comparison__metrics" aria-live="polite">
      <span>{result.moves.length ? `${result.moves.length}개 그룹 이동` : '개선 후보 없음 · 기존 위치 유지'}{result.limited ? ' · 탐색 제한' : ''}</span>
      <span>폭 {integer(before.width)} → {integer(after.width)}</span>
      <span>높이 {integer(before.height)} → {integer(after.height)}</span>
      <span>교차 {before.crossings} → {after.crossings}</span>
      <span>선 겹침 {before.overlaps} → {after.overlaps}</span>
      <span>아이콘 충돌 {before.iconHits} → {after.iconHits}</span>
      <span>이름 충돌 {before.labelHits} → {after.labelHits}</span>
      <span>중간 그룹 관통 {before.groupPasses} → {after.groupPasses}</span>
      <small>집계 전 관계 · 곡선 샘플/이름 영역 추정<br />동일 유형·경로는 1회 집계 · Fit용 경계 유지</small>
    </div>
  }

  renderNodeTagButtons(classes: any) {
    return (
      <Container className={classes.nodeTagsPanel}>
        {Array.from(this.state.nodeTagStates.keys()).sort((a, b) => {
          if (a === this.config.defaultNodeTag()) {
            return -1
          } else if (b === this.config.defaultNodeTag()) {
            return 1
          }
          return 0
        }).map((tag) => (
          <Fab key={tag} variant="extended" aria-label="delete" size="small"
            color={this.state.nodeTagStates.get(tag) ? "primary" : "default"}
            className={classes.nodeTagsFab}
            onClick={this.activeNodeTag.bind(this, tag)}>
            {tag}
          </Fab>
        ))}
      </Container>
    )
  }

  renderLayerFilterMenu(classes: any) {
    const infrastructureTag = this.config.defaultNodeTag()
    const activeTag = this.activeNodeTagName()
    const activeLabel = activeTag === "kubernetes" ? "Kubernetes" : translate("infrastructureMenu")
    const activeSummary = activeLabel
    const activeIcon = activeTag === "kubernetes" ? this.kubernetesIcon() : <AccountTreeIcon fontSize="small" />
    const items = [
      {
        tag: infrastructureTag,
        label: translate("infrastructureMenu"),
        summary: translate("infrastructureLayerSummary"),
        icon: <AccountTreeIcon fontSize="small" />
      },
      {
        tag: "kubernetes",
        label: "Kubernetes",
        summary: translate("kubernetesLayerSummary"),
        icon: this.kubernetesIcon()
      }
    ]
    return (
      <React.Fragment>
        <Tooltip title={translate("layerFilter")}>
          <Button
            aria-controls="menu-layer-filter"
            aria-haspopup="true"
            onClick={(event: React.MouseEvent<HTMLElement>) => this.openMenu("layer-filter", event)}
            className={classes.layerFilterButton}>
            <span className={classes.layerFilterButtonIcon}>{activeIcon}</span>
            <span className={classes.layerFilterButtonText}>
              <span className={classes.layerFilterButtonLabel}>{translate("topologyLayer")}</span>
              <span className={classes.layerFilterButtonSummary}>{activeSummary}</span>
            </span>
            <span className={classes.layerFilterButtonChevron}><KeyboardArrowDown fontSize="small" /></span>
          </Button>
        </Tooltip>
        <Menu
          id="menu-layer-filter"
          anchorEl={this.state.anchorEl.get("layer-filter")}
          keepMounted
          open={Boolean(this.state.anchorEl.get("layer-filter"))}
          onClose={this.closeMenu.bind(this, "layer-filter")}
          classes={{ paper: classes.layerFilterMenuPaper }}>
          {items.map((item) => (
            <MenuItem
              key={item.tag}
              selected={activeTag === item.tag}
              onClick={() => this.selectTopologyLayer(item.tag)}
              className={classes.layerFilterMenuItem}>
              <ListItemIcon>{item.icon}</ListItemIcon>
              <span className={classes.layerFilterMenuText}>
                <strong>{item.label}</strong>
                <small>{item.summary}</small>
              </span>
              <span className={classes.layerFilterMenuCheck}>
                {activeTag === item.tag && <CheckIcon fontSize="small" />}
              </span>
            </MenuItem>
          ))}
        </Menu>
      </React.Fragment>
    )
  }

  renderMenuButtons(classes: any) {
    return (
      <div className={classes.toolbarUtilityActions}>
        <RelatedServicesMenu userSession={this.props.session} />
        {/* <IconButton
          aria-label="account of current user"
          aria-controls="menu-profile"
          aria-haspopup="true"
          onClick={this.openMenu.bind(this, "profile")}
          color="inherit">
          <AccountCircle />
        </IconButton> */}
        <Menu
          id="menu-profile"
          anchorEl={this.state.anchorEl.get("profile")}
          anchorOrigin={{
            vertical: 'top',
            horizontal: 'right',
          }}
          keepMounted
          transformOrigin={{
            vertical: 'top',
            horizontal: 'right',
          }}
          open={Boolean(this.state.anchorEl.get("profile"))}
          onClose={this.closeMenu.bind(this, "profile")}>
          <MenuItem onClick={this.logout.bind(this)}>Logout</MenuItem>
        </Menu>
      </div>
    )
  }

  closeAboutDialog() {
    this.setState({ isAboutOpen: false })
  }

  openAboutDialog() {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: true
    })
  }

  closeHelpDialog() {
    this.setState({ isHelpOpen: false })
  }

  openHelpDialog(helpView: HelpView = 'guide') {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isAboutOpen: false,
      isHelpOpen: true,
      helpView
    })
  }

  private setNetdiveTheme(theme: NetdiveTheme) {
    this.state.netdiveTheme = theme
    localStorage.setItem("netdive-theme", theme)
    this.setState(this.state)
  }

  private onInitialTopologyLayerChange(layer: InitialTopologyLayer) {
    localStorage.setItem(INITIAL_TOPOLOGY_LAYER_STORAGE_KEY, layer)
    this.setState({ initialTopologyLayer: layer })
  }

  private restorePreferenceDefaults() {
    localStorage.setItem("language", "ko")
    localStorage.setItem("netdive-theme", "light")
    localStorage.setItem(INITIAL_TOPOLOGY_LAYER_STORAGE_KEY, "infrastructure")
    localStorage.removeItem(TOPOLOGY_DISPLAY_OPTIONS_STORAGE_KEY)
    window.location.reload()
  }

  private renderPreferenceLabel(classes: any, icon: React.ReactNode, label: string, drawer = false) {
    return (
      <div className={drawer ? classes.drawerPreferenceLabel : classes.sideSettingsControlTitle}>
        <span className={classes.preferenceLabelIcon}>{icon}</span>
        <span>{label}</span>
      </div>
    )
  }

  private renderInitialTopologyLayerControl(classes: any, drawer = false) {
    return (
      <div className={drawer ? classes.drawerInitialLayerPanel : clsx(classes.sideSettingsControlBlock, classes.preferenceControlBlock)}>
        {this.renderPreferenceLabel(classes, <ClusterOutlined />, translate("initialTopologyLayer"), drawer)}
        <AntSegmented<InitialTopologyLayer> block
          value={this.state.initialTopologyLayer}
          onChange={this.onInitialTopologyLayerChange.bind(this)}
          aria-label={translate("initialTopologyLayer")}
          options={[{ value: 'infrastructure', label: translate('infrastructureMenu') }, { value: 'kubernetes', label: 'Kubernetes' }]} />
      </div>
    )
  }

  private renderPreferenceApplyNotice(classes: any, drawer = false) {
    return (
      <AntAlert className="netdive-preference-notice" type="info" showIcon title={translate("initialTopologyLayerDescription")} />
    )
  }

  private renderDrawerIntegrationItem(classes: any, icon: React.ReactNode, label: string, summary: string, onClick?: () => void, active?: boolean) {
    return (
      <AntMenu.Item key={label} icon={<span className="netdive-navigation-icon">{icon}</span>} className={active ? 'netdive-navigation-item-active' : undefined}
        onClick={() => {
          this.setState({ openDrawerMenuGroup: null })
          if (onClick) onClick()
        }}>
        <span className="netdive-navigation-item-text">
          <span>{label}</span>
          {summary && <small>{summary}</small>}
        </span>
      </AntMenu.Item>
    )
  }

  private renderDrawerMenuGroup(classes: any, id: string, icon: React.ReactNode, label: string, items: React.ReactNode, active?: boolean, customHeader?: React.ReactNode) {
    const visible = this.state.openDrawerMenuGroup === id
    const onVisibleChange = (open: boolean) => this.setState({ openDrawerMenuGroup: open ? id : null })
    const trigger = (
      <AntButton type="text" aria-label={label} aria-haspopup={customHeader ? 'dialog' : 'menu'}
        aria-expanded={visible} aria-controls={visible ? `netdive-navigation-${id}` : undefined}
        className={clsx(classes.drawerMenuItem, active && classes.drawerMenuItemActive)}
        onKeyDown={event => {
          if (event.key === 'Escape') onVisibleChange(false)
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault()
            onVisibleChange(true)
          }
        }}>
        <span className={classes.drawerMenuIcon}>{icon}</span>
        <span className="netdive-navigation-label">{label}</span>
      </AntButton>
    )
    // Form controls belong in a Popover, never inside a Menu's list semantics.
    if (customHeader) return (
      <AntPopover key={id} placement="rightTop" trigger="click" open={visible}
        onOpenChange={onVisibleChange} classNames={{ root: 'netdive-navigation-preferences' }}
        getPopupContainer={node => node.parentElement || document.body}
        content={<div id={`netdive-navigation-${id}`} role="dialog" aria-label={label}
          onKeyDown={event => { if (event.key === 'Escape') onVisibleChange(false) }}>
          {customHeader}{items}
        </div>}>
        {trigger}
      </AntPopover>
    )
    const menuItems: React.ReactNode[] = []
    const collectItems = (children: React.ReactNode) => React.Children.forEach(children, child => {
      if (React.isValidElement(child) && child.type === React.Fragment) collectItems(child.props.children)
      else menuItems.push(child)
    })
    collectItems(items)
    return (
      <AntDropdown key={id} placement="bottomLeft" align={{ offset: [68, -64] }} trigger={['click']} open={visible}
        onOpenChange={onVisibleChange} classNames={{ root: clsx('netdive-navigation-dropdown', id === 'problems' && 'netdive-navigation-problems') }}
        getPopupContainer={node => node.parentElement || document.body}
        popupRender={() => <AntMenu id={`netdive-navigation-${id}`} selectable={false} aria-label={label}
          onKeyDown={event => { if (event.key === 'Escape') onVisibleChange(false) }}>
          <AntMenu.ItemGroup key={id} title={label}>{menuItems}</AntMenu.ItemGroup>
        </AntMenu>}>
        {trigger}
      </AntDropdown>
    )
  }

  private openKubernetesManager() {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: true,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: false,
      kubernetesServiceExplorerOpen: false,
      kubernetesServiceSearch: '',
      kubernetesResourceExplorerNodeIDs: [],
      kubernetesResourceExplorerTitle: ''
    }, () => {
      if (this.state.kubernetesClusters.length === 0) {
        this.refreshKubernetesClusters()
      }
    })
  }

  private renderKubernetesEmptyLayer() {
    if (this.state.kubernetesLoading) {
      return <React.Fragment>
        <strong>{translate("kubernetesEmptyLoadingTitle")}</strong>
        <span>{translate("kubernetesEmptyLoadingDescription")}</span>
      </React.Fragment>
    }

    if (!this.state.moldIntegrationConnected) {
      return <React.Fragment>
        <strong>{translate("kubernetesEmptyMoldRequiredTitle")}</strong>
        <span>{translate("kubernetesEmptyMoldRequiredDescription")}</span>
        <AntButton type="primary" onClick={() => this.openMoldCredentialsPanel()}>
          {translate("kubernetesOpenMoldSettings")}
        </AntButton>
      </React.Fragment>
    }

    const hasClusters = this.state.kubernetesClusters.length > 0
    const hasSelectedClusters = this.state.kubernetesSelectedIds.length > 0
    return <React.Fragment>
      <strong>{translate(hasClusters && hasSelectedClusters
        ? "kubernetesEmptyWaitingTitle"
        : hasClusters
          ? "kubernetesEmptyInactiveTitle"
          : "kubernetesEmptyNoClustersTitle")}</strong>
      <span>{translate(hasClusters && hasSelectedClusters
        ? "kubernetesEmptyWaitingDescription"
        : hasClusters
          ? "kubernetesEmptyInactiveDescription"
          : "kubernetesEmptyNoClustersDescription")}</span>
      <AntButton type="primary" onClick={() => this.openKubernetesManager()}>
        {translate("kubernetesOpenCollectionSettings")}
      </AntButton>
    </React.Fragment>
  }

  private openInfrastructureTopology() {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: true,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: false
    }, () => this.refreshInfrastructureAgentRestartStatus())
  }

  private canManageInfrastructureAgents(): boolean {
    if (this.state.infrastructureAgentRestartAuthorized !== null) {
      return this.state.infrastructureAgentRestartAuthorized
    }
    const permissions = Array.isArray(this.props.session.permissions) ? this.props.session.permissions : []
    return permissions.some((permission: any) =>
      permission && permission.Object === "infrastructure-agent" && permission.Action === "write" && permission.Allowed === true
    )
  }

  private fetchInfrastructureAgentRestartAPI(options: RequestInit = {}): Promise<any> {
    const controller = new AbortController()
    const timeoutID = window.setTimeout(() => controller.abort(), 90000)
    return fetch("/api/infrastructure/agents/restart", {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      signal: controller.signal
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const error: any = new Error(data?.message || `Agent restart API failed: ${response.status}`)
        error.status = response.status
        error.data = data
        throw error
      }
      return data
    }).finally(() => window.clearTimeout(timeoutID))
  }

  private scheduleInfrastructureAgentRestartPoll() {
    if (this.infrastructureAgentRestartPollID) {
      window.clearTimeout(this.infrastructureAgentRestartPollID)
    }
    if (!this.state.isInfrastructurePanelOpen || !this.state.infrastructureAgentRestartStatus?.running) {
      return
    }
    this.infrastructureAgentRestartPollID = window.setTimeout(() => {
      this.refreshInfrastructureAgentRestartStatus()
    }, 2000)
  }

  private refreshInfrastructureAgentRestartStatus() {
    this.fetchInfrastructureAgentRestartAPI().then((data) => {
      this.setState({
        infrastructureAgentRestartAuthorized: true,
        infrastructureAgentRestartHosts: Array.isArray(data?.hosts) ? data.hosts : [],
        infrastructureAgentRestartStatus: data?.status || null
      }, () => this.scheduleInfrastructureAgentRestartPoll())
    }).catch((error) => {
      if (error?.status === 403) {
        this.setState({ infrastructureAgentRestartAuthorized: false })
        return
      }
      console.debug("Failed to refresh infrastructure Agent restart status", error)
    })
  }

  private openInfrastructureAgentRestartDialog() {
    if (this.state.infrastructureAgentRestartStatus?.running) {
      return
    }
    this.setState({
      infrastructureAgentRestartDialogOpen: true,
      infrastructureAgentRestartScope: "all",
      infrastructureAgentRestartSelectedHostIDs: []
    })
  }

  private refreshInfrastructureAfterAgentRestart() {
    window.setTimeout(() => {
      this.sync()
      this.refreshVmNameMap()
      this.refreshVmNetworkMap()
      this.refreshVmDetailMap()
      this.refreshMoldInventory()
      this.refreshManagementServers()
    }, 2000)
  }

  private executeInfrastructureAgentRestart() {
    const selected = this.state.infrastructureAgentRestartSelectedHostIDs
    if (this.state.infrastructureAgentRestartScope === "selected" && selected.length === 0) {
      return
    }
    const hostIds = this.state.infrastructureAgentRestartScope === "selected" ? selected : []
    this.setState({ infrastructureAgentRestartLoading: true })
    this.fetchInfrastructureAgentRestartAPI({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostIds })
    }).then((data) => {
      const status = data?.status as InfrastructureAgentRestartStatus
      const failedTargets = (status?.targets || []).filter((target) => !target.success)
      const failureDetails = failedTargets.length > 0 ? (
        <div>
          {failedTargets.map((target) => <div key={target.id || target.name}>{target.name}: {target.error || translate("infrastructureAgentRestartUnknownFailure")}</div>)}
        </div>
      ) : undefined
      if (status?.lastResult === "success") {
        this.showAppNotification('success', {
          title: translate("infrastructureAgentRestartSuccess"),
          description: `${status.succeeded}/${status.total} ${translate("infrastructureAgentRestartHostsSucceeded")}`
        })
      } else if (status?.lastResult === "partial") {
        this.showAppNotification('warning', {
          title: translate("infrastructureAgentRestartPartial"),
          description: failureDetails,
          duration: 0
        })
      } else {
        this.showAppNotification('error', {
          title: translate("infrastructureAgentRestartFailed"),
          description: failureDetails,
          duration: 0
        })
      }
      this.setState({
        infrastructureAgentRestartDialogOpen: false,
        infrastructureAgentRestartLoading: false,
        infrastructureAgentRestartStatus: status
      })
      this.refreshInfrastructureAfterAgentRestart()
      this.refreshInfrastructureAgentRestartStatus()
    }).catch((error) => {
      const status = error?.data?.status as InfrastructureAgentRestartStatus | undefined
      const failedTargets = (status?.targets || []).filter((target) => !target.success)
      this.showAppNotification('error', {
        title: translate("infrastructureAgentRestartFailed"),
        description: failedTargets.length > 0
          ? <div>{failedTargets.map((target) => <div key={target.id || target.name}>{target.name}: {target.error}</div>)}</div>
          : (error?.message || translate("infrastructureAgentRestartUnknownFailure")),
        duration: 0
      })
      this.setState({
        infrastructureAgentRestartLoading: false,
        infrastructureAgentRestartStatus: status || this.state.infrastructureAgentRestartStatus
      })
    })
  }

  private renderInfrastructureAgentRestartDialog() {
    const specific = this.state.infrastructureAgentRestartScope === "selected"
    return (
      <AntModal
        title={translate("infrastructureAgentRestartTitle")}
        open={this.state.infrastructureAgentRestartDialogOpen}
        zIndex={1400}
        confirmLoading={this.state.infrastructureAgentRestartLoading}
        okText={translate("infrastructureAgentRestartExecute")}
        cancelText={translate("cancel")}
        okButtonProps={{ disabled: this.state.infrastructureAgentRestartLoading || (specific && this.state.infrastructureAgentRestartSelectedHostIDs.length === 0) }}
        cancelButtonProps={{ disabled: this.state.infrastructureAgentRestartLoading }}
        closable={!this.state.infrastructureAgentRestartLoading}
        maskClosable={!this.state.infrastructureAgentRestartLoading}
        onCancel={() => this.setState({ infrastructureAgentRestartDialogOpen: false })}
        onOk={() => this.executeInfrastructureAgentRestart()}>
        <AntAlert
          type="warning"
          showIcon
          message={translate("infrastructureAgentRestartWarning")}
          style={{ marginBottom: 20 }}
        />
        <div style={{ marginBottom: 8, fontWeight: 600 }}>{translate("infrastructureAgentRestartScope")}</div>
        <AntRadio.Group
          value={this.state.infrastructureAgentRestartScope}
          onChange={(event) => this.setState({ infrastructureAgentRestartScope: event.target.value })}>
          <AntRadio value="all">{translate("infrastructureAgentRestartAllHosts")}</AntRadio>
          <AntRadio value="selected">{translate("infrastructureAgentRestartSpecificHosts")}</AntRadio>
        </AntRadio.Group>
        {specific &&
          <AntSelect
            mode="multiple"
            showSearch
            optionFilterProp="children"
            style={{ width: "100%", marginTop: 16 }}
            placeholder={translate("infrastructureAgentRestartSelectHosts")}
            value={this.state.infrastructureAgentRestartSelectedHostIDs}
            onChange={(values: string[]) => this.setState({ infrastructureAgentRestartSelectedHostIDs: values })}>
            {this.state.infrastructureAgentRestartHosts.map((host) => <AntSelect.Option key={host.id} value={host.id}>{host.name}</AntSelect.Option>)}
          </AntSelect>
        }
      </AntModal>
    )
  }

  private infrastructureSummary(): InfrastructureSummary {
    const summary: InfrastructureSummary = {
      hosts: 0,
      userVMs: 0,
      systemVMs: 0,
      routers: 0,
      networkObjects: 0,
      links: 0,
      totalNodes: 0,
      hostNodeIDs: [],
      userVMNodeIDs: [],
      systemVMNodeIDs: [],
      routerNodeIDs: [],
      networkObjectNodeIDs: [],
      infrastructureNodeIDs: [],
      hostsById: {}
    }

    if (!this.tc) {
      return summary
    }

    this.tc.nodes.forEach((node) => {
      if (!node || node === this.tc?.root || node.data?.Manager === "k8s") {
        return
      }
      const type = typeof node.data?.Type === "string" ? node.data.Type.toLowerCase() : ""
      const name = typeof node.data?.Name === "string" ? node.data.Name : ""
      const primaryCategory = infrastructureResourceCategory(node)
      summary.totalNodes += 1
      summary.infrastructureNodeIDs.push(node.id)

      if (primaryCategory === "host") {
        summary.hosts += 1
        summary.hostNodeIDs.push(node.id)
        summary.hostsById[node.id] = {
          id: node.id,
          name: name || node.id,
          userVMs: 0,
          systemVMs: 0,
          routers: 0,
          networkObjects: 0,
          userVMNodeIDs: [],
          systemVMNodeIDs: [],
          routerNodeIDs: [],
          networkObjectNodeIDs: []
        }
      }

      if (primaryCategory === "vm") {
        if (/^r-/.test(name)) {
          summary.routers += 1
          summary.routerNodeIDs.push(node.id)
        } else if (/^(s-|v-)/.test(name) || name === "ccvm" || name === "scvm") {
          summary.systemVMs += 1
          summary.systemVMNodeIDs.push(node.id)
        } else {
          summary.userVMs += 1
          summary.userVMNodeIDs.push(node.id)
        }
      }

      if ([
        "device",
        "bond",
        "bridge",
        "vlan",
        "switch",
        "switchport",
        "patch",
        "port",
        "ovsbridge",
        "openvswitch",
        "ovsport",
        "tun",
        "tap",
        "tuntap",
        "internal",
        "interface",
        "veth",
        "vxlan",
        "geneve",
        "gre",
        "gretap"
      ].indexOf(type) >= 0) {
        summary.networkObjects += 1
        summary.networkObjectNodeIDs.push(node.id)
      }
    })

    this.tc.nodes.forEach((node) => {
      if (!node || node === this.tc?.root || node.data?.Manager === "k8s" || node.data?.Type === "host") {
        return
      }
      const host = this.findInfrastructureHostSummary(summary, node)
      if (host) {
        this.addInfrastructureHostChildSummary(host, node)
      }
    })

    this.tc.links.forEach((link) => {
      const relationType = link.data?.RelationType
      if (relationType !== "ownership" && relationType !== "vownership") {
        summary.links += 1
      }
    })

    return summary
  }

  private findInfrastructureHostSummary(summary: InfrastructureSummary, node: Node): InfrastructureHostSummary | undefined {
    let parent = node.parent
    while (parent) {
      const host = summary.hostsById[parent.id]
      if (host) {
        return host
      }
      parent = parent.parent
    }
    return undefined
  }

  private addHostNodeID(ids: string[], nodeID: string): boolean {
    if (ids.indexOf(nodeID) >= 0) {
      return false
    }
    ids.push(nodeID)
    return true
  }

  private addInfrastructureHostChildSummary(host: InfrastructureHostSummary, node: Node) {
    if (!node || node.data?.Manager === "k8s") {
      return
    }
    const type = typeof node.data?.Type === "string" ? node.data.Type.toLowerCase() : ""
    const name = typeof node.data?.Name === "string" ? node.data.Name : ""
    if (type === "libvirt") {
      if (/^r-/.test(name)) {
        if (this.addHostNodeID(host.routerNodeIDs, node.id)) {
          host.routers += 1
        }
      } else if (/^(s-|v-)/.test(name) || name === "ccvm" || name === "scvm") {
        if (this.addHostNodeID(host.systemVMNodeIDs, node.id)) {
          host.systemVMs += 1
        }
      } else {
        if (this.addHostNodeID(host.userVMNodeIDs, node.id)) {
          host.userVMs += 1
        }
      }
      return
    }
    if ([
      "device",
      "bond",
      "bridge",
      "vlan",
      "switch",
      "switchport",
      "patch",
      "port",
      "ovsbridge",
      "openvswitch",
      "ovsport",
      "tun",
      "tap",
      "tuntap",
      "internal",
      "interface",
      "veth",
      "vxlan",
      "geneve",
      "gre",
      "gretap"
    ].indexOf(type) >= 0) {
      if (this.addHostNodeID(host.networkObjectNodeIDs, node.id)) {
        host.networkObjects += 1
      }
    }
  }

  private infrastructureFocusNodeIDs(summary: InfrastructureSummary, key: InfrastructureFocusKey): string[] {
    switch (key) {
      case "networkObjects":
        return summary.networkObjectNodeIDs
      case "routers":
        return summary.routerNodeIDs
      case "userVMs":
        return summary.userVMNodeIDs
      case "systemVMs":
        return summary.systemVMNodeIDs
      case "totalNodes":
        return summary.infrastructureNodeIDs
      default:
        return []
    }
  }

  private focusInfrastructureOverview(key: InfrastructureFocusKey | "", summary: InfrastructureSummary) {
    if (!this.tc) {
      return
    }
    if (!key) {
      this.tc.clearInfrastructureFocus()
      this.tc.unpinNodes()
      this.tc.activeNodeTag(this.config.defaultNodeTag())
      this.tc.zoomFitAfterRender()
      this.setState({ infrastructureFocus: "", nodeTagStates: this.tc.nodeTagStates })
      return
    }
    const nodeIDs = this.infrastructureFocusNodeIDs(summary, key)
    this.focusInfrastructureNodeIDs(nodeIDs)
    this.setState({ infrastructureFocus: key })
  }

  private focusInfrastructureNodeIDs(nodeIDs: string[], anchorNodeID?: string, revealTargets: boolean = false) {
    if (!this.tc) {
      return
    }
    const targets = nodeIDs.map(id => this.tc!.nodes.get(id)).filter((node): node is Node => !!node)
    const relationshipTargets = targets.filter(node => {
      if (String(node.data?.Manager || '').toLowerCase() !== 'k8s') return false
      const type = String(node.data?.Type || '').toLowerCase()
      return type !== 'cluster'
        && type !== 'node'
        && type !== 'namespace'
        && type !== 'pod'
        && type !== 'storageclass'
        && type !== 'persistentvolumeclaim'
        && type !== 'persistentvolume'
        && !KUBERNETES_WORKLOAD_TYPES.has(type)
    })
    if (targets.length > 0 && relationshipTargets.length === targets.length) {
      if (targets.length === 1) {
        this.openResourceDetailNodeID(targets[0].id)
      } else {
        this.openKubernetesResourceExplorer(targets)
      }
      return
    }
    this.syncTopologyNodeTagForNodes(nodeIDs)
    this.tc.focusInfrastructureNodes(nodeIDs, anchorNodeID, revealTargets)
  }

  navigateInfrastructureConnectedResources(nodeIDs: string[], anchorNodeID?: string, individual: boolean = false) {
    if (!this.tc || nodeIDs.length === 0) {
      return
    }
    const target = this.tc.nodes.get(nodeIDs[0])
    if ((individual || nodeIDs.length === 1) && target && isKubernetesPod(target) && !isCurrentKubernetesPod(target)) {
      this.openResourceDetailNodeID(target.id)
      return
    }
    this.syncTopologyNodeTagForNodes(nodeIDs)
    this.tc.navigateConnectedResources(nodeIDs, anchorNodeID, individual)
  }

  /**
   * Kubernetes 위험/복원력 근거 전용 강조 경로입니다.
   * 현재 레이어, 노드 집합, 펼침 상태를 유지하며 이미 렌더링된
   * Cluster/Node/Host/Switch 경로만 강조합니다.
   */
  private focusKubernetesInfrastructureEvidenceNodeIDs(nodeIDs: string[]) {
    if (!this.tc) {
      return
    }
    this.tc.focusExistingKubernetesInfrastructureEvidence(nodeIDs)
  }

  private clearKubernetesInfrastructureEvidence() {
    if (!this.tc) {
      return
    }
    this.tc.clearInfrastructureFocus()
  }

  private selectInfrastructureNodeID(nodeID: string) {
    if (!this.tc || !nodeID) {
      return
    }
    this.syncTopologyNodeTagForNodes([nodeID])
    this.tc.focusInfrastructureNodes([nodeID])
    this.tc.selectNode(nodeID, true)
  }

  private infrastructureIcon(glyph: string, _tone: string, badge?: string) {
    const icons: { [key: string]: React.ReactNode } = {
      '\uf233': <CloudServerOutlined />, '\uf108': <DesktopOutlined />,
      '\uf085': <SettingOutlined />, '\uf4d7': <ForkOutlined />,
      '\uf6ff': <ApartmentOutlined />, '\uf0e8': <ApartmentOutlined />,
      '\uf0ac': <NetworkGlobalOutlined />, '\uf542': <ClusterOutlined />,
      '\uf07b': <FolderOutlined />, '\uf5fd': <AppstoreOutlined />,
      '\uf1b3': <DeploymentUnitOutlined />
    }
    return <span className="netdive-resource-icon" aria-hidden="true">
      {icons[glyph] || <ApartmentOutlined />}{badge && <i>{badge}</i>}
    </span>
  }

  private kubernetesIcon(className?: string) {
    return (
      <span className={className} aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false" style={{ width: "1em", height: "1em", display: "block" }}>
          <path
            fill="currentColor"
            d="M12 2.25 4.13 5.72 2.18 14.1 7.62 20.9h8.76l5.44-6.8-1.95-8.38L12 2.25Zm0 2.18 5.92 2.61 1.47 6.31-4.1 5.12H8.71l-4.1-5.12 1.47-6.31L12 4.43Z" />
          <path
            fill="currentColor"
            d="M12 7.15a4.85 4.85 0 1 0 0 9.7 4.85 4.85 0 0 0 0-9.7Zm0 2.05a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z" />
          <path
            fill="currentColor"
            d="M11.1 3.5h1.8v4.9h-1.8V3.5Zm0 12.1h1.8v4.9h-1.8v-4.9ZM3.97 8.1l.9-1.56 4.24 2.45-.9 1.56L3.97 8.1Zm10.92 6.3.9-1.56 4.24 2.45-.9 1.56-4.24-2.45Zm5.14-6.3-4.24 2.45-.9-1.56 4.24-2.45.9 1.56ZM9.11 14.4l-4.24 2.45-.9-1.56 4.24-2.45.9 1.56Z" />
        </svg>
      </span>
    )
  }

  private topologyImageIcon(src: string, alt: string) {
    return <img src={src} alt={alt} />
  }

  private kubernetesResourceIcon(node: Node) {
    const attrs = this.config.nodeAttrs(node)
    if (attrs.href) return <img src={attrs.href} alt="" />
    return <span className={clsx("fa", "fas", "fa-fw", attrs.iconClass)}>{attrs.icon}</span>
  }

  private renderSidePanelClose(title: string, onClose: () => void) {
    return <AntButton className="netdive-panel-close" type="text" aria-label={`${title} 닫기`}
      onClick={onClose} icon={<CloseOutlined />} />
  }

  private renderCollectionPanelHeader(classes: any, title: string, description: string, onClose: () => void, action?: React.ReactNode) {
    return <React.Fragment>
      {this.renderSidePanelClose(title, onClose)}
      <div className={classes.collectionPanelHeader}>
      <DetailPanelHeader title={title} subtitle={description}
        titleClassName={classes.kubernetesManagerTitle} subtitleClassName={classes.kubernetesManagerDescription} />
      <AntSpace size={8} className={classes.statusSummaryActions}>
        {action}
      </AntSpace>
      </div>
    </React.Fragment>
  }

  private renderCollectionKpi(classes: any, icon: React.ReactNode, label: string, value: number,
    onClick?: () => void, disabled = false, multiline = false, className?: string, showChevron = false) {
    const interactive = !!onClick && !disabled
    return <AntCard
      classNames={{ root: clsx('netdive-summary-card', className), body: 'netdive-summary-card-body' }}
      styles={{ body: { padding: '18px 16px' } }}
      hoverable={interactive}
      role={onClick ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-disabled={onClick ? disabled : undefined}
      aria-label={`${label} ${value}`}
      onClick={interactive ? onClick : undefined}
      onKeyDown={event => {
        if (interactive && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onClick!()
        }
      }}>
      <AntCard.Meta avatar={<span className="netdive-card-avatar">{icon}</span>}
        title={multiline ? <span style={{ whiteSpace: 'pre-line' }}>{label.replace('워크로드 컨트롤러', '워크로드\n컨트롤러')}</span> : label}
        styles={{ title: { fontSize: 14, fontWeight: 500, color: '#595959' } }} />
      <AntStatistic value={value} suffix={showChevron ? <ChevronRightIcon fontSize="small" /> : undefined}
        styles={{ content: { fontSize: 26, fontWeight: 500, lineHeight: '34px', color: '#262626' } }} />
    </AntCard>
  }

  private renderInfrastructureSummaryCard(classes: any, icon: React.ReactNode, label: string, value: number, nodeIDs: string[] = []) {
    return this.renderCollectionKpi(classes, icon, label, value,
      nodeIDs.length ? () => this.focusInfrastructureNodeIDs(nodeIDs) : undefined)
  }

  private renderKubernetesTopologySummaryCard(classes: any, icon: React.ReactNode, label: string, value: number, nodeIDs: string[], onClick?: () => void, multilineLabel = false, className?: string, showChevron = false) {
    return this.renderCollectionKpi(classes, icon, label, value,
      onClick || (() => this.focusInfrastructureNodeIDs(nodeIDs)), nodeIDs.length === 0, multilineLabel, className, showChevron)
  }

  openResourceDetailNodeID(nodeID: string) {
    if (!this.tc || !nodeID || !this.tc.nodes.has(nodeID)) {
      return
    }
    // Relationship resources may intentionally be absent from the topology
    // hierarchy. Selecting the backing node still opens its existing detail
    // panel without promoting it into the execution tree.
    // Keep the source Pod/Workload selected so the detail tabs provide a
    // natural back path without changing the visible topology.
    this.tc.selectNode(nodeID, true, true)
  }

  openKubernetesResourceExplorer(nodes: Node[]) {
    if (!nodes.length) return
    const type = String(nodes[0].data?.Type || 'resource')
    const labelByType: Record<string, string> = {
      node: translate('kubernetesTopologyNodes'),
      service: translate('kubernetesTopologyServices'),
      ingress: 'Ingress',
      endpointslice: 'EndpointSlice',
      persistentvolumeclaim: 'PVC',
      persistentvolume: 'PV',
      storageclass: 'StorageClass'
    }
    this.setState({
      isKubernetesManagerOpen: true,
      kubernetesServiceExplorerOpen: true,
      kubernetesServiceSearch: '',
      kubernetesResourceExplorerNodeIDs: nodes.map(node => node.id),
      kubernetesResourceExplorerTitle: labelByType[type.toLowerCase()] || type
    })
  }

  private renderKubernetesServiceExplorer(classes: any) {
    if (!this.tc) {
      return null
    }
    const resourceValue = (data: any, paths: string[]): string => {
      for (const path of paths) {
        const value = path.split('.').reduce((source, key) => source == null ? undefined : source[key], data)
        if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
      }
      return ''
    }
    const clusterIdentity = (node: Node): { key: string, label: string } => {
      let clusterNode: Node | null | undefined = node.parent
      while (clusterNode && !(String(clusterNode.data?.Manager || '').toLowerCase() === 'k8s'
        && String(clusterNode.data?.Type || '').toLowerCase() === 'cluster')) {
        clusterNode = clusterNode.parent
      }
      const data = node.data || {}
      const directID = resourceValue(data, ['ClusterID', 'ClusterId', 'clusterId', 'K8s.ClusterID'])
      const directName = resourceValue(data, ['ClusterName', 'clusterName', 'K8s.ClusterName', 'Cluster'])
      const keys = [
        clusterNode?.id,
        clusterNode && resourceValue(clusterNode.data || {}, ['Name', 'ClusterName', 'clusterName']),
        directID,
        directName
      ].map(value => String(value || '').trim().toLowerCase()).filter(Boolean)
      const configured = this.state.kubernetesClusters.find(cluster =>
        [cluster?.id, cluster?.name]
          .map(value => String(value || '').trim().toLowerCase())
          .some(value => !!value && keys.indexOf(value) >= 0))
      const label = String(configured?.name || directName || clusterNode?.data?.Name || directID || '클러스터 확인 불가')
      return { key: String(configured?.id || directID || directName || clusterNode?.id || label), label }
    }
    const query = this.state.kubernetesServiceSearch.trim().toLowerCase()
    const configuredIDs = this.state.kubernetesServiceExplorerOpen
      ? new Set(this.state.kubernetesResourceExplorerNodeIDs)
      : new Set<string>()
    const mappedServices = Array.from(this.tc.nodes.values())
      .filter(node => configuredIDs.size > 0
        ? configuredIDs.has(node.id)
        : String(node.data?.Manager || '').toLowerCase() === 'k8s'
          && String(node.data?.Type || '').toLowerCase() === 'service')
      .map(node => {
        const data = node.data || {}
        const cluster = clusterIdentity(node)
        const name = resourceValue(data, ['Name', 'K8s.Name', 'K8s.Extra.ObjectMeta.Name', 'K8s.Extra.metadata.name']) || node.id
        const namespace = resourceValue(data, ['K8s.Namespace', 'Namespace', 'namespace', 'K8s.Extra.ObjectMeta.Namespace', 'K8s.Extra.metadata.namespace'])
        const kind = String(data.Type || 'Resource')
        const serviceType = resourceValue(data, ['K8s.Extra.Spec.Type', 'K8s.Spec.Type', 'Spec.Type', 'spec.type', 'ServiceType']) || 'Service'
        const clusterIP = resourceValue(data, ['K8s.Extra.Spec.ClusterIP', 'K8s.Spec.ClusterIP', 'Spec.ClusterIP', 'spec.clusterIP', 'ClusterIP'])
        const uid = resourceValue(data, ['K8s.Extra.ObjectMeta.UID', 'K8s.Extra.metadata.uid', 'K8s.UID', 'UID', 'uid'])
        return {
          node,
          name,
          namespace,
          kind,
          serviceType,
          clusterIP,
          clusterKey: cluster.key,
          clusterLabel: cluster.label,
          identity: `${cluster.key}/${namespace}/${uid || name}`
        }
      })
    const services = Array.from(new Map(mappedServices.map(item => [item.identity, item])).values())
      .filter(item => !query || [
        item.kind,
        item.clusterLabel,
        item.namespace,
        item.name,
        item.serviceType,
        item.clusterIP
      ].join('/').toLowerCase().includes(query))
      .sort((a, b) => `${a.clusterLabel}/${a.namespace}/${a.name}`.localeCompare(`${b.clusterLabel}/${b.namespace}/${b.name}`))

    return (
      <DetailSection
        title={this.state.kubernetesResourceExplorerTitle || 'Kubernetes 서비스'}
        description="실행 계층과 분리된 Kubernetes 관계 리소스를 탐색합니다."
        action={this.state.kubernetesServiceExplorerOpen && <AntButton size="small" onClick={() => this.setState({
              kubernetesServiceExplorerOpen: false,
              kubernetesServiceSearch: '',
              kubernetesResourceExplorerNodeIDs: [],
              kubernetesResourceExplorerTitle: ''
            })}>
              전체 서비스
            </AntButton>}
        bodyClassName={classes.kubernetesResourceExplorer}>
        <AntInput
          allowClear
          prefix={<SearchOutlined />}
          value={this.state.kubernetesServiceSearch}
          onChange={(event) => this.setState({ kubernetesServiceSearch: event.target.value })}
          placeholder="서비스 이름, 클러스터 또는 네임스페이스 검색" />
        <div className={classes.kubernetesResourceExplorerList}>
          {services.length === 0 && <div className={classes.kubernetesEmptyRow}>검색 결과가 없습니다.</div>}
          {services.map(item => (
            <button
              type="button"
              key={item.node.id}
              className={classes.kubernetesResourceExplorerItem}
              onClick={() => this.openResourceDetailNodeID(item.node.id)}>
              <span className={classes.kubernetesResourceExplorerIcon}>{this.kubernetesResourceIcon(item.node)}</span>
              <span>
                <strong title={item.name}>{item.name}</strong>
                <small className={classes.kubernetesResourceExplorerScope} title={`${item.clusterLabel}${item.namespace ? ` · ${item.namespace}` : ''}`}>
                  <b>{item.clusterLabel}</b>
                  {item.namespace && <span>네임스페이스 · {item.namespace}</span>}
                </small>
                <small>
                  {item.serviceType}
                  {item.clusterIP && <span> · {item.clusterIP === 'None' ? 'Headless' : item.clusterIP}</span>}
                </small>
              </span>
              <ChevronRightIcon fontSize="small" />
            </button>
          ))}
        </div>
      </DetailSection>
    )
  }

  private renderInfrastructureOverviewCard(classes: any, key: InfrastructureFocusKey | "", icon: React.ReactNode, label: string, description: string, count: number | string, summary: InfrastructureSummary) {
    const selected = key !== "" && this.state.infrastructureFocus === key
    return this.renderCollectionResourceCard(classes, icon, label, description, count,
      () => this.focusInfrastructureOverview(key, summary), false, selected)
  }

  private renderCollectionResourceCard(classes: any, icon: React.ReactNode, label: string, description: string,
    count: number | string, onClick: () => void, disabled = false, selected = false) {
    return (
      <AntCard
        classNames={{ root: clsx('netdive-overview-card', selected && 'is-selected'), body: 'netdive-overview-card-body' }}
        styles={{ body: { padding: '20px' } }}
        hoverable={!disabled} role="button" tabIndex={disabled ? undefined : 0}
        aria-label={`${label} ${count}`} aria-disabled={disabled} aria-pressed={selected}
        onClick={disabled ? undefined : onClick}
        onKeyDown={event => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault()
            onClick()
          }
        }}>
        <AntCard.Meta avatar={<span className="netdive-card-avatar">{icon}</span>}
          title={label} description={description || undefined}
          styles={{ title: { fontSize: 14, fontWeight: 600, color: '#262626' }, description: { fontSize: 12, lineHeight: '19px', color: '#8c8c8c' } }} />
        <span className="netdive-overview-card-value">
          <strong className={typeof count === 'string' ? 'is-text' : undefined}>{count}</strong>
          <ChevronRightIcon fontSize="small" />
        </span>
      </AntCard>
    )
  }

  private renderInfrastructureHostOverviewCard(classes: any, icon: React.ReactNode, label: string, description: string, count: number, nodeIDs: string[], anchorNodeID?: string) {
    return this.renderCollectionResourceCard(classes, icon, label, description, count,
      () => this.focusInfrastructureNodeIDs(nodeIDs, anchorNodeID), nodeIDs.length === 0)
  }

  private renderInfrastructureHostSummary(classes: any, host: InfrastructureHostSummary) {
    return (
      <div className={classes.infrastructureHostCard} key={host.id}>
        <div className={classes.infrastructureHostName}>{host.name}</div>
        <div className={classes.infrastructureHostOverviewGrid}>
          {this.renderInfrastructureHostOverviewCard(classes, this.infrastructureIcon("\uf108", "user-vm"), translate("infrastructureUserVMs"), translate("infrastructureUserVMsDescription"), host.userVMs, host.userVMNodeIDs, host.id)}
          {this.renderInfrastructureHostOverviewCard(classes, this.infrastructureIcon("\uf085", "system-vm"), translate("infrastructureSystemVMs"), translate("infrastructureSystemVMsDescription"), host.systemVMs, host.systemVMNodeIDs, host.id)}
          {this.renderInfrastructureHostOverviewCard(classes, this.infrastructureIcon("\uf4d7", "router"), translate("infrastructureRouters"), translate("infrastructureRoutersDescription"), host.routers, host.routerNodeIDs, host.id)}
          {this.renderInfrastructureHostOverviewCard(classes, this.infrastructureIcon("\uf6ff", "network"), translate("infrastructureNetworkObjects"), translate("infrastructureNetworkObjectsDescription"), host.networkObjects, host.networkObjectNodeIDs, host.id)}
        </div>
      </div>
    )
  }

  private openScreenConfigPanel() {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: true,
      isPreferencesPanelOpen: false,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: false
    })
  }

  private openPreferencesPanel() {
    this.setState({
      isEventHistoryOpen: false,
      isProblemsOpen: false,
      isInfrastructurePanelOpen: false,
      isKubernetesManagerOpen: false,
      isScreenConfigOpen: false,
      isPreferencesPanelOpen: true,
      isMoldCredentialsOpen: false,
      isHelpOpen: false,
      isAboutOpen: false
    })
  }

  private openMoldCredentialsPanel() {
    this.closeSidePanels()
    this.setState({ isMoldCredentialsOpen: true })
  }

  private refreshMoldIntegrationHealth = () => {
    if (this.disposed || this.props.dataURL || this.moldHealthRequest) return
    const controller = new AbortController()
    this.moldHealthRequest = controller
    const timeout = window.setTimeout(() => controller.abort(), 10000)
    getMoldIntegrationHealth(this.props.session, controller.signal).then(health => {
      if (!health || this.disposed || controller.signal.aborted) return
      const notification = moldIntegrationNotification(this.state.moldIntegrationHealth, health)
      if (this.state.moldIntegrationHealth?.state !== health.state) {
        window.dispatchEvent(new Event(MOLD_INTEGRATION_CHANGED_EVENT))
      }
      this.setState({ moldIntegrationHealth: health })
      if (notification) this.showAppNotification(notification, {
        title: moldIntegrationLabel(health), duration: 8, placement: 'bottomRight', closable: { 'aria-label': '알림 닫기' },
        key: 'netdive-mold-integration-health'
      }, { moldState: health.state })
    }).catch(() => { /* Netdive request errors do not prove Mold authentication failure. */ })
      .finally(() => {
        window.clearTimeout(timeout)
        if (this.moldHealthRequest === controller) this.moldHealthRequest = undefined
      })
  }

  private checkInitialMoldCredentialsSetup() {
    getMoldCredentialsStatus(this.props.session).then((status) => {
      let dismissed = false
      try {
        dismissed = window.sessionStorage.getItem(MOLD_SETUP_DISMISSED_SESSION_KEY) === '1'
      } catch (_) { /* Browsers can disable session storage. */ }
      if (!status.apiConfigured && !dismissed) {
        this.setState({ isMoldCredentialsWizardOpen: true })
      }
    }).catch((error) => {
      console.debug('Failed to read Mold credential setup status', error)
    })
  }

  private dismissMoldCredentialsWizard = () => {
    try {
      window.sessionStorage.setItem(MOLD_SETUP_DISMISSED_SESSION_KEY, '1')
    } catch (_) { /* Keep cancellation available without browser storage. */ }
    this.setState({ isMoldCredentialsWizardOpen: false })
  }

  private closeMoldCredentialsWizard = () => {
    this.setState({ isMoldCredentialsWizardOpen: false })
  }

  private completeMoldCredentialsWizard = () => {
    try {
      window.sessionStorage.removeItem(MOLD_SETUP_DISMISSED_SESSION_KEY)
    } catch (_) { /* Credential storage succeeded independently. */ }
    this.setState({ isMoldCredentialsWizardOpen: false })
    this.refreshVmNameMap()
    this.refreshVmNetworkMap()
    this.refreshVmDetailMap()
    this.refreshMoldInventory()
    this.refreshManagementServers()
    this.refreshMoldIntegrationHealth()
    this.refreshKubernetesClusters(true)
  }

  private moldCredentialsReset = () => {
    this.moldHealthRequest?.abort()
    this.moldHealthRequest = undefined
    this.setState({ moldIntegrationHealth: undefined }, () => this.refreshMoldIntegrationHealth())
    try {
      window.sessionStorage.removeItem(MOLD_SETUP_DISMISSED_SESSION_KEY)
    } catch (_) { /* Reset is complete even without browser storage. */ }
  }

  private eventHistoryTarget(node: Node): RecentViewedNodeItem {
    const attrs = this.nodeAttrs(node)
    return { id: node.id, name: this.nodeDisplayName(node), rawType: this.recentNodeRawType(node),
      layerTag: this.nodePrimaryLayerTag(node), iconGlyph: attrs.icon, iconHref: attrs.href,
      iconTone: this.recentNodeIconTone(node) }
  }

  private eventHistoryNode(event: ChangeEvent): Node | undefined {
    if (!this.tc) return undefined
    let metadata: any = {}
    try { metadata = JSON.parse(event.metadata) } catch (_) { /* Older records may have no metadata. */ }
    if (event.source === 'manual') return this.tc.nodes.get(metadata.portNodeId || manualPortMappingTopologyPortID(metadata.mappingId))
    const direct = this.tc.nodes.get(metadata.nodeId || event.resourceId)
    if (direct) return direct
    return Array.from(this.tc.nodes.values()).find(node =>
      node.data?.TID === event.resourceId ||
      (event.resourceType === 'k8s_cluster' && node.data?.MoldClusterID === event.resourceId) ||
      (event.resourceType === 'vm' && node.data?.UUID === event.resourceId) ||
      (event.source === 'kubernetes' && node.data?.K8s?.UID === event.resourceId))
  }

  private renderEventHistory(classes: any) {
    if (!this.state.isEventHistoryOpen) return null
    return <Paper className={clsx(classes.kubernetesManagerPanel, classes.kubernetesManagerPanelCompact, classes.operationListPanel, classes.eventHistoryPanel)} data-netdive-side-panel="true">
      <EventHistory userSession={this.props.session}
        renderHeader={refreshAction => this.renderCollectionPanelHeader(classes, '이벤트',
          '자원 상태와 연결 관계에서 발생한 최근 변경을 확인합니다.',
          () => this.setState({ isEventHistoryOpen: false }), refreshAction)}
        tableClassName={classes.kubernetesCollectionTable}
        canNavigate={event => !!this.eventHistoryNode(event)} onNavigate={event => {
          const node = this.eventHistoryNode(event)
          if (node) this.setState({ isEventHistoryOpen: false }, () => this.focusRecentViewedNode(this.eventHistoryTarget(node)))
        }} />
    </Paper>
  }

  private navigateProblemResource(node: Node) {
    if (!this.tc?.nodes.has(node.id)) {
      this.notify('현재 토폴로지에서 해당 자원을 찾을 수 없습니다.', 'info')
      return
    }
    if (this.problemNavigationTimer !== undefined) window.clearTimeout(this.problemNavigationTimer)
    this.setState({ isProblemsOpen: false, isSelectionOpen: true, problemContextID: node.id }, () => {
      const type = String(node.data?.Type || '').toLowerCase()
      const relationshipOnly = isKubernetesTopologyData(node.data, node.tags) && !['cluster', 'node', 'namespace', 'pod',
        'storageclass', 'persistentvolumeclaim', 'persistentvolume'].includes(type) && !KUBERNETES_WORKLOAD_TYPES.has(type)
      if (relationshipOnly) {
        this.focusInfrastructureNodeIDs([node.id], undefined, true)
      } else {
        this.syncTopologyNodeTagForNodes([node.id])
      }
      this.openSelection()
      if (!this.tc?.focusProblemResource(node.id)) {
        this.setState({ problemContextID: undefined })
        return
      }
      if (!relationshipOnly) {
        // Let the selection/Drawer commit finish, then start one camera move
        // toward final layout coordinates alongside the branch animation.
        this.problemNavigationTimer = window.setTimeout(() => {
          this.problemNavigationTimer = undefined
          const current = this.tc?.nodes.get(node.id)
          if (current?.state.selected && this.state.problemContextID === node.id
            && this.state.isSelectionOpen && !this.state.isProblemsOpen) this.tc?.centerNode(current)
        }, 0)
      }
    })
  }

  private openProblemsPanel(returnToList = false) {
    this.closeSidePanels({ isSelectionOpen: false, isTimetravelOpen: false })
    this.setState(state => ({ isProblemsOpen: true,
      problemListRevision: state.problemListRevision + (returnToList ? 1 : 0) }))
  }

  private renderProblemsPanel(classes: any) {
    if (!this.state.isProblemsOpen && !this.state.problemContextID) return null
    return <Paper className={clsx(classes.kubernetesManagerPanel, classes.kubernetesManagerPanelCompact, classes.operationListPanel, classes.problemsPanel, 'netdive-problems-workspace')}
      style={this.state.isProblemsOpen ? undefined : { display: 'none' }} data-netdive-side-panel="true">
      <ProblemsPanel nodes={Array.from(this.tc?.nodes.values() || [])} links={Array.from(this.tc?.links.values() || [])}
        suspended={!this.state.isProblemsOpen}
        listRevision={this.state.problemListRevision}
        userSession={this.props.session}
        connected={!!this.connected} synced={!!this.synced} historical={!!this.state.timeContext}
        name={node => this.nodeDisplayName(node, true)} infrastructureStatus={topologyNodeStatus}
        onRefresh={() => this.sync()} tableClassName={classes.kubernetesCollectionTable}
        renderHeader={action => this.renderCollectionPanelHeader(classes, '문제',
          '인프라스트럭처·Kubernetes 문제의 판정 근거와 연관 자원을 확인합니다.',
          () => this.setState({ isProblemsOpen: false }), action)}
        onNavigate={node => this.navigateProblemResource(node)} />
    </Paper>
  }

  private renderInfrastructurePanel(classes: any) {
    if (!this.state.isInfrastructurePanelOpen) {
      return null
    }
    const summary = this.infrastructureSummary()
    const hostSummaries = Object.values(summary.hostsById)
    return (
      <Paper className={clsx(classes.kubernetesManagerPanel, classes.infrastructureManagerPanel)} data-netdive-side-panel="true">
        {this.renderCollectionPanelHeader(classes, translate("infrastructurePanelTitle"), translate("infrastructurePanelDescription"),
          () => this.setState({ isInfrastructurePanelOpen: false }),
          this.canManageInfrastructureAgents() && <AntSpace.Compact>
            <AntButton
              loading={!!(this.state.infrastructureAgentRestartStatus?.running || this.state.infrastructureAgentRestartLoading)}
              onClick={() => this.openInfrastructureAgentRestartDialog()}>작업</AntButton>
            <AntDropdown trigger={['click']} placement="bottomRight" getPopupContainer={() => document.body}
            styles={{ root: { zIndex: 1400, width: 'max-content' } }}
            menu={{ selectable: false, items: [{ key: 'restart', label: translate('infrastructureAgentRestartAction'),
              icon: <ReloadOutlined />,
              disabled: !!(this.state.infrastructureAgentRestartStatus?.running || this.state.infrastructureAgentRestartLoading) }],
              onClick: ({ key }) => { if (key === 'restart') this.openInfrastructureAgentRestartDialog() } }}>
              <AntButton icon={<EllipsisOutlined />} aria-label="작업 메뉴" aria-haspopup="menu"
                disabled={!!(this.state.infrastructureAgentRestartStatus?.running || this.state.infrastructureAgentRestartLoading)} />
            </AntDropdown>
          </AntSpace.Compact>)}
        <div className={classes.infrastructureSummarySection}>
          <DetailInlineSectionHeader title={translate("infrastructureSummaryStatus")} />
          <div className={clsx(classes.kubernetesSummaryGrid, classes.infrastructureSummaryGrid)}>
            {this.renderInfrastructureSummaryCard(classes, this.infrastructureIcon("\uf233", "host"), translate("infrastructureHosts"), summary.hosts, summary.hostNodeIDs)}
            {this.renderInfrastructureSummaryCard(classes, this.infrastructureIcon("\uf108", "user-vm"), translate("infrastructureUserVMs"), summary.userVMs, summary.userVMNodeIDs)}
            {this.renderInfrastructureSummaryCard(classes, this.infrastructureIcon("\uf085", "system-vm"), translate("infrastructureSystemVMs"), summary.systemVMs, summary.systemVMNodeIDs)}
            {this.renderInfrastructureSummaryCard(classes, this.infrastructureIcon("\uf0e8", "network"), translate("infrastructureNetworkLinks"), summary.links)}
          </div>
        </div>
        <div className={clsx(classes.kubernetesTableHeader, classes.infrastructureOverviewSectionHeader)}>
          <div>
            <div className={classes.kubernetesSectionTitle}>{translate("infrastructureOverview")}</div>
            <div className={classes.kubernetesSectionHint}>{translate("infrastructureOverviewDescription")}</div>
          </div>
          <AntSwitch
            checked={this.state.infrastructureViewMode === 'hosts'}
            onChange={checked => this.setState({ infrastructureViewMode: checked ? 'hosts' : 'all' })}
            checkedChildren={translate('infrastructureViewHosts')}
            unCheckedChildren={translate('infrastructureViewAll')}
            aria-label="호스트별 보기"
            styles={{ root: { minWidth: 88, background: this.state.infrastructureViewMode === 'hosts' ? '#1677ff' : '#7b9dcc' } }} />
        </div>
        {this.state.infrastructureViewMode === "all" &&
          <div className={classes.infrastructureOverviewGrid}>
            {this.renderInfrastructureOverviewCard(classes, "networkObjects", this.infrastructureIcon("\uf6ff", "network"), translate("infrastructureNetworkObjects"), translate("infrastructureNetworkObjectsDescription"), summary.networkObjects, summary)}
            {this.renderInfrastructureOverviewCard(classes, "routers", this.infrastructureIcon("\uf4d7", "router"), translate("infrastructureRouters"), translate("infrastructureRoutersDescription"), summary.routers, summary)}
            {this.renderInfrastructureOverviewCard(classes, "userVMs", this.infrastructureIcon("\uf108", "user-vm"), translate("infrastructureUserVMs"), translate("infrastructureUserVMsDescription"), summary.userVMs, summary)}
            {this.renderInfrastructureOverviewCard(classes, "systemVMs", this.infrastructureIcon("\uf085", "system-vm"), translate("infrastructureSystemVMs"), translate("infrastructureSystemVMsDescription"), summary.systemVMs, summary)}
            {this.renderInfrastructureOverviewCard(classes, "totalNodes", this.infrastructureIcon("\uf233", "host"), translate("infrastructureTotalNodes"), translate("infrastructureTotalNodesDescription"), summary.totalNodes, summary)}
            {this.renderInfrastructureOverviewCard(classes, "", this.infrastructureIcon("\uf0ac", "network"), translate("infrastructureShowAll"), "", translate("all"), summary)}
          </div>
        }
        {this.state.infrastructureViewMode === "hosts" &&
          <div className={classes.infrastructureHostList}>
            {hostSummaries.length === 0 && <div className={classes.kubernetesEmptyRow}>{translate("infrastructureNoHosts")}</div>}
            {hostSummaries.map((host) => this.renderInfrastructureHostSummary(classes, host))}
          </div>
        }
        {this.renderInfrastructureAgentRestartDialog()}
      </Paper>
    )
  }

  private renderScreenConfigPanel(classes: any) {
    if (!this.state.isScreenConfigOpen) {
      return null
    }
    const options = [
      "showInfrastructureLayer",
      "showKubernetesLayer",
      "showNetworkLinkLayer",
      "showTrafficLabels",
      "nodeLabelDisplayMode",
      "showGroupNodes"
    ]
    return (
      <Paper className={classes.sideSettingsPanel} data-netdive-side-panel="true">
        <div className={classes.sideSettingsHeader}>
          <div>
            <div className={classes.sideSettingsTitle}>{translate("screenConfig")}</div>
            <div className={classes.sideSettingsDescription}>{translate("screenConfigDescription")}</div>
          </div>
          {this.renderSidePanelClose(translate('screenConfig'), () => this.setState({ isScreenConfigOpen: false }))}
        </div>
        <div className={classes.sideSettingsList}>
          {options.map((key) => (
            <div className={classes.sideSettingsRow} key={key}>
              <span>{translate(key)}</span>
              <small>{translate("screenConfigComingSoon")}</small>
            </div>
          ))}
        </div>
      </Paper>
    )
  }

  private renderPreferencesPanel(classes: any) {
    if (!this.state.isPreferencesPanelOpen) {
      return null
    }
    return (
      <Paper className={classes.sideSettingsPanel} data-netdive-side-panel="true">
        <div className={classes.sideSettingsHeader}>
          <div>
            <div className={classes.sideSettingsTitle}>{translate("preferences")}</div>
            <div className={clsx(classes.sideSettingsDescription, classes.preferenceHeaderDescription)}>{translate("preferencesDescription")}</div>
          </div>
          <div className={classes.sideSettingsHeaderActions}>
            <AntButton type="text" size="small" onClick={this.restorePreferenceDefaults.bind(this)}>
              {translate("restoreDefaults")}
            </AntButton>
            {this.renderSidePanelClose(translate('preferences'), () => this.setState({ isPreferencesPanelOpen: false }))}
          </div>
        </div>
        <div className={clsx(classes.sideSettingsList, classes.preferenceSettingsList)}>
          <div className={clsx(classes.sideSettingsControlBlock, classes.preferenceControlBlock)}>
            {this.renderPreferenceLabel(classes, <GlobalOutlined />, translate("language"))}
            <LanguageToggle />
          </div>
          <div className={clsx(classes.sideSettingsControlBlock, classes.preferenceControlBlock)}>
            {this.renderPreferenceLabel(classes, <BulbOutlined />, translate("themeSetting"))}
            <AntSegmented<NetdiveTheme> block
              value={this.state.netdiveTheme}
              onChange={value => this.setNetdiveTheme(value)}
              aria-label="Theme selection" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
          </div>
          {this.renderInitialTopologyLayerControl(classes)}
          {this.renderPreferenceApplyNotice(classes)}
        </div>
      </Paper>
    )
  }

  private renderMoldCredentialsPanel(classes: any) {
    if (!this.state.isMoldCredentialsOpen) {
      return null
    }
    return <Paper
      className={clsx(classes.kubernetesManagerPanel, classes.kubernetesManagerPanelCompact, classes.moldCredentialsPanel)}
      data-netdive-side-panel="true">
      {this.renderCollectionPanelHeader(
        classes,
        translate("moldCredentialsWizardTitle"),
        translate("moldSettingsDescription"),
        () => this.setState({ isMoldCredentialsOpen: false })
      )}
      <MoldCredentialsPanel userSession={this.props.session} health={this.state.moldIntegrationHealth}
        onSaved={this.completeMoldCredentialsWizard} onReset={this.moldCredentialsReset} />
    </Paper>
  }

  private renderMoldCredentialsWizard() {
    return <AntModal
      open={this.state.isMoldCredentialsWizardOpen}
      title={translate("moldCredentialsWizardTitle")}
      footer={null}
      width={850}
      centered
      destroyOnClose
      maskClosable={false}
      wrapClassName="mold-credentials-setup-modal"
      onCancel={this.closeMoldCredentialsWizard}>
      <MoldCredentialsPanel
        userSession={this.props.session}
        initialSetup
        onCancel={this.dismissMoldCredentialsWizard}
        onSaved={this.completeMoldCredentialsWizard} />
    </AntModal>
  }

  private renderHelpPanel(classes: any) {
    if (!this.state.isHelpOpen) {
      return null
    }
    const helpSections: Array<HelpSection> = ["menu", "toolbar", "topology"]
    const activeSection = this.state.helpActiveSection
    const isFAQ = this.state.helpView === 'faq'
    const title = translate(isFAQ ? 'faqMenu' : 'help')
    return (
      <Paper className={classes.sideSettingsPanel} data-netdive-side-panel="true">
        <div className={classes.sideSettingsHeader}>
          <div>
            <div className={classes.sideSettingsTitle}>{title}</div>
            <div className={classes.sideSettingsDescription}>{translate(isFAQ ? 'faqPanelDescription' : 'helpPanelDescription')}</div>
          </div>
          {this.renderSidePanelClose(title, () => this.setState({ isHelpOpen: false }))}
        </div>
        <div className={classes.sideSettingsList}>
          {isFAQ ? <NetdiveFAQ language={this.state.language} /> : <React.Fragment>
          <AntSegmented<HelpSection> block aria-label={translate('help')}
            value={activeSection} onChange={section => this.setState({ helpActiveSection: section })}
            options={helpSections.map(section => ({ value: section, label: translate(`helpSection-${section}`) }))} />
          {activeSection === "menu" &&
            <AntCard size="small" title={translate('helpMenuTitle')} className="netdive-help-card">
              <div className={classes.sideSettingsText}>{translate("helpMenuDescription")}</div>
              <div className={classes.helpGuideList}>
                <span>{translate("helpMenuPointCollection")}</span>
                <span>{translate("helpMenuPointKubernetes")}</span>
                <span>{translate("helpMenuPointView")}</span>
                <span>{translate("helpMenuPointPreferences")}</span>
                <span>{translate("helpMenuPointHelp")}</span>
              </div>
            </AntCard>
          }
          {activeSection === "toolbar" &&
            <AntCard size="small" title={translate('helpToolbarTitle')} className="netdive-help-card">
              <div className={classes.sideSettingsText}>{translate("helpToolbarDescription")}</div>
              <div className={classes.helpGuideList}>
                <span>{translate("helpToolbarPointLogo")}</span>
                <span>{translate("helpToolbarPointSearch")}</span>
                <span>{translate("helpToolbarPointExpand")}</span>
                <span>{translate("helpToolbarPointStatus")}</span>
                <span>{translate("helpToolbarPointDrawer")}</span>
              </div>
            </AntCard>
          }
          {activeSection === "topology" &&
            <React.Fragment>
              <AntCard size="small" title={translate('helpTopologyTitle')} className="netdive-help-card">
                <div className={classes.sideSettingsText}>{translate("helpTopologyDescription")}</div>
                <div className={classes.helpGuideList}>
                  <span>{translate("helpTopologyPointLayers")}</span>
                  <span>{translate("helpTopologyPointNode")}</span>
                  <span>{translate("helpTopologyPointLink")}</span>
                  <span>{translate("helpTopologyPointDetail")}</span>
                </div>
              </AntCard>
              <AntCard size="small" title={translate('helpKubernetesTitle')} className="netdive-help-card">
                <div className={classes.sideSettingsText}>{translate("helpKubernetesDescription")}</div>
                <div className={classes.helpGuideList}>
                  <span>{translate("helpKubernetesPointCollection")}</span>
                  <span>{translate("helpKubernetesPointTopology")}</span>
                  <span>{translate("helpKubernetesPointPolicy")}</span>
                </div>
              </AntCard>
            </React.Fragment>
          }
          <div className={classes.helpDocsCard}>
            <div>
              <div className={classes.helpGuideTitle}>{translate("helpDocsTitle")}</div>
              <div className={classes.sideSettingsText}>{translate("helpDocsDescription")}</div>
            </div>
            <AntButton size="small" href="https://docs.ablecloud.io/latest/administration/wall/netdive-guide/" target="_blank" rel="noopener noreferrer">ABLESTACK Online Docs</AntButton>
          </div>
          </React.Fragment>}
        </div>
      </Paper>
    )
  }

  private renderAboutPanel(classes: any) {
    if (!this.state.isAboutOpen) {
      return null
    }
    return (
      <Paper className={classes.sideSettingsPanel} data-netdive-side-panel="true">
        <div className={classes.sideSettingsHeader}>
          <div>
            <div className={classes.sideSettingsTitle}>ABLESTACK NETDIVE</div>
            <div className={classes.sideSettingsDescription}>{translate("aboutPanelDescription")}</div>
          </div>
          {this.renderSidePanelClose('ABLESTACK NETDIVE', () => this.setState({ isAboutOpen: false }))}
        </div>
        <div className={classes.sideSettingsList}>
          <AntCard size="small" className="netdive-help-card">
            <AntDescriptions size="small" column={1} items={[
              { key: 'version', label: translate('version'), children: '4.2.2' },
              { key: 'family', label: translate('productFamily'), children: 'ABLESTACK' },
              { key: 'vendor', label: translate('vendor'), children: 'ABLECLOUD.Co.Ltd' }
            ]} />
            <div className={classes.aboutCopyright}>Copyright © 2025 ABLECLOUD.Co.Ltd</div>
            <div className={classes.aboutActions}>
              <AntButton
                size="small"
                href="https://docs.ablecloud.io/latest/administration/wall/netdive-guide/"
                target="_blank"
                rel="noopener noreferrer">
                {translate("documentation")}
              </AntButton>
            </div>
          </AntCard>
        </div>
      </Paper>
    )
  }

  private renderKubernetesManagerPanel(classes: any) {
    if (!this.state.isKubernetesManagerOpen) {
      return null
    }
    const summary = this.kubernetesTopologySummary()
    const collectionColumns: any[] = [
      {
        title: translate("kubernetesClusterName"),
        key: "name",
        width: "14%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <KubernetesCollectionCellText
          value={cluster.name || cluster.id}
          className={classes.kubernetesNameCell} />
      },
      {
        title: translate("kubernetesClusterOwner"),
        key: "owner",
        width: "12%",
        render: (_value: any, cluster: MoldKubernetesCluster) => {
          const owner = cluster.accountName || (cluster.projectName
            ? `${translate("kubernetesClusterProject")}: ${cluster.projectName}`
            : translate("kubernetesNotCollected"))
          const ownership = [
            cluster.accountName ? `${translate("kubernetesClusterOwnerAccount")}: ${cluster.accountName}` : null,
            cluster.domainName ? `${translate("hostDomain")}: ${cluster.domainName}` : null,
            cluster.projectName ? `${translate("kubernetesClusterProject")}: ${cluster.projectName}` : null
          ].filter(Boolean).join(' · ')
          return <KubernetesCollectionCellText
            value={ownership || owner}
            displayValue={owner}
            className={classes.kubernetesMutedCell} />
        }
      },
      {
        title: translate("kubernetesMoldClusterId"),
        key: "id",
        width: "9%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <KubernetesCollectionCellText
          value={cluster.id || "-"}
          displayValue={this.compactIdentifier(cluster.id)}
          className={classes.kubernetesMutedCell} />
      },
      {
        title: translate("moldStatus"),
        key: "state",
        width: "7%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <AntTag>{this.localizeMoldState(cluster.state)}</AntTag>
      },
      {
        title: translate("kubernetesApiServer"),
        key: "apiServer",
        width: "15%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <span className={classes.kubernetesApiCell}>
          <Tooltip title={cluster.apiServer || "-"}>
            <span>{this.middleEllipsis(cluster.apiServer, 32)}</span>
          </Tooltip>
          {cluster.apiServer && <Tooltip title={this.state.kubernetesCopiedClusterId === cluster.id ? translate("copied") : translate("copy")}>
            <AntButton
              type="text"
              size="small"
              icon={<CopyOutlined />}
              aria-label={translate("copy")}
              onClick={() => this.copyKubernetesAPIServer(cluster)} />
          </Tooltip>}
        </span>
      },
      {
        title: translate("netdiveCollection"),
        key: "collection",
        width: "10%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <span className={classes.kubernetesSwitchCell}>
          <AntSwitch
            size="small"
            checked={this.isKubernetesCollectionEnabled(cluster)}
            disabled={isInactiveMoldKubernetesClusterState(cluster.state)}
            onChange={(checked) => this.onKubernetesCollectionToggle(cluster, checked)} />
          <span>{this.collectionStateLabel(cluster)}</span>
        </span>
      },
      {
        title: translate("kubernetesLastConnectionTest"),
        key: "lastTest",
        width: "12%",
        render: (_value: any, cluster: MoldKubernetesCluster) => {
          const last = this.state.kubernetesLastTests[cluster.id]
          const label = last ? `${last.ok ? translate("success") : translate("failed")} · ${last.checkedAt}` : "-"
          return <Tooltip title={label}><span className={classes.kubernetesMutedCell}>{label}</span></Tooltip>
        }
      },
      {
        title: translate("kubernetesLastCollectionStatus"),
        key: "collectionStatus",
        width: "11%",
        render: (_value: any, cluster: MoldKubernetesCluster) => <span className={classes.kubernetesMutedCell}>{this.collectionStateLabel(cluster)}</span>
      },
      {
        title: translate("kubernetesActions"),
        key: "actions",
        width: 112,
        fixed: "right",
        render: (_value: any, cluster: MoldKubernetesCluster) => {
          const last = this.state.kubernetesLastTests[cluster.id]
          const disabled = this.state.kubernetesTestLoading || this.state.kubernetesTestAllLoading
          return <span className={classes.kubernetesActionCell}>
            <AntButton type="link" size="small" onClick={() => this.testKubernetesConnection(cluster.id, true)} disabled={disabled}>{translate("connectionTest")}</AntButton>
            {last && !last.ok && <AntButton type="link" size="small" onClick={() => this.testKubernetesConnection(cluster.id, true)} disabled={disabled}>{translate("retry")}</AntButton>}
          </span>
        }
      }
    ]
    return (
      <Paper className={clsx(classes.kubernetesManagerPanel, classes.kubernetesManagerPanelCompact)} data-netdive-side-panel="true">
        {this.renderCollectionPanelHeader(classes, translate("kubernetesManagerTitle"), translate("kubernetesManagerDescription"),
          () => this.setState({ isKubernetesManagerOpen: false }))}
        <DetailInlineSectionHeader title="요약 현황" />
        <div className={clsx(classes.kubernetesSummaryGrid, classes.kubernetesTopologySummaryGrid)}>
          {this.renderKubernetesTopologySummaryCard(classes, this.infrastructureIcon("\uf542", "network"), translate("kubernetesTopologyClusters"), summary.clusters, summary.clusterNodeIDs)}
          {this.renderKubernetesTopologySummaryCard(classes, this.infrastructureIcon("\uf233", "host"), translate("kubernetesTopologyNodes"), summary.nodes, summary.nodeNodeIDs)}
          {this.renderKubernetesTopologySummaryCard(classes, this.infrastructureIcon("\uf07b", "network"), translate("kubernetesTopologyNamespaces"), summary.namespaces, summary.namespaceNodeIDs)}
          {this.renderKubernetesTopologySummaryCard(classes, this.infrastructureIcon("\uf5fd", "system-vm"), translate("kubernetesTopologyWorkloadControllers"), summary.workloads, summary.workloadNodeIDs, undefined, true)}
          {this.renderKubernetesTopologySummaryCard(classes, this.infrastructureIcon("\uf1b3", "network"), translate("kubernetesTopologyPods"), summary.pods, summary.podNodeIDs)}
          {this.renderKubernetesTopologySummaryCard(
            classes,
            <DeploymentUnitOutlined />,
            translate("kubernetesTopologyServices"),
            summary.services,
            summary.serviceNodeIDs,
            () => this.setState({
              kubernetesServiceExplorerOpen: true,
              kubernetesServiceSearch: '',
              kubernetesResourceExplorerNodeIDs: summary.serviceNodeIDs,
              kubernetesResourceExplorerTitle: 'Kubernetes 서비스'
            })
          )}
        </div>
        {this.renderKubernetesServiceExplorer(classes)}
        <DetailSection
          title={translate("kubernetesCollectionManagementSection")}
          description={this.state.kubernetesMessage || translate("kubernetesClusterListDescription")}
          action={<AntSpace.Compact>
            <AntButton onClick={() => this.setState({ kubernetesPolicyDialogOpen: true })}>작업</AntButton>
            <AntDropdown trigger={['click']} placement="bottomRight" getPopupContainer={() => document.body}
              styles={{ root: { zIndex: 1400, width: 'max-content' } }}
              menu={{ selectable: false, items: [
                { key: 'policy', label: translate('kubernetesCollectionPolicy'), icon: <InfoCircleOutlined /> },
                { key: 'refresh', label: translate('refresh'), icon: <ReloadOutlined /> },
                { key: 'test-all', label: this.state.kubernetesTestAllLoading ? translate('kubernetesTestAllRunning') : translate('kubernetesTestAll'),
                  icon: <ClusterOutlined />,
                  disabled: this.state.kubernetesTestLoading || this.state.kubernetesTestAllLoading || this.state.kubernetesClusters.length === 0 }
              ], onClick: ({ key }) => {
                if (key === 'policy') this.setState({ kubernetesPolicyDialogOpen: true })
                if (key === 'refresh') this.refreshKubernetesClusters()
                if (key === 'test-all') this.testAllKubernetesConnections()
              } }}>
              <AntButton icon={<EllipsisOutlined />} aria-label="Kubernetes 수집 작업 메뉴" aria-haspopup="menu" />
            </AntDropdown>
          </AntSpace.Compact>}>
          <DetailTable<MoldKubernetesCluster>
            className={classes.kubernetesCollectionTable}
            rowKey="id"
            columns={collectionColumns}
            scroll={{ x: 1040 }}
            dataSource={this.state.kubernetesClusters}
            locale={{ emptyText: this.state.kubernetesLoading ? translate("loading") : translate("kubernetesNoClusters") }} />
        </DetailSection>
      </Paper>
    )
  }

  private renderKubernetesDialogs(classes: any) {
    const confirmCluster = this.selectedKubernetesCluster(this.state.kubernetesConfirmClusterId)
    const stopCluster = this.selectedKubernetesCluster(this.state.kubernetesStopClusterId)
    const testCluster = this.selectedKubernetesCluster(this.state.kubernetesTestClusterId)
    const defaultEnabledKubernetesProbes = ["cluster", "namespace", "node", "pod", "service", "deployment", "daemonset", "statefulset", "persistentvolumeclaim", "persistentvolume", "storageclass", "ingress", "networkpolicy"]
    const defaultDisabledKubernetesProbes = ["secret", "configmap"]
    return (
      <React.Fragment>
        <AntModal open={!!this.state.kubernetesConfirmClusterId} centered width={460} zIndex={1400}
          wrapClassName="netdive-collection-confirm"
          title={translate("kubernetesEnableConfirmTitle")}
          onCancel={() => this.setState({ kubernetesConfirmClusterId: "" })}
          onOk={this.confirmKubernetesEnable.bind(this)}
          okText={translate("activate")} cancelText={translate("cancel")}>
          <p>{translate("kubernetesEnableConfirmDescription")}</p>
          {confirmCluster && <div className="netdive-collection-confirm-target"><ClusterOutlined />{confirmCluster.name || confirmCluster.id}</div>}
        </AntModal>
        <Dialog open={!!this.state.kubernetesStopClusterId} onClose={() => this.setState({ kubernetesStopClusterId: "" })} maxWidth="xs" fullWidth>
          <DialogTitle>{translate("kubernetesDisableConfirmTitle")}</DialogTitle>
          <DialogContent>
            <div className={classes.kubernetesDialogText}>{translate("kubernetesDisableConfirmDescription")}</div>
            {stopCluster && <div className={classes.kubernetesDialogTarget}>{stopCluster.name || stopCluster.id}</div>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => this.setState({ kubernetesStopClusterId: "" })}>{translate("cancel")}</Button>
            <Button color="primary" onClick={this.confirmKubernetesDisable.bind(this)}>{translate("deactivate")}</Button>
          </DialogActions>
        </Dialog>
        <Dialog open={this.state.kubernetesTestDialogOpen} onClose={() => this.setState({ kubernetesTestDialogOpen: false })} maxWidth="sm" fullWidth>
          <DialogTitle>{translate("connectionTest")}</DialogTitle>
          <DialogContent className={classes.kubernetesTestDialogContent}>
            <div className={classes.kubernetesDialogTarget}>
              <small>{translate("kubernetesTestDescription")}</small>
            </div>
            <div className={classes.kubernetesTestSummary}>{this.kubernetesTestSummaryText()}</div>
            <div className={classes.kubernetesCheckList} ref={this.kubernetesCheckListRef}>
              {!this.state.kubernetesTestLoading && this.state.kubernetesTestResults.length === 0 && <div className={classes.kubernetesEmptyRow}>{translate("kubernetesNoTestResult")}</div>}
              {this.state.kubernetesTestResults.map((check) => (
                <div key={check.key} className={classes.kubernetesCheckItem}>
                  <span className={check.waiting ? classes.kubernetesCheckWaiting : check.pending ? classes.kubernetesCheckPending : check.ok ? classes.kubernetesCheckOk : classes.kubernetesCheckFail}>{check.waiting ? <AccessTimeIcon /> : check.pending ? <AccessTimeIcon /> : check.ok ? <CheckCircleIcon /> : <ErrorOutlineIcon />}</span>
                  <span>
                    <strong>{this.kubernetesCheckLabel(check)}</strong>
                    <small>{check.waiting ? (check.message || translate("waiting")) : check.pending ? (check.message || translate("testing")) : check.ok ? (check.message || translate("success")) : (check.message || translate("failed"))}</small>
                    {!check.waiting && !check.pending && !check.ok && check.reason && <small>{check.reason}</small>}
                  </span>
                </div>
              ))}
            </div>
          </DialogContent>
          <DialogActions>
            {testCluster && <Button onClick={() => this.testKubernetesConnection(testCluster.id, true)} disabled={this.state.kubernetesTestLoading}>{translate("retry")}</Button>}
            <Button onClick={() => this.setState({ kubernetesTestDialogOpen: false })}>{translate("close")}</Button>
          </DialogActions>
        </Dialog>
        <AntModal open={this.state.kubernetesPolicyDialogOpen} centered width={760} zIndex={1400}
          title={translate('kubernetesCollectionPolicy')}
          onCancel={() => this.setState({ kubernetesPolicyDialogOpen: false })}
          footer={<AntButton type="primary" size="small" onClick={() => this.setState({ kubernetesPolicyDialogOpen: false })}>{translate('close')}</AntButton>}>
          <p className="netdive-policy-description">{translate('kubernetesCollectionPolicyDescription')}</p>
          <AntAlert type="info" showIcon title={translate('kubernetesCollectionPolicyNotice')} />
          <div className="netdive-policy-sections">
            <AntCard size="small" title={translate('kubernetesDefaultEnabledProbes')}>
              <p className="netdive-policy-hint">{translate('kubernetesDefaultEnabledProbesDescription')}</p>
              <ul className="netdive-policy-resources">
                {defaultEnabledKubernetesProbes.map(probe => <li key={probe}><CheckOutlined className="netdive-policy-included" /><span>{probe}</span></li>)}
              </ul>
            </AntCard>
            <AntCard size="small" title={translate('kubernetesDefaultDisabledProbes')}>
              <p className="netdive-policy-hint">{translate('kubernetesDefaultDisabledProbesDescription')}</p>
              <ul className="netdive-policy-resources netdive-policy-resources-excluded">
                {defaultDisabledKubernetesProbes.map(probe => <li key={probe}><StopOutlined className="netdive-policy-excluded" /><span>{probe}</span></li>)}
              </ul>
            </AntCard>
          </div>
        </AntModal>
      </React.Fragment>
    )
  }

  private renderDrawerMenu(classes: any) {
    return (
      <div className={classes.drawerMenu}>
        <div className={classes.drawerMenuHeader}>
          <img
            src="assets/mini-logo-ablestack.png"
            alt="ABLESTACK"
            className={classes.drawerBrandLogo}
          />
        </div>
        {this.renderDrawerMenuGroup(
          classes,
          "collection",
          <CompassOutlined />,
          translate("collectionSection"),
          <React.Fragment>
            {this.renderDrawerIntegrationItem(classes, <AccountTreeIcon fontSize="small" />, translate("infrastructureMenu"), translate("infrastructureMenuSummary"), () => this.openInfrastructureTopology(), this.state.isInfrastructurePanelOpen)}
            {this.renderDrawerIntegrationItem(classes, this.kubernetesIcon('netdive-navigation-kubernetes-icon'), translate("kubernetesCollectionMenu"), translate("kubernetesMenuSummary"), () => this.openKubernetesManager(), this.state.isKubernetesManagerOpen)}
          </React.Fragment>,
          this.state.isInfrastructurePanelOpen || this.state.isKubernetesManagerOpen
        )}
        {this.renderDrawerMenuGroup(
          classes,
          "events",
          <HistoryOutlined className={classes.drawerEventIcon} />,
          '이벤트',
          this.renderDrawerIntegrationItem(
            classes,
            <HistoryOutlined className={classes.drawerEventIcon} />,
            '이벤트 목록',
            '자원 상태와 연결 관계의 최근 변경',
            () => {
              this.closeSidePanels()
              this.setState({ isEventHistoryOpen: true })
            },
            this.state.isEventHistoryOpen
          ),
          this.state.isEventHistoryOpen
        )}
        {this.renderDrawerMenuGroup(
          classes,
          'problems',
          <ExclamationCircleOutlined />,
          '문제',
          this.renderDrawerIntegrationItem(classes, <ExclamationCircleOutlined />, '문제 리스트',
            '문제 자원 · 확인 필요 · 수집 상태 확인', () => {
              this.openProblemsPanel()
            }, this.state.isProblemsOpen),
          this.state.isProblemsOpen
        )}
        <div className={classes.drawerMenuDivider} role="separator" aria-hidden="true" />
        {this.renderDrawerMenuGroup(
          classes,
          "mold-credentials",
          <KeyOutlined />,
          "연동 설정",
          this.renderDrawerIntegrationItem(
            classes,
            <KeyOutlined />,
            "Mold API 연동",
            "API 및 DB 인증 정보 설정",
            () => this.openMoldCredentialsPanel(),
            this.state.isMoldCredentialsOpen
          ),
          this.state.isMoldCredentialsOpen
        )}
        {this.renderDrawerMenuGroup(
          classes,
          "preferences",
          <SettingOutlined />,
          translate("preferences"),
          <React.Fragment>
            <div className={classes.drawerPreferenceSection}>
              {this.renderPreferenceLabel(classes, <GlobalOutlined />, translate("language"), true)}
              <LanguageToggle />
            </div>
            <div className={classes.drawerPreferenceSection}>
              {this.renderPreferenceLabel(classes, <BulbOutlined />, translate("themeSetting"), true)}
              <AntSegmented<NetdiveTheme> block
                value={this.state.netdiveTheme}
                onChange={value => this.setNetdiveTheme(value)}
                aria-label="Theme selection" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
            </div>
            {this.renderInitialTopologyLayerControl(classes, true)}
            {this.renderPreferenceApplyNotice(classes, true)}
          </React.Fragment>,
          false,
          <div className={classes.drawerPreferencesHeader}>
            <div className={classes.drawerPreferencesHeaderText}>
              <strong>{translate("preferences")}</strong>
              <small>{translate("preferencesDescription")}</small>
            </div>
            <AntButton type="link" size="small" onClick={this.restorePreferenceDefaults.bind(this)}>
              {translate("restoreDefaults")}
            </AntButton>
          </div>
        )}
        {this.renderDrawerMenuGroup(
          classes,
          "help",
          <QuestionCircleOutlined />,
          translate("helpSection"),
          <React.Fragment>
            {this.renderDrawerIntegrationItem(classes, <ReadOutlined />, "Help", "", () => this.openHelpDialog(), this.state.isHelpOpen && this.state.helpView === 'guide')}
            {this.renderDrawerIntegrationItem(classes, <CommentOutlined />, translate('faqMenu'), "", () => this.openHelpDialog('faq'), this.state.isHelpOpen && this.state.helpView === 'faq')}
            {this.renderDrawerIntegrationItem(classes, <InfoCircleOutlined />, "About", "", this.openAboutDialog.bind(this), this.state.isAboutOpen)}
          </React.Fragment>,
          this.state.isHelpOpen || this.state.isAboutOpen
        )}
      </div>
    )
  }


  onNavigate(date: Date) {
    this.state.isTimetravelOpen = false
    this.state.timeContext = date
    this.state.wsContext.Time = date.getTime()
    this.setState(this.state)
    this.sync()
  }

  render() {
    const { classes } = this.props
    const detailOpen = this.state.isSelectionOpen && !this.state.isTimetravelOpen && !this.state.isProblemsOpen
    const detailNodeID = detailOpen ? [...this.props.selection].reverse().find(resource => resource.type === 'node')?.id : undefined
    const isDark = this.state.netdiveTheme === "dark"
    const infrastructureHostSummaries = this.infrastructureSummary().hostsById
    return (
      <div className={clsx(classes.app, isDark && classes.appDark)}>
        <CssBaseline />
        {this.connection()}
        <AppBar position="absolute" className={clsx(classes.appBar, classes.appBarShift)}>
          <Toolbar className={classes.toolbar}>
            {this.config.subTitle &&
              <Typography className={classes.subTitle} variant="caption">{this.config.subTitle()}</Typography>
            }
            <div className={classes.search}>
              <AutoCompleteInput placeholder={this.searchPlaceholder()} suggestions={this.state.suggestions}
                activeLayer={this.isKubernetesLayerActive() ? 'kubernetes' : 'infrastructure'}
                recentIDs={this.state.recentViewedNodes.map(item => item.id)} onSelect={this.onSearchSelect.bind(this)} onChange={this.onSearchChange.bind(this)} />
            </div>
            <span className={classes.toolbarSectionDivider} />
            {this.renderLayerFilterMenu(classes)}
            {!this.isKubernetesLayerActive() && <MoldNetworkViewControl
              classes={classes}
              networks={this.state.moldNetworks || getMoldNetworkIndex(this.state.vmNetworkMap, this.state.vmDetailMap).networks}
              linkedNetworks={getMoldNetworkIndex(this.state.vmNetworkMap, this.state.vmDetailMap).networks}
              value={this.state.moldNetworkFocusID}
              onChange={moldNetworkFocusID => this.setState({ moldNetworkFocusID })} />}
            <span className={classes.toolbarSectionDivider} />
            <div className={classes.toolbarActionCluster}>
              <div className={classes.toolbarActionGroup}>
                <Tooltip title={translate("expandAllNodes")}>
                  <IconButton
                    color="inherit"
                    aria-label={translate('expandAllNodes')}
                    onClick={this.expandAllNodes.bind(this)}
                    className={classes.topologyIconButton}
                  >
                    <UnfoldMoreIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title={translate("collapseAllNodes")}>
                  <IconButton
                    color="inherit"
                    aria-label={translate('collapseAllNodes')}
                    onClick={this.collapseAllNodes.bind(this)}
                    className={classes.topologyIconButton}
                  >
                    <UnfoldLessIcon />
                  </IconButton>
                </Tooltip>
                {this.isKubernetesLayerActive() &&
                  <Tooltip title={this.state.kubernetesProblemsOnly ? "전체 자원 보기" : "이상 자원만 보기"}>
                    <IconButton
                      color="inherit"
                      aria-pressed={this.state.kubernetesProblemsOnly}
                      aria-label={this.state.kubernetesProblemsOnly ? "전체 자원 보기" : "이상 자원만 보기"}
                      onClick={this.toggleKubernetesProblemsOnly.bind(this)}
                      className={clsx(
                        classes.topologyIconButton,
                        this.state.kubernetesProblemsOnly && classes.topologyIconButtonActive
                      )}
                    >
                      <FilterOutlined />
                    </IconButton>
                  </Tooltip>
                }
              </div>
              {this.renderTopologyZoomControls(classes)}
              <Tooltip title={translate("topologyZoomFit")}>
                <IconButton color="inherit" aria-label={translate("topologyZoomFit")}
                  onClick={this.fitTopology.bind(this)}
                  className={clsx(classes.topologyIconButton, classes.topologyTextIconButton, classes.topologyStandaloneButton)}>
                  <span>{translate("topologyZoomFitShort")}</span>
                </IconButton>
              </Tooltip>
              <Tooltip title={translate("refresh")}>
                <IconButton color="inherit" aria-label={translate("refresh")} onClick={this.sync.bind(this)}
                  className={clsx(classes.topologyIconButton, classes.topologyStandaloneButton)}>
                  <RefreshIcon />
                </IconButton>
              </Tooltip>
            </div>
            <div className={classes.grow} />
            {!this.props.dataURL && <NotificationCenter userSession={this.props.session} health={this.state.moldIntegrationHealth} />}
            {this.renderMenuButtons(classes)}
          </Toolbar>
        </AppBar>
        <Drawer
          variant="permanent"
          classes={{
            paper: classes.drawerPaper,
          }}
          open={true}>
          <div className={classes.drawerCard} data-netdive-drawer="true">
          {this.renderDrawerMenu(classes)}
          </div>
        </Drawer>
        {this.renderInfrastructurePanel(classes)}
        {this.renderProblemsPanel(classes)}
        {this.renderEventHistory(classes)}
        {this.renderKubernetesManagerPanel(classes)}
        {this.renderScreenConfigPanel(classes)}
        {this.renderPreferencesPanel(classes)}
        {this.renderMoldCredentialsPanel(classes)}
        {this.renderMoldCredentialsWizard()}
        {this.renderHelpPanel(classes)}
        {this.renderAboutPanel(classes)}
        {this.renderKubernetesDialogs(classes)}
        <main className={classes.content}>
          {this.state.externalObjectNavigation && <div className="netdive-external-object-navigation" data-netdive-external-navigation="true">
            <AntAlert type={this.state.externalObjectNavigation.state === 'ready' || this.state.externalObjectNavigation.state === 'resolving' ? 'info' : 'warning'} showIcon
              title={this.state.externalObjectNavigation.message}
              action={<React.Fragment>{!['ready', 'resolving', 'invalid'].includes(this.state.externalObjectNavigation.state) && <AntButton size="small" onClick={this.checkExternalObjectAccess}>다시 확인</AntButton>}
                <AntButton size="small" onClick={this.clearExternalObjectNavigation}>전체 토폴로지</AntButton></React.Fragment>} />
          </div>}
          <div className="netdive-topology-workspace"
            data-detail-state={this.state.isTimetravelOpen ? 'timeline' : detailOpen ? 'open' : 'closed'}>
          <div className="netdive-topology-workspace__scene">
          {this.renderTopologyFloatingPanel(classes)}
          <Container maxWidth="xl" className={classes.container}>
            <Topology className={classes.topology} ref={node => {
              this.tc = node
              if (node) node.setKubernetesProblemsOnly(this.state.kubernetesProblemsOnly)
            }}
              nodeAttrs={this.nodeAttrs.bind(this)}
              detailNodeID={detailNodeID}
              problemPanelOpen={this.state.isProblemsOpen}
              onReturnToProblems={() => this.openProblemsPanel(true)}
              onProblemResourceNavigate={node => this.navigateProblemResource(node)}
              onProblemFocusCleared={() => this.setState({ problemContextID: undefined })}
              linkAttrs={this.linkAttrs.bind(this)}
              onNodeSelected={this.onNodeSelected.bind(this)}
              captureRelationshipSelection={this.captureRelationshipSelection}
              restoreRelationshipSelection={this.restoreRelationshipSelection}
              sortNodesFnc={this.sortNodesFnc.bind(this)}
              weightTitles={this.config.weightTitles()}
              groupSize={this.config.groupSize.bind(this.config)}
              groupThreshold={this.config.groupThreshold.bind(this.config)}
              groupType={this.config.groupType.bind(this.config)}
              groupName={this.config.groupName.bind(this.config)}
              nodeVisible={this.kubernetesTopologyNodeVisible.bind(this)}
              displayNodeVisible={this.topologyDisplayNodeVisible.bind(this)}
              onClick={this.onTopologyClick.bind(this)}
              onLinkSelected={this.onLinkSelected.bind(this)}
              onLinkTagChange={this.onLinkTagChange.bind(this)}
              onNodeClicked={this.config.nodeClicked.bind(this.config)}
              onNodeDblClicked={this.config.nodeDblClicked.bind(this.config)}
              defaultNodeTag={this.config.defaultNodeTag.bind(this.config)}
              defaultLinkTagMode={this.config.defaultLinkTagMode.bind(this.config)}
              vmNameMap={this.state.vmNameMap}
              vmNetworkMap={this.state.vmNetworkMap}
              moldNetworkFocusID={this.isKubernetesLayerActive() ? undefined : this.state.moldNetworkFocusID}
              infrastructureVMLayout={this.isKubernetesLayerActive() ? 'linear' : this.state.infrastructureVMLayout}
              canvasPattern={this.state.topologyDisplayOptions.canvasPattern} topologyTheme={this.state.netdiveTheme}
              infrastructureNodeView={this.state.infrastructureObjectNodes ? 'objects' : 'cards'}
              structureCompareMode={this.spaceComparisonEnabled() ? this.state.topologySpaceMode
                : this.staggeredComparisonEnabled() ? this.state.staggeredGroups ? 'staggered' : 'current'
                  : !this.isKubernetesLayerActive() && this.state.infrastructureObjectNodes ? 'adaptive-grid' : 'current'}
              switchPortGridColumns={this.spaceComparisonEnabled() ? this.state.switchPortGridColumns : undefined}
              switchConnectionBundles={this.state.topologySwitchBundles
                && topologySwitchBundleComparisonEnabled(process.env.NODE_ENV === 'development', window.location.search)}
              onStructureComparisonResult={this.staggeredComparisonEnabled() ? this.onStructureComparisonResult : undefined}
              kubernetesNodeView={this.state.kubernetesObjectNodes ? 'objects' : 'cards'}
              onInfrastructureVMLayoutResult={infrastructureVMLayoutResult => this.setState({ infrastructureVMLayoutResult })}
              resourceSession={this.props.session}
              resourceDataEnabled={!this.state.isTimetravelOpen && !this.state.timeContext}
              kubernetesClusters={this.state.kubernetesClusters}
              moldInventory={this.state.moldInventory}
              vmDetailMap={this.state.vmDetailMap}
              infrastructureHostSummaries={infrastructureHostSummaries}
              onZoomChange={this.onTopologyZoomChange.bind(this)}
              emptyKubernetesContent={this.renderKubernetesEmptyLayer()}
            />
          </Container>
          </div>
          <Container className={classes.rightPanel} data-netdive-object-panel="true"
            aria-hidden={!detailOpen && !this.state.isTimetravelOpen ? true : undefined}
            ref={(panel: HTMLDivElement | null) => panel?.toggleAttribute('inert', !detailOpen && !this.state.isTimetravelOpen)}
            style={this.state.isProblemsOpen ? { display: 'none' } : undefined}>
            <TopologyDetailResizeHandle />
            <Paper id="netdive-object-panel-content" className={clsx(classes.rightPanelPaper, (!this.state.isSelectionOpen && !this.state.isTimetravelOpen) && classes.rightPanelPaperClose)}
              square={true}>
              {!this.state.isTimetravelOpen &&
                <SelectionPanel onLocation={this.onSelectionLocation.bind(this)} onClose={this.onSelectionClose.bind(this)} config={this.config}
                  nodeResourceSource={this.tc}
                  previousSelectionName={this.previousSelection()?.item.name}
                  onPreviousSelection={this.navigateToPreviousSelection.bind(this)}
                  nextSelectionName={this.nextSelection()?.item.name}
                  onNextSelection={this.navigateToNextSelection.bind(this)}
                  buttonsContent={this.actionButtons.bind(this)} panelsContent={this.dataPanels.bind(this)} moldInventory={this.state.moldInventory} infrastructureHostSummaries={infrastructureHostSummaries} kubernetesClusters={this.state.kubernetesClusters}
                  vmNameMap={this.state.vmNameMap} vmNetworkMap={this.state.vmNetworkMap} vmDetailMap={this.state.vmDetailMap} managementServers={this.state.managementServers}
                  groupVisibleNodeIDs={this.state.groupVisibleNodeIDs}
                  hideDownNodes={this.state.topologyDisplayOptions.hideDownNodes}
                  onHideDownNodesChange={this.isKubernetesLayerActive() ? undefined : (checked: boolean) => this.setTopologyDisplayOption('hideDownNodes', checked)}
                  nodeDisplayName={this.nodeDisplayName.bind(this)}
                  topologyBadgeChildren={(node: Node) => this.tc ? this.tc.topologyBadgeChildren(node) : []}
                  onGroupChildToggle={this.toggleGroupChildDisplayFromPanel.bind(this)}
                  onGroupChildFocus={this.focusGroupChildFromPanel.bind(this)}
                  onGroupChildrenDisplayChange={this.setGroupChildrenDisplayFromPanel.bind(this)}
                  onContextNavigate={this.focusGroupChildFromPanel.bind(this)} />
              }
              {this.state.isTimetravelOpen &&
                <TimetravelPanel config={this.config} onNavigate={this.onNavigate.bind(this)} />
              }
            </Paper>
          </Container>
          </div>
          {this.renderFilters(classes)}
          {this.renderLinkTagButtons(classes)}
        </main>
      </div>
    )
  }
}

export const mapStateToProps = (state: AppState) => ({
  selection: state.selection,
  session: state.session,
})

export const mapDispatchToProps = ({
  selectElement,
  unselectElement,
  restoreSelection,
  bumpRevision,
  closeSession,
})

export default withStyles(styles)(connect(mapStateToProps, mapDispatchToProps)(withSnackbar(withRouter(App))))
