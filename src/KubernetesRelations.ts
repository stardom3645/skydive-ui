import type { RelationEdge, RelationNode } from './TopologyRelationTraversal'
import { isKubernetesTopologyData } from './KubernetesInfrastructureEvidence'
import { matchesKubernetesSelector, kubernetesLabelValue } from './KubernetesSelectors'

export type KubernetesRelationType = 'membership' | 'owner' | 'scheduling' | 'reference' | 'storage'
export const kubernetesRelationLabels: Record<KubernetesRelationType, string> = {
    membership: '소속·구성', owner: '소유', scheduling: '스케줄링', reference: '참조', storage: '스토리지 연결'
}
export const kubernetesRelationNode = (node: RelationNode) => isKubernetesTopologyData(node.data)
const read = (data: any, paths: string[]): any => {
    for (const path of paths) {
        const value = path.split('.').reduce((v, key) => v?.[key], data)
        if (value !== undefined && value !== null && value !== '') return value
    }
}
const text = (data: any, paths: string[]) => String(read(data, paths) ?? '')
const type = (node: RelationNode) => String(node.data?.Type || '').toLowerCase()
const name = (node: RelationNode) => text(node.data, ['Name', 'K8s.Name', 'K8s.Extra.metadata.name'])
const spec = (node: RelationNode) => read(node.data, ['K8s.Extra.Spec', 'K8s.Extra.spec', 'K8s.Spec', 'Spec', 'spec']) || {}
const field = (data: any, key: string) => data?.[key] ?? data?.[key[0].toLowerCase() + key.slice(1)] ?? data?.[key.toLowerCase()]
const owners = (node: RelationNode): any[] => read(node.data, ['K8s.OwnerReferences', 'K8s.Extra.ObjectMeta.OwnerReferences', 'K8s.Extra.metadata.ownerReferences']) || []
const labels = (node: RelationNode) => read(node.data, ['K8s.Labels', 'K8s.Extra.ObjectMeta.Labels', 'K8s.Extra.metadata.labels']) || {}

/** Keep graph ID, Kubernetes UID and external VM identity separate. Cluster
 * records have no Kubernetes object UID; their graph ID is not a Mold UUID. */
export function kubernetesObjectIdentity(node: RelationNode) {
    const clusterID = text(node.data, ['ClusterUID', 'K8s.ClusterUID', 'ClusterID', 'K8s.ClusterID'])
    const clusterName = text(node.data, ['ClusterName', 'K8s.ClusterName'])
    const uid = text(node.data, ['K8s.UID', 'K8s.Extra.ObjectMeta.UID', 'K8s.Extra.metadata.uid', 'UID'])
    const observedUIDs = ['K8s.UID', 'K8s.Extra.ObjectMeta.UID', 'K8s.Extra.metadata.uid', 'UID']
        .map(path => text(node.data, [path])).filter(Boolean)
    const namespace = text(node.data, ['K8s.Namespace', 'Namespace', 'K8s.Extra.ObjectMeta.Namespace', 'K8s.Extra.metadata.namespace'])
    return { graphID: node.id, clusterID, clusterName, uid, namespace, kind: type(node), conflicted: new Set(observedUIDs).size > 1,
        key: uid && (clusterID || clusterName) ? JSON.stringify([clusterID || clusterName, uid]) : '' }
}
const sameCluster = (a: ReturnType<typeof kubernetesObjectIdentity>, b: ReturnType<typeof kubernetesObjectIdentity>) =>
    !(a.clusterID && b.clusterID && a.clusterID !== b.clusterID)
    && !(a.clusterName && b.clusterName && a.clusterName !== b.clusterName)
    && !!(a.clusterID && a.clusterID === b.clusterID || a.clusterName && a.clusterName === b.clusterName)
const controllers = new Set(['deployment', 'replicaset', 'replicationcontroller', 'statefulset', 'daemonset', 'job', 'cronjob'])
const namespaced = new Set([...controllers, 'pod', 'service', 'endpoints', 'endpointslice', 'persistentvolumeclaim',
    'configmap', 'secret', 'serviceaccount', 'networkpolicy', 'horizontalpodautoscaler', 'poddisruptionbudget', 'ingress'])

