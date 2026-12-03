import { strict as assert } from 'assert'
import { FieldLayoutNode, topologyFieldLayout } from '../src/TopologyFieldLayout'
import { FieldOrderRelation } from '../src/TopologyFieldOrder'
import { topologyFieldRelations } from '../src/TopologyFieldRelations'
import type { RelationEdge, RelationNode } from '../src/TopologyRelationTraversal'

const node = (id: string, extra: Partial<FieldLayoutNode> = {}): FieldLayoutNode => ({
    id, type: 'resource', weight: 10, width: 360, height: 112, container: false, expanded: true, ...extra
})
const sample = (count = 11, domain: 'infrastructure' | 'kubernetes' = 'infrastructure') => {
    const nodes = [node('group', { container: true, height: 56 }),
        ...Array.from({ length: count }, (_, i) => node(`member-${i}`, { parentID: 'group' })),
        ...Array.from({ length: 3 }, (_, i) => node(`target-${i}`, { weight: 20 }))]
    const relations: FieldOrderRelation[] = Array.from({ length: count - 2 }, (_, i) => ({ id: `edge-${i}`,
        sourceID: `member-${i}`, targetID: `target-${Math.min(2, Math.floor(i / Math.ceil((count - 2) / 3)))}`,
        kind: domain === 'infrastructure' ? 'physical' : 'scheduling' }))
    return { nodes, relations }
}
describe('Relationship-aware field ordering', () => {
    it('reduces cubic crossing pairs in an 11-member / 3-target grid without changing its envelope', () => {
        const { nodes, relations } = sample(), snapshot = JSON.stringify({ nodes, relations })
        const before = topologyFieldLayout(nodes, 'infrastructure')
        const after = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        const result = after.edgeOrder!.find(group => group.applied)!
        assert.ok(result, JSON.stringify(after.edgeOrder))
        assert.ok(result.crossingsAfter < result.crossingsBefore)
        assert.deepEqual(after.bounds, before.bounds)
        assert.deepEqual(after.regions.get('group'), before.regions.get('group'))
        for (const id of ['member-9', 'member-10', 'target-0', 'target-1', 'target-2']) {
            assert.deepEqual(after.positions.get(id), before.positions.get(id), id)
        }
        assert.deepEqual([...after.positions.values()].sort((a, b) => a.x - b.x || a.y - b.y),
            [...before.positions.values()].sort((a, b) => a.x - b.x || a.y - b.y))
        assert.equal(JSON.stringify({ nodes, relations }), snapshot)
    })
    it('is deterministic after fold/reopen and independent of input relation order', () => {
        const { nodes, relations } = sample()
        const expanded = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        topologyFieldLayout(nodes.filter(n => !n.parentID).map(n => n.id === 'group' ? { ...n, expanded: false } : n), 'infrastructure', 4000, 1.6, relations)
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations.slice().reverse()), expanded)
    })
    it('reuses the same constrained optimizer for virtual and Kubernetes scheduling relationships', () => {
        for (const domain of ['infrastructure', 'kubernetes'] as const) {
            const { nodes, relations } = sample(11, domain)
            if (domain === 'infrastructure') relations.forEach(edge => { edge.kind = 'virtual' })
            const plan = topologyFieldLayout(nodes, domain, 4000, 1.6, relations)
            assert.ok(plan.edgeOrder!.some(group => group.applied), domain)
        }
    })
    it('keeps stable order when targets provide no useful ordering signal or there are no crossings', () => {
        const { nodes, relations } = sample()
        relations.forEach(edge => { edge.targetID = 'target-0' })
        const baseline = topologyFieldLayout(nodes, 'infrastructure')
        const actual = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        assert.deepEqual(actual.positions, baseline.positions)
    })
    it('moves equal-size VM/NIC subtrees together and keeps nested frames within their parent', () => {
        const { nodes, relations } = sample()
        nodes.filter(n => n.parentID).forEach(n => {
            n.container = true
            nodes.push(node(`${n.id}/nic`, { parentID: n.id, weight: 11 }))
        })
        relations.forEach(edge => { edge.sourceID += '/nic' })
        const before = topologyFieldLayout(nodes, 'infrastructure')
        const after = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        for (const n of nodes.filter(n => n.parentID === 'group')) {
            const a = before.positions.get(n.id)!, b = after.positions.get(n.id)!
            const childA = before.positions.get(`${n.id}/nic`)!, childB = after.positions.get(`${n.id}/nic`)!
            assert.deepEqual({ x: childB.x - b.x, y: childB.y - b.y }, { x: childA.x - a.x, y: childA.y - a.y })
            const region = after.regions.get(n.id)!, parent = after.regions.get('group')!
            assert.ok(region.left >= parent.left && region.right <= parent.right && region.top >= parent.top && region.bottom <= parent.bottom)
        }
        assert.deepEqual(after.bounds, before.bounds)
    })
    it('does not exchange different layers, kinds, sizes or ownership scopes', () => {
        const { nodes, relations } = sample()
        nodes.filter(n => n.parentID).forEach((n, i) => { n.type = `kind-${i}` })
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations).positions,
            topologyFieldLayout(nodes, 'infrastructure').positions)
    })
    for (const count of [13, 39, 100, 200]) it(`bounds work and retains every member in a ${count}-member group`, () => {
        const { nodes, relations } = sample(count)
        const a = topologyFieldLayout(nodes, 'infrastructure'), b = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        assert.equal(b.positions.size, nodes.length)
        assert.deepEqual(b.bounds, a.bounds)
        assert.ok(b.edgeOrder!.every(group => group.crossingsAfter <= group.crossingsBefore))
    })
})

describe('Canonical relation adapter', () => {
    const resource = (id: string, Type: string, extra: any = {}): RelationNode => ({ id, data: { Type, ...extra } })
    const edge = (id: string, source: RelationNode, target: RelationNode, RelationType: string, extra: any = {}): RelationEdge =>
        ({ id, source, target, data: { RelationType, ...extra } })
    it('separates physical/virtual evidence from ownership, expired and unknown relationships', () => {
        const host = resource('host', 'host'), port = resource('port', 'switchport'), nic = resource('nic', 'device'), bridge = resource('bridge', 'bridge')
        const edges = [edge('ownership', host, nic, 'ownership'), edge('cable', port, nic, 'layer2'),
            edge('virtual', bridge, nic, 'layer2'), edge('unknown', port, nic, 'something'),
            edge('expired', port, nic, 'layer2', { LLDP: { ExpiresAt: 1 } })]
        const result = topologyFieldRelations(edges, id => id, 'infrastructure', 2)
        assert.deepEqual(result.map(e => [e.id, e.kind]), [['cable', 'physical'], ['virtual', 'virtual']])
        assert.equal(topologyFieldRelations(edges, () => 'same-visible-group', 'infrastructure', 2).length, 0)
    })
    it('requires real K8s scheduling evidence and keeps it out of the infrastructure policy', () => {
        const n = resource('node', 'node', { Name: 'worker', Manager: 'k8s', ClusterID: 'c', UID: 'n' })
        const pod = resource('pod', 'pod', { Manager: 'k8s', ClusterID: 'c', UID: 'p', K8s: { Node: 'worker' } })
        const edges = [edge('placement', n, pod, 'node')]
        assert.equal(topologyFieldRelations(edges, id => id, 'kubernetes').length, 1)
        assert.equal(topologyFieldRelations(edges, id => id, 'infrastructure').length, 0)
        pod.data.K8s.Node = 'unrelated-worker'
        assert.equal(topologyFieldRelations(edges, id => id, 'kubernetes').length, 0)
    })
})
