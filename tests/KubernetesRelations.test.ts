import * as assert from 'assert'
import { kubernetesRelation, kubernetesObjectIdentity, kubernetesRelationLabels } from '../src/KubernetesRelations'
import { TopologyRelationGraph, RelationNode, RelationEdge } from '../src/TopologyRelationTraversal'
import { RelationshipRelationType } from '../src/TopologyRelations'
const n = (id: string, Type: string, k8s: any = {}, extra: any = {}): RelationNode => ({ id, data: {
    Manager: 'k8s', Type, Name: id, ClusterName: 'cluster-a', K8s: { UID: id + '-uid', Namespace: 'app', ...k8s }, ...extra
} })
const e = (source: RelationNode, target: RelationNode, RelationType: string): RelationEdge => ({ id: source.id + '-' + target.id + '-' + RelationType, source, target, data: { RelationType } })
const owner = (node: RelationNode) => ({ kind: node.data.Type, uid: node.data.K8s.UID, controller: true })
const filters = new Set(Object.keys(kubernetesRelationLabels) as RelationshipRelationType[])
describe('Kubernetes collected relation accuracy', () => {
    const cluster = n('cluster', 'cluster', { UID: undefined, Namespace: '' }), ns = n('app', 'namespace', { Namespace: '' })
    const deployment = n('deployment', 'deployment'), rs = n('rs', 'replicaset', { OwnerReferences: [owner(deployment)] })
    const pod = n('pod', 'pod', { OwnerReferences: [owner(rs)], Node: 'node', Extra: { Spec: { NodeName: 'node' } } })
    const node = n('node', 'node', { Namespace: '' })
    it('keeps namespace membership, UID ownership and scheduling distinct with collected direction', () => {
        for (const [a, b, raw, kind] of [[cluster, ns, 'ownership', 'membership'], [ns, pod, 'ownership', 'membership'],
            [deployment, rs, 'deployment', 'owner'], [rs, pod, 'replicaset', 'owner'], [node, pod, 'node', 'scheduling']] as const) {
            const info = kubernetesRelation(e(a, b, raw))!
            assert.equal(info.type, kind); assert.equal(info.directed, true)
        }
        assert.equal(kubernetesRelation(e(pod, node, 'node')), undefined)
    })
    it('rejects recreated owners, conflicting identity, cross-cluster and cross-namespace relationships', () => {
        const replaced = n('rs', 'replicaset', { UID: 'new-owner' })
        assert.equal(kubernetesRelation(e(replaced, pod, 'replicaset')), undefined)
        assert.equal(kubernetesRelation(e(rs, n('p', 'pod', { OwnerReferences: [owner(rs)] }, { ClusterName: 'other' }), 'replicaset')), undefined)
        assert.equal(kubernetesRelation(e(rs, n('p', 'pod', { Namespace: 'other', OwnerReferences: [owner(rs)] }), 'replicaset')), undefined)
        assert.equal(kubernetesRelation(e(rs, n('p', 'pod', { UID: 'a', Extra: { ObjectMeta: { UID: 'b' } } }), 'replicaset')), undefined)
        const a = n('a', 'pod', {}, { ClusterID: 'a' }), b = n('b', 'namespace', {}, { ClusterID: 'b' })
        assert.equal(kubernetesRelation(e(b, a, 'ownership')), undefined)
    })
    it('validates node replacement UID and rejects contradictory scheduling fields', () => {
        assert.equal(kubernetesRelation(e(node, n('p', 'pod', { Node: 'node', OwnerReferences: [{ kind: 'Node', uid: 'old-node' }] }), 'node')), undefined)
        assert.equal(kubernetesRelation(e(node, n('p', 'pod', { Node: 'node', Extra: { spec: { nodeName: 'other' } } }), 'node')), undefined)
    })
    it('treats Service selectors and EndpointSlice UID references as configuration, never traffic', () => {
        const service = n('svc', 'service', { Extra: { spec: { selector: { app: 'api' } } } })
        const selected = n('selected', 'pod', { Labels: { app: 'api' } })
        assert.equal(kubernetesRelation(e(service, selected, 'service'))?.type, 'reference')
        assert.equal(kubernetesRelation(e(service, pod, 'service')), undefined)
        const slice = n('slice', 'endpointslice', { Labels: { 'kubernetes.io/service-name': 'svc' }, Extra: { endpoints: [{ targetRef: { uid: selected.data.K8s.UID } }] } })
        assert.equal(kubernetesRelation(e(service, slice, 'service'))?.type, 'reference')
        assert.equal(kubernetesRelation(e(slice, selected, 'endpointslice'))?.type, 'reference')
        assert.equal(kubernetesRelation(e(slice, pod, 'endpointslice')), undefined)
    })
    it('accepts JSON and Go embedded Pod PVC references, and verifies Bound claimRef UID', () => {
        const pvc = n('claim', 'persistentvolumeclaim', { Status: 'Bound', VolumeName: 'pv' })
        const pv = n('pv', 'persistentvolume', { Namespace: '', Status: 'Bound', Extra: { Spec: { ClaimRef: { Name: 'claim', Namespace: 'app', UID: pvc.data.K8s.UID } } } })
        for (const volume of [{ persistentVolumeClaim: { claimName: 'claim' } }, { VolumeSource: { PersistentVolumeClaim: { ClaimName: 'claim' } } }]) {
            assert.equal(kubernetesRelation(e(n('p', 'pod', { Extra: { Spec: { Volumes: [volume] } } }), pvc, 'pod'))?.type, 'storage')
        }
        assert.equal(kubernetesRelation(e(pvc, pv, 'persistentvolumeclaim'))?.type, 'storage')
        pv.data.K8s.Extra.Spec.ClaimRef.UID = 'old-claim'
        assert.equal(kubernetesRelation(e(pvc, pv, 'persistentvolumeclaim')), undefined)
        pv.data.K8s.Status = 'Released'; assert.equal(kubernetesRelation(e(pvc, pv, 'persistentvolumeclaim')), undefined)
    })
    it('walks exact one/two hops and filters without manufacturing flattened Deployment→Pod edges', () => {
        const edges = [e(cluster, ns, 'ownership'), e(ns, pod, 'ownership'), e(deployment, rs, 'deployment'), e(rs, pod, 'replicaset'), e(node, pod, 'node')]
        const graph = new TopologyRelationGraph(new Map([cluster, ns, deployment, rs, pod, node].map(n => [n.id, n])), edges)
        const one = graph.neighborhood('pod', 1, filters, 1000, Date.now(), 'kubernetes')
        assert.deepEqual([...one.nodeIDs].sort(), ['app', 'node', 'pod', 'rs'])
        const two = graph.neighborhood('pod', 2, filters, 1000, Date.now(), 'kubernetes')
        assert.ok(two.nodeIDs.has('deployment')); assert.ok(two.nodeIDs.has('cluster'))
        assert.ok(!two.linkIDs.has('deployment-pod-deployment'))
        const owned = graph.neighborhood('pod', 2, new Set(['owner']), 1000, Date.now(), 'kubernetes')
        assert.deepEqual([...owned.nodeIDs].sort(), ['deployment', 'pod', 'rs'])
        assert.equal(graph.neighborhood('pod', 1, filters).nodeIDs.size, 1, 'Infra entry must remain separate')
    })
    it('fails closed for duplicate UID identities and retains opaque graph IDs', () => {
        const duplicate = n('second-graph-id', 'replicaset', { UID: rs.data.K8s.UID })
        const graph = new TopologyRelationGraph(new Map([pod, rs, duplicate].map(n => [n.id, n])), [e(rs, pod, 'replicaset')])
        assert.equal(graph.neighborhood('pod', 1, filters, 1000, Date.now(), 'kubernetes').linkIDs.size, 0)
        assert.equal(kubernetesObjectIdentity(duplicate).graphID, 'second-graph-id')
        assert.equal(kubernetesObjectIdentity(duplicate).uid, rs.data.K8s.UID)
    })
    it('validates explicit Pod spec references and local volume placement without inferring traffic', () => {
        const config = n('settings', 'configmap'), secret = n('credentials', 'secret'), account = n('app-account', 'serviceaccount')
        const p = n('p', 'pod', { Extra: { Spec: { ServiceAccountName: 'app-account', Volumes: [
            { VolumeSource: { ConfigMap: { LocalObjectReference: { Name: 'settings' } } } },
            { secret: { secretName: 'credentials' } }
        ] } } })
        for (const ref of [config, secret, account]) assert.equal(kubernetesRelation(e(p, ref, 'pod'))?.type, 'reference')
        assert.equal(kubernetesRelation(e(p, n('unreferenced', 'secret'), 'pod')), undefined)
        const volume = n('local', 'persistentvolume', { Namespace: '', Extra: { Spec: { NodeAffinity: { Required: { NodeSelectorTerms: [
            { MatchFields: [{ Key: 'metadata.name', Operator: 'In', Values: ['node'] }] }
        ] } } } } })
        assert.equal(kubernetesRelation(e(volume, node, 'persistentvolume'))?.type, 'storage')
        assert.equal(kubernetesRelation(e(volume, n('other', 'node', { Namespace: '' }), 'persistentvolume')), undefined)
    })
})
