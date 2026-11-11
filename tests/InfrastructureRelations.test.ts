import * as assert from 'assert'
import { infrastructureRelation, verifiedLinuxDummy } from '../src/InfrastructureRelations'
import { connectionRelationKind, TopologyRelationGraph, RelationNode, RelationEdge } from '../src/TopologyRelationTraversal'
const node = (id: string, Type: string, data: any = {}): RelationNode => ({ id, data: { Type, ...data } })
const edge = (source: RelationNode, target: RelationNode, RelationType = 'layer2', data: any = {}): RelationEdge =>
    ({ id: 'edge', source, target, data: { RelationType, ...data } })
describe('Infrastructure relation evidence', () => {
    const host = node('host', 'host'), vm = node('vm', 'libvirt'), nic = node('nic', 'device')
    it('separates execution, physical and virtual ownership without changing stored direction', () => {
        assert.equal(infrastructureRelation(edge(host, vm, 'ownership'))?.type, 'placement')
        assert.equal(infrastructureRelation(edge(host, nic, 'ownership'))?.type, 'membership')
        assert.equal(infrastructureRelation(edge(vm, nic, 'vownership'))?.type, 'membership')
        assert.equal(infrastructureRelation(edge(vm, host, 'ownership')), undefined)
        assert.equal(infrastructureRelation(edge(vm, nic, 'layer2')), undefined)
        assert.equal(infrastructureRelation(edge(nic, vm, 'vlayer2'))?.type, 'virtual')
        assert.equal(infrastructureRelation(edge(nic, vm, 'vlayer2'))?.directed, false)
        assert.equal(infrastructureRelation(edge(node('sw', 'switch'), node('port', 'switchport')))?.type, 'membership')
        assert.equal(infrastructureRelation(edge(node('ovs', 'ovsbridge'), node('port', 'ovsport'), 'ownership'))?.type, 'membership')
    })
    it('accepts the verified netlink dummy bridge pair but rejects placeholders and unmatched masters', () => {
        const bridge = node('bridge', 'bridge', { IfIndex: 923 })
        const dummy = node('dummy', 'dummy', { Driver: 'dummy', IfIndex: 924, MasterIndex: 923, MTU: 1500, MAC: '02:00:00:00:00:01' })
        assert.ok(verifiedLinuxDummy(dummy))
        assert.equal(infrastructureRelation(edge(bridge, dummy))?.type, 'virtual')
        assert.equal(connectionRelationKind(edge(bridge, dummy)), 'network')
        const graph = new TopologyRelationGraph(new Map([bridge, dummy].map(n => [n.id, n])), [edge(bridge, dummy)])
        assert.ok(graph.traverse('bridge', 'all').nodeIDs.has('dummy'))
        assert.equal(infrastructureRelation(edge(bridge, node('placeholder', 'dummy'))), undefined)
        assert.equal(connectionRelationKind(edge(bridge, node('placeholder', 'dummy'))), 'unknown')
        assert.equal(infrastructureRelation(edge(node('other', 'bridge', { IfIndex: 1 }), dummy)), undefined)
    })
    it('preserves manual and LLDP evidence and never calls a measured interface an end-to-end path', () => {
        const port = node('port', 'switchport', { LLDP: { PortID: '1' } })
        assert.equal(infrastructureRelation(edge(port, nic))?.evidence, 'LLDP 수집')
        assert.equal(infrastructureRelation(edge(port, nic, 'manual', { ManualPortMapping: true }))?.evidence, '수동 포트 매핑')
        assert.equal(infrastructureRelation(edge(port, nic))?.directed, false)
        assert.equal(infrastructureRelation(edge(nic, node('tap', 'tuntap', { LastUpdateMetric: { RxBytes: 100 } })))?.type, 'virtual')
        assert.equal(infrastructureRelation(edge(host, nic, 'unclassified')), undefined)
    })
})
