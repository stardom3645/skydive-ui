import { strict as assert } from 'assert'
import { topologyStructureFocus, StructureFocusIdentity } from '../src/TopologyStructureFocus'
import { topologyStructureComparisonEnabled, topologyUsesHostLanes } from '../src/TopologyStructureCompare'
import { FieldLayoutNode, topologyFieldLayout } from '../src/TopologyFieldLayout'
import type { RelationEdge, RelationNode } from '../src/TopologyRelationTraversal'

const identity = (node: RelationNode): StructureFocusIdentity => ({ id: node.id, name: node.data.Name || node.id, kind: node.data.Type })
const resource = (id: string, type: string, data: any = {}): RelationNode => ({ id, data: { Name: id, Type: type, ...data } })
const edge = (id: string, source: RelationNode, target: RelationNode, RelationType: string, data: any = {}): RelationEdge =>
    ({ id, source, target, data: { RelationType, ...data } })
const field = (id: string, extra: Partial<FieldLayoutNode> = {}): FieldLayoutNode =>
    ({ id, type: 'device', weight: 2, width: 360, height: 112, expanded: true, container: false, ...extra })

describe('Development-only topology structure comparison', () => {
    it('requires development AND an explicit URL flag; A never enables host lanes', () => {
        assert.equal(topologyStructureComparisonEnabled(false, '?topologyCompare=1'), false)
        assert.equal(topologyStructureComparisonEnabled(true, ''), false)
        assert.equal(topologyStructureComparisonEnabled(true, '?topologyCompare=1'), true)
        assert.equal(topologyUsesHostLanes('current'), false)
        assert.equal(topologyUsesHostLanes(), false)
        assert.equal(topologyUsesHostLanes('host-lanes'), true)
        assert.equal(topologyUsesHostLanes('host-lanes-focus'), true)
    })
    it('preserves default and Kubernetes geometry exactly', () => {
        const nodes = [field('a', { type: 'host', weight: 1, region: true }), field('nic', { parentID: 'a' })]
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure'), topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { hostLanes: false }))
        assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes'), topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, [], { hostLanes: true }))
    })
    it('anchors host/earlier-layer x when a later grid grows, without empty frames or neighbor overlap', () => {
        const scene = (count: number) => [field('switch', { type: 'switch', weight: 0 }),
            ...['a', 'b', 'c'].map(id => field(id, { type: 'host', weight: 1, region: true })),
            field('bridge', { type: 'bridge', parentID: 'a', weight: 3 }),
            field('vms', { type: 'libvirt', parentID: 'a', weight: 8, width: 160, height: 56, container: true }),
            ...Array.from({ length: count }, (_, i) => field(`vm-${i}`, { type: 'libvirt', groupID: 'vms', parentID: 'a', weight: 8 }))]
        const layout = (count: number) => topologyFieldLayout(scene(count), 'infrastructure', 4000, 1.6, [], { hostLanes: true })
        const small = layout(4), large = layout(100)
        assert.deepEqual(large.positions.get('a'), small.positions.get('a'))
        assert.deepEqual(large.positions.get('bridge'), small.positions.get('bridge'))
        assert.equal(large.regions.has('b'), false); assert.equal(large.regions.has('c'), false)
        const host = large.regions.get('a')!
        assert.equal(host.nodeIDs.length, 102)
        assert.ok(large.positions.get('b')!.x - 180 >= host.right)
        for (const p of large.positions.values()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y))
        const vms = [...large.positions].filter(([id]) => id.startsWith('vm-'))
        assert.ok(new Set(vms.map(([, p]) => p.y)).size > 1)
        assert.ok(vms.every(([, p]) => p.x - 180 >= host.left && p.x + 180 <= host.right && p.y + 56 <= host.bottom))
        const current = topologyFieldLayout(scene(100), 'infrastructure')
        assert.ok(large.bounds!.bottom < current.bounds!.bottom)
        assert.ok(large.bounds!.right <= current.bounds!.right)
    })
    it('does not move earlier host lanes when the last host expands and keeps ownership unchanged', () => {
        const nodes = ['a', 'b', 'c'].map(id => field(id, { type: 'host', weight: 1, region: true }))
        const options = { hostLanes: true }
        const before = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], options)
        const expanded = [...nodes, field('nic', { parentID: 'c', container: true }),
            ...Array.from({ length: 39 }, (_, i) => field(`n-${i}`, { groupID: 'nic', parentID: 'c' }))]
        const original = JSON.stringify(expanded), after = topologyFieldLayout(expanded, 'infrastructure', 4000, 1.6, [], options)
        assert.deepEqual(after.positions.get('a'), before.positions.get('a'))
        assert.deepEqual(after.positions.get('b'), before.positions.get('b'))
        assert.equal(JSON.stringify(expanded), original)
        assert.deepEqual(after.regions.get('c')!.nodeIDs.sort(), expanded.slice(3).map(n => n.id).sort())
    })
})

