import { strict as assert } from 'assert'
import { FieldLayoutNode, topologyFieldLayout } from '../src/TopologyFieldLayout'
import { topologyStructureLayoutKey } from '../src/TopologyStructureCompare'

const node = (id: string, extra: Partial<FieldLayoutNode> = {}): FieldLayoutNode => ({
    id, type: 'device', weight: 20, width: 360, height: 112, expanded: true, container: false, ...extra
})
const disjoint = (nodes: FieldLayoutNode[], plan: ReturnType<typeof topologyFieldLayout>) => {
    assert.equal(plan.positions.size, nodes.length)
    nodes.forEach((a, i) => nodes.slice(i + 1).forEach(b => {
        const p = plan.positions.get(a.id)!, q = plan.positions.get(b.id)!
        assert.ok(Math.abs(p.x - q.x) >= (a.width + b.width) / 2 - .001
            || Math.abs(p.y - q.y) >= (a.height + b.height) / 2 - .001, `${a.id} overlaps ${b.id}`)
    }))
}
const group = (id: string, hostID: string, count: number, weight: number, type: string): FieldLayoutNode[] => [
    node(id, { parentID: hostID, weight, type, container: true, width: 160, height: 56 }),
    ...Array.from({ length: count }, (_, i) => node(`${id}-${i}`, { parentID: hostID, groupID: id, weight, type }))
]

describe('Development-only horizontal topology hierarchy', () => {
    it('uses a distinct layout key but keeps old B/C keys equivalent', () => {
        assert.equal(topologyStructureLayoutKey('current'), 'vertical')
        assert.equal(topologyStructureLayoutKey('horizontal'), 'horizontal')
        assert.equal(topologyStructureLayoutKey('host-lanes'), topologyStructureLayoutKey('host-lanes-focus'))
    })
    it('keeps the default vertical plan unchanged and never changes Kubernetes layout', () => {
        const nodes = [node('cluster', { type: 'cluster', region: true, weight: 1 }), node('pod', { parentID: 'cluster' })]
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure'), topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { orientation: 'vertical' }))
        assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes'), topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, [], { orientation: 'horizontal' }))
    })
    it('lays out the switch, its ports and folded hosts left to right without empty host frames', () => {
        const nodes = [node('switch', { type: 'switch', weight: 1 }),
            node('ports', { type: 'switchport', parentID: 'switch', weight: 2, width: 160, height: 144, container: true, expanded: false }),
            ...['a', 'b', 'c'].map(id => node(id, { type: 'host', region: true, weight: 3 }))]
        const plan = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { orientation: 'horizontal' })
        assert.equal(plan.orientation, 'horizontal'); assert.equal(plan.regions.size, 0)
        assert.ok(plan.positions.get('ports')!.x > plan.positions.get('switch')!.x)
        assert.ok(plan.positions.get('a')!.x > plan.positions.get('ports')!.x)
        assert.equal(new Set(['a', 'b', 'c'].map(id => plan.positions.get(id)!.x)).size, 1)
        assert.equal(new Set(['a', 'b', 'c'].map(id => plan.positions.get(id)!.y)).size, 3)
        disjoint(nodes, plan)
    })
    for (const count of [13, 39, 100]) it(`preserves a ${count}-member grid, integrated group and actual host membership`, () => {
        const nodes = [node('host-a', { type: 'host', region: true, weight: 10 }),
            node('host-b', { type: 'host', region: true, weight: 10 }),
            ...group('nics', 'host-a', count, 20, 'device'),
            node('bridge', { type: 'bridge', parentID: 'host-a', weight: 30 }),
            ...group('vlans', 'host-a', 17, 40, 'vlan'),
            ...group('vms', 'host-a', 37, 80, 'libvirt'),
            ...Array.from({ length: 37 }, (_, i) => node(`vm-nic-${i}`, { parentID: `vms-${i}`, weight: 81 }))]
        const original = JSON.stringify(nodes)
        const plan = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { orientation: 'horizontal' })
        assert.equal(JSON.stringify(nodes), original)
        disjoint(nodes, plan)
        assert.equal(plan.regions.has('host-b'), false)
        const host = plan.regions.get('host-a')!, nics = plan.regions.get('nics')!, vlans = plan.regions.get('vlans')!
        assert.ok(nics.right < plan.positions.get('bridge')!.x - 180)
        assert.ok(vlans.left > plan.positions.get('bridge')!.x + 180)
        assert.equal(nics.nodeIDs.length, count)
        assert.ok(!host.nodeIDs.includes('host-b'))
        assert.ok(plan.positions.get('host-b')!.y - 56 >= host.bottom)
        assert.ok(nics.left >= host.left && nics.right <= host.right && nics.bottom <= host.bottom)
        const members = nics.nodeIDs.map(id => plan.positions.get(id)!)
        assert.ok(new Set(members.map(p => p.x)).size > 1)
        assert.ok(new Set(members.map(p => p.y)).size > 1)
        const header = plan.positions.get('nics')!
        assert.ok(members.every(p => p.y - 56 > header.y + 28))
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { orientation: 'horizontal' }), plan)
    })
    it('keeps common hierarchy columns aligned across hosts with different expanded groups', () => {
        const nodes = [node('a', { type: 'host', region: true, weight: 1 }), node('b', { type: 'host', region: true, weight: 1 }),
            ...group('a-nics', 'a', 13, 2, 'device'), ...group('b-nics', 'b', 4, 2, 'device'),
            node('a-bridge', { parentID: 'a', type: 'bridge', weight: 3 }), node('b-bridge', { parentID: 'b', type: 'bridge', weight: 3 })]
        const plan = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { orientation: 'horizontal' })
        assert.equal(plan.positions.get('a-bridge')!.x, plan.positions.get('b-bridge')!.x)
        assert.ok(plan.regions.get('a')!.bottom < plan.regions.get('b')!.top)
        disjoint(nodes, plan)
    })
})
