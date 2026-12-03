import * as assert from 'assert'
import { TopologyRelationGraph, RelationNode, RelationEdge, topologySummaryNeighborhood } from '../src/TopologyRelationTraversal'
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

describe('Original relations of a topology summary', () => {
    it('projects verified descendant network evidence once per real external target', () => {
        const a = { ...n('a', 'tuntap'), children: [] }
        const b = { ...n('b', 'tuntap'), children: [] }
        const vm = { ...n('vm', 'libvirt'), children: [a, b] }
        const peer = n('vlan', 'vlan'), other = n('bridge', 'bridge')
        const pod = n('pod', 'pod', { Manager: 'k8s' }), host = n('host', 'host')
        const raw = [e('wire-a', peer, a, 'layer2'), e('wire-b', b, peer, 'layer2'),
            e('other', a, other, 'layer2'), e('direct', peer, vm, 'vlayer2'),
            e('owner', vm, a, 'vownership'), e('internal', a, b, 'layer2'),
            e('placement', host, vm, 'ownership'), e('foreign-hop', peer, other, 'layer2'),
            e('expired', b, other, 'layer2', { LLDP: { ExpiresAt: 10 } }),
            e('deleted', b, other, 'layer2', { DeletedAt: 1 }), e('guess', a, pod, 'layer2')]
        const graph = new TopologyRelationGraph(new Map([a, b, vm, peer, other, pod, host].map(item => [item.id, item])), raw)
        const overview = graph.descendantNetworkOverview(vm, 20)
        assert.deepEqual(overview.map(item => item.targetID).sort(), ['bridge', 'vlan'])
        const vlan = overview.find(item => item.targetID === peer.id)!
        assert.equal(vlan.directlyConnected, true)
        assert.deepEqual(vlan.evidence.map(evidence => evidence.viaID), ['a', 'b'])
        assert.deepEqual(vlan.evidence.map(evidence => evidence.edge), raw.slice(0, 2))
        assert.equal(graph.descendantNetworkOverview(a, 20).length, 0)
        const group = { ...n('group', 'libvirt', { IsTopologyGroup: true }), children: [vm, vm] }
        const aggregate = graph.descendantNetworkOverview(group, 20)
        assert.deepEqual(([] as string[]).concat(...aggregate.map(item => item.evidence.map(evidence => evidence.edge.id))).sort(),
            ['direct', 'other', 'wire-a', 'wire-b'])
    })

    it('counts all collected descendants of a large group without expanding network peers', () => {
        const targets = Array.from({ length: 12 }, (_, i) => n('vlan-' + i, 'vlan'))
        const members = Array.from({ length: 1200 }, (_, i) => ({ ...n('nic-' + i, 'tuntap'), children: [] }))
        const group = { ...n('group', 'libvirt', { IsTopologyGroup: true }), children: members }
        const collection = new Map([...targets, ...members].map(item => [item.id, item]))
        const edges = members.map((member, i) => e(member.id, member, targets[i % targets.length], 'layer2'))
        const overview = new TopologyRelationGraph(collection, edges).descendantNetworkOverview(group)
        assert.equal(overview.length, targets.length)
        assert.ok(overview.every(target => target.evidence.length === 100))
    })

    it('preserves the exact original ID set regardless of adjacency, duplicates, or proxy IDs', () => {
        const bridge = n('bridge', 'bridge'), nic = n('nic', 'tuntap'), vm = n('vm', 'libvirt')
        const group = n('group', 'libvirt', { IsTopologyGroup: true })
        const raw = [e('wire', bridge, nic, 'layer2'), e('owner', vm, nic, 'vownership'),
            e('unclassified', nic, vm, 'custom'), e('neighbor', nic, vm, 'vlayer2'),
            e('stale', nic, vm, 'vlayer2', { LLDP: { ExpiresAt: 1 } }), e('synthetic', bridge, group, 'layer2')]
        const collected = new Map(raw.map(edge => [edge.id, edge]))
        const nodes = new Map([bridge, nic, vm, group].map(node => [node.id, node]))
        const scope = ['owner', 'wire', 'wire', 'unclassified', 'svg-proxy', 'stale', 'synthetic']
        const result = topologySummaryNeighborhood(scope, collected, nodes, false, 10)
        assert.deepEqual([...result.linkIDs], ['owner', 'wire', 'unclassified'])
        assert.deepEqual([...result.nodeIDs].sort(), ['bridge', 'nic', 'vm'])
        assert.equal(result.truncated, false)
        assert.strictEqual(collected.get('owner')!.source, vm)
        assert.strictEqual(collected.get('owner')!.target, nic)
        assert.equal(collected.get('owner')!.data.RelationType, 'vownership')
        nodes.delete(vm.id)
        assert.deepEqual([...topologySummaryNeighborhood(scope, collected, nodes, false, 10).linkIDs], ['wire'])
    })

    it('keeps Kubernetes owner order and never includes an Infrastructure edge in the scoped list', () => {
        const owner = n('rs', 'replicaset', { Manager: 'k8s' }), pod = n('pod', 'pod', { Manager: 'k8s' })
        const infra = n('host', 'host')
        const ownership = e('kube-owner', owner, pod, 'replicaset')
        const collected = new Map([ownership, e('mixed', infra, pod, 'ownership')].map(edge => [edge.id, edge]))
        const nodes = new Map([infra, owner, pod].map(node => [node.id, node]))
        const result = topologySummaryNeighborhood(['kube-owner', 'mixed'], collected, nodes, true)
        assert.deepEqual([...result.linkIDs], ['kube-owner'])
        assert.deepEqual([...result.nodeIDs], ['rs', 'pod'])
    })
})