describe('Structure Focus canonical relationship projection', () => {
    const bridge = resource('bridge', 'bridge'), host = resource('host', 'host')
    const vmA = resource('vm-a', 'libvirt'), vmB = resource('vm-b', 'libvirt')
    const options = { group: false, identity, visible: (id: string) => id !== 'vm-b',
        groupOf: (id: string) => id.startsWith('vm-') ? { id: 'vm-group', name: 'VM 그룹', kind: 'libvirt' } : undefined, now: 100 }
    it('separates direct network, ownership, execution and unknown evidence without mutating endpoints', () => {
        const edges = [edge('net-a', bridge, vmA, 'vlayer2'), edge('net-b', bridge, vmB, 'vlayer2'),
            edge('owner', host, bridge, 'ownership'), edge('unclassified', bridge, vmA, 'custom')]
        const original = JSON.stringify(edges)
        const snapshot = topologyStructureFocus(identity(bridge), new Set([bridge.id]), edges, options)
        assert.equal(snapshot.relationCount, 4); assert.equal(snapshot.targetCount, 3)
        const direct = snapshot.buckets.find(b => b.category === 'connection')!
        assert.equal(direct.group!.id, 'vm-group'); assert.equal(direct.targets.length, 2); assert.equal(direct.relationCount, 2)
        assert.equal(direct.targets[1].visible, false)
        assert.equal(direct.targets[0].relations[0].directed, false)
        assert.equal(direct.targets[0].relations[0].traffic, undefined)
        const owner = snapshot.buckets.find(b => b.category === 'ownership')!.targets[0].relations[0]
        assert.equal(owner.source.id, host.id); assert.equal(owner.target.id, bridge.id); assert.equal(owner.directed, true)
        assert.equal(JSON.stringify(edges), original)
        const placement = topologyStructureFocus(identity(host), new Set([host.id]), [edge('vm-owner', host, vmA, 'ownership')], options)
        assert.equal(placement.buckets[0].targets[0].relations[0].label, '실행 위치')
    })
    it('retains every group external edge; excludes intra-group, expired, deleted, duplicate and Kubernetes edges', () => {
        const nic = resource('nic', 'device'), pod = resource('pod', 'pod', { Manager: 'k8s' })
        const relation = edge('external', nic, bridge, 'layer2')
        const snapshot = topologyStructureFocus({ id: 'nics', name: 'NIC 그룹', kind: 'device' }, new Set([nic.id, vmA.id]), [
            relation, relation, edge('inside', nic, vmA, 'vlayer2'), edge('stale', nic, vmB, 'vlayer2', { LLDP: { ExpiresAt: 50 } }),
            edge('gone', nic, vmB, 'vlayer2', { DeletedAt: 1 }), edge('kube', nic, pod, 'node')], { ...options, group: true })
        assert.equal(snapshot.scope, 'group'); assert.equal(snapshot.memberCount, 2); assert.equal(snapshot.relationCount, 1)
        assert.equal(snapshot.buckets[0].targets[0].id, bridge.id)
    })
    it('uses only a real interface interval for Rx/Tx, never sums it as relationship throughput', () => {
        const nic = resource('nic', 'device', { LastUpdateMetric: { Start: 1000, Last: 3000, RxBytes: 1000, TxBytes: 500 } })
        const snapshot = topologyStructureFocus(identity(nic), new Set([nic.id]), [edge('metric', nic, bridge, 'layer2')], options)
        const traffic = snapshot.buckets[0].targets[0].relations[0].traffic!
        assert.equal(traffic.node.id, nic.id); assert.equal(traffic.seconds, 2)
        assert.equal(traffic.received, 4000); assert.equal(traffic.transmitted, 2000)
        assert.equal('total' in traffic, false)
    })
})
