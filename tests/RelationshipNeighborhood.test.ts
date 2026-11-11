import * as assert from 'assert'
import { TopologyRelationGraph, RelationNode, RelationEdge } from '../src/TopologyRelationTraversal'
import { InfrastructureRelationType } from '../src/InfrastructureRelations'
const types = new Set<InfrastructureRelationType>(['membership', 'placement', 'physical', 'virtual'])
const n = (id: string, Type: string, data: any = {}): RelationNode => ({ id, data: { Type, ...data } })
const e = (id: string, source: RelationNode, target: RelationNode, RelationType: string, data: any = {}): RelationEdge => ({ id, source, target, data: { RelationType, ...data } })
describe('Relationship Explorer hop neighborhoods', () => {
    const host = n('host', 'host'), vm = n('vm', 'libvirt'), nic = n('nic', 'tuntap'), bridge = n('bridge', 'bridge'), foreign = n('foreign', 'tuntap')
    const edges = [e('run', host, vm, 'ownership'), e('vm-nic', vm, nic, 'vownership'), e('host-nic', host, nic, 'ownership'),
        e('wire', bridge, nic, 'layer2'), e('other', bridge, foreign, 'layer2')]
    const nodes = new Map([host, vm, nic, bridge, foreign].map(n => [n.id, n]))
    it('shows exactly 1-hop then explicit 2-hop and keeps collected edge IDs/direction', () => {
        const before = JSON.stringify(edges), graph = new TopologyRelationGraph(nodes, edges)
        assert.deepEqual([...graph.neighborhood('vm', 1, types).nodeIDs].sort(), ['host', 'nic', 'vm'])
        const two = graph.neighborhood('vm', 2, types)
        assert.deepEqual([...two.nodeIDs].sort(), ['bridge', 'host', 'nic', 'vm'])
        assert.ok(two.linkIDs.has('wire')); assert.ok(!two.linkIDs.has('other'))
        assert.equal(two.distances.get('bridge'), 2)
        assert.equal(JSON.stringify(edges), before)
    })
    it('applies semantic filters at every hop, including an empty filter', () => {
        const graph = new TopologyRelationGraph(nodes, edges)
        const membership = graph.neighborhood('vm', 2, new Set(['membership']))
        assert.deepEqual([...membership.nodeIDs].sort(), ['host', 'nic', 'vm'])
        assert.deepEqual([...membership.linkIDs].sort(), ['host-nic', 'vm-nic'])
        assert.deepEqual([...graph.neighborhood('vm', 2, new Set()).nodeIDs], ['vm'])
    })
    it('rejects stale LLDP, unknown endpoints, layout groups, deleted relations and Kubernetes', () => {
        const group = n('group', 'device', { IsTopologyGroup: true }), kube = n('pod', 'pod', { Manager: 'k8s' })
        const extra = [e('expired', vm, foreign, 'vownership', { LLDP: { ExpiresAt: 10 } }),
            e('deleted', vm, foreign, 'vownership', { DeletedAt: 1 }), e('guess', vm, foreign, 'guess'),
            e('group', vm, group, 'vownership'), e('kube', vm, kube, 'ownership')]
        const graph = new TopologyRelationGraph(new Map([...nodes, [group.id, group], [kube.id, kube]]), extra)
        const result = graph.neighborhood('vm', 2, types, 200, 100)
        assert.deepEqual([...result.nodeIDs], ['vm']); assert.equal(result.linkIDs.size, 0)
        assert.equal(result.unknownRelations, 1)
    })
    it('bounds dense neighborhoods explicitly and lets the same scope reveal additional objects', () => {
        const taps = Array.from({ length: 260 }, (_, i) => n('tap-' + i, 'tuntap'))
        const graph = new TopologyRelationGraph(new Map([vm, ...taps].map(n => [n.id, n])), taps.map(tap => e(tap.id, vm, tap, 'vownership')))
        const first = graph.neighborhood('vm', 1, types), all = graph.neighborhood('vm', 1, types, 300)
        assert.equal(first.nodeIDs.size, 200); assert.equal(first.omittedNodes, 61)
        assert.equal(first.linkIDs.size, 199); assert.equal(all.nodeIDs.size, 261); assert.equal(all.omittedNodes, 0)
        assert.ok([...first.nodeIDs].every(id => all.nodeIDs.has(id)))
    })
})