/** Classify an existing collected edge only. Spec/UID evidence validates it;
 * neither selectors nor display ancestry manufacture additional edges. */
export function kubernetesRelation(edge: RelationEdge) {
    if (![edge.source, edge.target].every(kubernetesRelationNode)) return
    const a = edge.source, b = edge.target, ai = kubernetesObjectIdentity(a), bi = kubernetesObjectIdentity(b)
    if (!sameCluster(ai, bi) || ai.conflicted || bi.conflicted || a.data?.DeletedAt || b.data?.DeletedAt || !ai.uid && ai.kind !== 'cluster' || !bi.uid && bi.kind !== 'cluster') return
    const relation = String(edge.data?.RelationType || '').toLowerCase()
    const sameNamespace = ai.namespace === bi.namespace
    let kind: KubernetesRelationType | undefined, evidence = ''
    if (relation === 'ownership') {
        if (ai.kind === 'cluster' && ['namespace', 'node', 'persistentvolume', 'storageclass'].includes(bi.kind)) {
            kind = 'membership'; evidence = '수집된 클러스터 소속 · 클러스터 식별자'
        } else if (ai.kind === 'namespace' && namespaced.has(bi.kind) && bi.namespace === name(a)) {
            kind = 'membership'; evidence = '수집된 Namespace 소속 · Namespace/UID'
        }
    }
    if (controllers.has(ai.kind) && (relation === ai.kind || relation === 'ownership') && sameNamespace
        && (ai.kind === 'deployment' && bi.kind === 'replicaset' || ai.kind === 'cronjob' && bi.kind === 'job'
            || !['deployment', 'cronjob'].includes(ai.kind) && bi.kind === 'pod')) {
        if (owners(b).some(ref => String(field(ref, 'Kind') || '').toLowerCase() === ai.kind
            && field(ref, 'UID') === ai.uid && field(ref, 'Controller') !== false)) {
            kind = 'owner'; evidence = 'OwnerReference UID · 수집된 소유 관계'
        }
    }
    if (ai.kind === 'node' && bi.kind === 'pod' && relation === 'node') {
        const assignments = [text(b.data, ['K8s.Node']), String(field(spec(b), 'NodeName') || '')].filter(Boolean)
        const nodeOwners = owners(b).filter(ref => String(field(ref, 'Kind') || '').toLowerCase() === 'node')
        if (assignments.length && assignments.every(assigned => assigned === name(a)) && nodeOwners.every(ref => !field(ref, 'UID') || field(ref, 'UID') === ai.uid)) {
            kind = 'scheduling'; evidence = 'Pod.spec.nodeName · 수집된 Node → Pod'
        }
    }
    if (relation === ai.kind && ai.kind === 'service' && sameNamespace) {
        if (bi.kind === 'pod' && matchesKubernetesSelector(field(spec(a), 'Selector'), labels(b))) {
            kind = 'reference'; evidence = 'Service selector · 수집된 선택 관계 (실제 통신 아님)'
        } else if (bi.kind === 'endpoints' && name(a) === name(b)
            || bi.kind === 'endpointslice' && kubernetesLabelValue(labels(b), 'kubernetes.io/service-name') === name(a)) {
            kind = 'reference'; evidence = 'Service/Endpoint 연결 근거 · 수집 관계'
        }
    }
    if (ai.kind === 'endpointslice' && bi.kind === 'pod' && relation === 'endpointslice' && sameNamespace) {
        const endpoints = read(a.data, ['K8s.Endpoints', 'K8s.Extra.Endpoints', 'K8s.Extra.endpoints']) || []
        if (endpoints.some(endpoint => field(field(endpoint, 'TargetRef'), 'UID') === bi.uid)) {
            kind = 'reference'; evidence = 'EndpointSlice.targetRef UID · 수집 관계'
        }
    }
    if (ai.kind === 'pod' && bi.kind === 'persistentvolumeclaim' && relation === 'pod' && sameNamespace) {
        const volumes = field(spec(a), 'Volumes') || []
        if (volumes.some(volume => field(field(field(volume, 'VolumeSource') || volume, 'PersistentVolumeClaim'), 'ClaimName') === name(b))) {
            kind = 'storage'; evidence = 'Pod volume.claimName · 수집된 PVC 참조'
        }
    }
    if (ai.kind === 'pod' && relation === 'pod' && sameNamespace && ['configmap', 'secret', 'serviceaccount'].includes(bi.kind)) {
        const keys = bi.kind === 'configmap' ? ['ConfigMap', 'ConfigMapRef', 'ConfigMapKeyRef'] : ['Secret', 'SecretRef', 'SecretKeyRef']
        const references: string[] = []
        const visit = (value: any) => {
            if (!value || typeof value !== 'object') return
            for (const key of keys) {
                const ref = field(value, key)
                if (ref) references.push(String(field(ref, 'Name') || field(field(ref, 'LocalObjectReference'), 'Name') || field(ref, 'SecretName') || ''))
            }
            Object.values(value).forEach(visit)
        }
        if (bi.kind === 'serviceaccount') references.push(String(field(spec(a), 'ServiceAccountName') || ''))
        else visit(spec(a))
        if (references.includes(name(b))) { kind = 'reference'; evidence = 'Pod spec 명시 참조 · 수집된 대상 UID' }
    }
    if (ai.kind === 'persistentvolume' && bi.kind === 'node' && relation === 'persistentvolume') {
        const affinity = field(spec(a), 'NodeAffinity'), terms = field(field(affinity, 'Required'), 'NodeSelectorTerms') || []
        if (terms.some(term => {
            const expressions = field(term, 'MatchExpressions') || [], fields = field(term, 'MatchFields') || []
            return (expressions.length || fields.length) && (!expressions.length || matchesKubernetesSelector({ MatchExpressions: expressions }, labels(b)))
                && fields.every(ref => field(ref, 'Key') === 'metadata.name' && ['In', 'NotIn'].includes(field(ref, 'Operator'))
                    && ((field(ref, 'Values') || []).includes(name(b)) === (field(ref, 'Operator') === 'In')))
        })) { kind = 'storage'; evidence = 'PV.nodeAffinity · 배치 조건 (실제 mount/통신 아님)' }
    }
    if (ai.kind === 'persistentvolumeclaim' && bi.kind === 'persistentvolume' && relation === 'persistentvolumeclaim') {
        const claimRef = field(spec(b), 'ClaimRef') || {}
        const volumeName = text(a.data, ['K8s.VolumeName', 'K8s.volumeName']) || String(field(spec(a), 'VolumeName') || '')
        const phase = (node: RelationNode) => text(node.data, ['K8s.Status', 'K8s.Extra.Status.Phase', 'K8s.Extra.status.phase']).toLowerCase()
        if (phase(a) === 'bound' && phase(b) === 'bound' && volumeName === name(b)
            && field(claimRef, 'UID') === ai.uid && field(claimRef, 'Namespace') === ai.namespace && field(claimRef, 'Name') === name(a)) {
            kind = 'storage'; evidence = 'Bound · PVC.volumeName / PV.claimRef UID'
        }
    }
    if (ai.kind === 'storageclass' && ['persistentvolumeclaim', 'persistentvolume'].includes(bi.kind) && relation === 'storageclass') {
        const value = text(b.data, ['K8s.StorageClassName']) || String(field(spec(b), 'StorageClassName') || '')
        if (value && value === name(a)) { kind = 'storage'; evidence = 'storageClassName · 수집 관계' }
    }
    if (!kind) return
    const historical = [a, b].some(node => /inactive|stopped|failed|stale|unavailable|pending|disconnected/i.test(
        String(node.data?.K8s?.CollectionStatus || '') + ' ' + String(node.data?.K8s?.MoldState || '')))
    return { type: kind, label: kubernetesRelationLabels[kind], directed: true, evidence: evidence + (historical ? ' · 비활성/미확인 수집 스냅샷' : '') }
}
