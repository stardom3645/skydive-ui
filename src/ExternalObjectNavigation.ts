import type { RelationNode, RelationEdge } from './TopologyRelationTraversal'
import { kubernetesObjectIdentity, kubernetesRelation } from './KubernetesRelations'
import { isKubernetesTopologyData } from './KubernetesInfrastructureEvidence'

export type ExternalObjectSelector = { kind: 'vm'; id: string } | { kind: 'graph'; id: string }
    | { kind: 'kubernetes'; id: string; clusterUID: string }
export interface ExternalObjectContext { from?: string; to?: string; dashboardUID?: string; panelID?: string; orgID?: string }
export interface ExternalObjectRequest { selector: ExternalObjectSelector; context: ExternalObjectContext }
export type ExternalObjectResult = { state: 'ready'; nodeID: string }
    | { state: 'not-found' | 'ambiguous' | 'unsupported'; message: string }

export const canonicalVMUUID = (value: unknown): string | undefined => {
    if (typeof value !== 'string' || !/^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(value)) return
    const compact = value.replace(/-/g, '').toLowerCase()
    if (/^0+$/.test(compact)) return
    return compact.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
const opaqueID = (value: string) => !!value && value.length <= 200 && !/[\s\x00-\x1f\x7f/?#&]/.test(value)
const dashboardUID = (value: string) => /^[a-zA-Z\d_-]{1,40}$/.test(value)
const timeValue = (value: string) => /^\d{1,16}$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) <= 8640000000000000
    || /^now(?:-\d{1,5}(?:ms|[smhdwMy]))?(?:\/[smhdwMy])?$/.test(value)
export const validExternalObjectContext = ({ from, to, dashboardUID: uid, panelID: panel, orgID }: ExternalObjectContext) =>
    (!!from === !!to) && (!from || timeValue(from) && timeValue(to!))
    && !(from && to && /^\d+$/.test(from) && /^\d+$/.test(to) && Number(from) >= Number(to))
    && (!uid || dashboardUID(uid)) && (!panel || /^[1-9]\d{0,8}$/.test(panel)) && (!orgID || /^[1-9]\d{0,9}$/.test(orgID))

/** The URL identifies an object, never an endpoint, credential or external URL. */
export function parseExternalObjectRequest(search: string): { request?: ExternalObjectRequest; error?: string } {
    const p = new URLSearchParams(search)
    if (!['ndv', 'ndKind', 'ndID', 'ndClusterUID'].some(key => p.has(key))) return {}
    const invalid = { error: '객체 탐색 링크의 식별자 또는 버전이 올바르지 않습니다.' }
    if (p.has('config') || p.has('data')) return invalid
    for (const key of ['ndv', 'ndKind', 'ndID', 'ndClusterUID', 'from', 'to', 'wallDashboard', 'wallPanel', 'wallOrg']) if (p.getAll(key).length > 1) return invalid
    const kind = p.get('ndKind'), id = p.get('ndID') || '', clusterUID = p.get('ndClusterUID') || ''
    if (p.get('ndv') !== '1' || !opaqueID(id)) return invalid
    let selector: ExternalObjectSelector
    if (kind === 'vm') {
        if (id === '$__all' || id === 'All') return { error: 'Wall에서 단일 VM을 선택한 뒤 관계 탐색을 열어주세요.' }
        const uuid = canonicalVMUUID(id); if (!uuid || clusterUID) return invalid
        selector = { kind, id: uuid }
    } else if (kind === 'graph' && !clusterUID) selector = { kind, id }
    else if (kind === 'kubernetes' && opaqueID(clusterUID)) selector = { kind, id, clusterUID }
    else return invalid
    const from = p.get('from') || undefined, to = p.get('to') || undefined
    const uid = p.get('wallDashboard') || undefined, panel = p.get('wallPanel') || undefined
    const context = { from, to, dashboardUID: uid, panelID: panel, orgID: p.get('wallOrg') || undefined }
    if (!validExternalObjectContext(context)) return invalid
    return { request: { selector, context } }
}

const live = (node: RelationNode) => !node.data?.DeletedAt && !node.data?.IsTopologyGroup && node.id !== 'root'
const kube = (node: RelationNode) => isKubernetesTopologyData(node.data)

/** Existing kube-system Namespace UID identifies a cluster incarnation. It is
 * also used by the existing Mold summary API; it is not a new Kubernetes UID.
 * Anchor it through collected ownership, never a cluster-name-only lookup. */
export function kubernetesIncarnations(nodes: Map<string, RelationNode>, edges: Iterable<RelationEdge>) {
    const anchors: Array<{ uid: string; rootID: string }> = []
    for (const edge of edges) {
        const { source, target } = edge
        if (edge.data?.DeletedAt || !nodes.has(source.id) || !nodes.has(target.id) || !live(source) || !live(target)) continue
        if (String(source.data?.Type).toLowerCase() !== 'cluster' || String(target.data?.Type).toLowerCase() !== 'namespace'
            || target.data?.Name !== 'kube-system' || kubernetesRelation(edge)?.type !== 'membership') continue
        const identity = kubernetesObjectIdentity(target)
        if (identity.uid && !identity.conflicted && !anchors.some(a => a.uid === identity.uid && a.rootID === source.id)) anchors.push({ uid: identity.uid, rootID: source.id })
    }
    return anchors
}

export function resolveExternalObject(selector: ExternalObjectSelector, nodes: Map<string, RelationNode>, relations: Iterable<RelationEdge>): ExternalObjectResult {
    const edges = Array.from(relations), available = [...nodes.values()].filter(live)
    let matches: RelationNode[] = []
    if (selector.kind === 'graph') matches = available.filter(node => node.id === selector.id)
    else if (selector.kind === 'vm') matches = available.filter(node => !kube(node) && String(node.data?.Type).toLowerCase() === 'libvirt'
        && canonicalVMUUID(node.data?.UUID) === selector.id)
    else {
        const incarnations = kubernetesIncarnations(nodes, edges), anchors = incarnations.filter(a => a.uid === selector.clusterUID)
        if (anchors.length !== 1) return { state: anchors.length ? 'ambiguous' : 'unsupported', message: '클러스터의 kube-system UID를 유일한 수집 클러스터에 연결할 수 없습니다.' }
        if (incarnations.some(a => a.rootID === anchors[0].rootID && a.uid !== selector.clusterUID)) return { state: 'ambiguous', message: '한 수집 클러스터에 여러 kube-system UID가 연결되어 있습니다. 클러스터 이름 충돌 또는 수집 이력을 확인하세요.' }
        const reachable = new Set([anchors[0].rootID]), children = new Map<string, string[]>()
        for (const edge of edges) {
            if (edge.data?.DeletedAt || kubernetesRelation(edge)?.type !== 'membership') continue
            const list = children.get(edge.source.id) || []; list.push(edge.target.id); children.set(edge.source.id, list)
        }
        const queue = [...reachable]
        for (let i = 0; i < queue.length; i++) for (const id of children.get(queue[i]) || []) if (!reachable.has(id)) { reachable.add(id); queue.push(id) }
        matches = available.filter(node => {
            const identity = kubernetesObjectIdentity(node)
            return kube(node) && reachable.has(node.id) && identity.uid === selector.id && !identity.conflicted
        })
        // A cloned/overwritten UID cannot be repaired by selecting by name.
        const duplicates = available.filter(node => kube(node) && kubernetesObjectIdentity(node).uid === selector.id)
        if (duplicates.length > 1) return { state: 'ambiguous', message: '같은 Kubernetes UID의 객체가 중복 수집되었습니다.' }
    }
    return matches.length === 1 ? { state: 'ready', nodeID: matches[0].id }
        : { state: matches.length ? 'ambiguous' : 'not-found', message: matches.length
            ? '같은 식별자의 객체가 여러 개입니다. 원본 수집 상태를 확인하세요.' : '현재 접근 가능한 수집 그래프에서 객체를 찾지 못했습니다. 미수집·삭제·필터 상태를 확인하세요.' }
}

export function externalObjectURL(base: string, request: ExternalObjectRequest): string | undefined {
    try {
        const url = new URL(base)
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return
        url.search = ''; url.hash = ''
        url.searchParams.set('ndv', '1'); url.searchParams.set('ndKind', request.selector.kind); url.searchParams.set('ndID', request.selector.id)
        if (request.selector.kind === 'kubernetes') url.searchParams.set('ndClusterUID', request.selector.clusterUID)
        if (request.context.from) url.searchParams.set('from', request.context.from)
        if (request.context.to) url.searchParams.set('to', request.context.to)
        if (request.context.dashboardUID) url.searchParams.set('wallDashboard', request.context.dashboardUID)
        if (request.context.panelID) url.searchParams.set('wallPanel', request.context.panelID)
        if (request.context.orgID) url.searchParams.set('wallOrg', request.context.orgID)
        return parseExternalObjectRequest(url.search).request ? url.href : undefined
    } catch (_) { return }
}

/** Router state is local to Netdive. Never accept an absolute login redirect. */
export const safeLocalReturn = (value: unknown): string => typeof value === 'string' && value.startsWith('/')
    && !value.startsWith('//') && !/[\\\x00-\x1f]/.test(value) && !value.startsWith('/login') ? value : '/'

export function sameAnalyzerOrigin(endpoint: string, currentURL: string): boolean {
    try {
        const target = new URL(endpoint, currentURL), current = new URL(currentURL)
        return ['http:', 'https:'].includes(target.protocol) && target.origin === current.origin
            && !target.username && !target.password && !target.search && !target.hash
    } catch (_) { return false }
}
