import { strict as assert } from 'assert'
import { topologyObjectDensity, topologyObjectIconGeometry, topologyIconPort, topologyObjectEnclosures, topologyObjectConnectionPath, TopologyObjectFieldNode, topologyObjectLabelWidths, topologyOverviewNameFits, topologyStandaloneRole } from '../src/TopologyObjectField'
import { topologyTokens } from '../src/design-system/TopologyTokens'
import { topologyFieldConnection } from '../src/TopologyFieldLayout'

const node = (id: string, extra: Partial<TopologyObjectFieldNode> = {}): TopologyObjectFieldNode => ({
    id, visible: true, expanded: true, x: 100, y: 100, width: 360, height: 112, ...extra
})
describe('Topology icon field ownership and endpoint preservation', () => {
    it('uses the available world slot without hiding names at a fixed zoom threshold', () => {
        assert.equal(topologyOverviewNameFits(76, 300), true)
        assert.equal(topologyOverviewNameFits(36, 300), true)
        assert.equal(topologyOverviewNameFits(20, 48), true)
        assert.equal(topologyOverviewNameFits(19, 300), false)
        assert.equal(topologyOverviewNameFits(76, 47), false)
    })
    it('keeps the router clearance stable while each label can use its own slot', () => {
        const { widths, paintWidths } = topologyObjectLabelWidths([
            { id: 'spacious', x: 400, top: 40, height: 70, scope: 'same-row' },
            { id: 'constrained', x: 800, top: 40, height: 70, scope: 'same-row', frame: { left: 740, right: 1020 } }
        ])
        assert.equal(widths.get('spacious'), widths.get('constrained'))
        assert.equal(paintWidths.get('constrained'), 96)
        assert.equal(paintWidths.get('spacious'), 344)
    })
    it('prioritizes structural and connected resources using type and distinct neighbor layers', () => {
        const peers = new Map([['peer-a', 20], ['peer-b', 20], ['peer-c', 20], ['peer-d', 20]])
        assert.equal(topologyStandaloneRole('host', 10, undefined, false), 'representative')
        assert.equal(topologyStandaloneRole('bridge', 20, peers, false), 'object')
        assert.equal(topologyStandaloneRole('bridge', 20, new Map([['peer-a', 30]]), false), 'object')
        peers.set('uplink', 10)
        assert.equal(topologyStandaloneRole('bridge', 20, peers, false), 'junction')
        assert.equal(topologyStandaloneRole('libvirt', 40, peers, false), 'object')
        assert.equal(topologyStandaloneRole('libvirt', 40, undefined, true), 'service')
    })
    it('gives unframed objects more presence without changing member/group geometry or icon centers', () => {
        for (const type of ['host', 'switch', 'bridge', 'libvirt', 'device']) {
            const before = topologyObjectIconGeometry(type, false)
            const after = topologyObjectIconGeometry(type, false, 'regular', true)
            assert.ok(after.diameter / before.diameter >= 1.2 && after.diameter / before.diameter <= 1.3)
            assert.equal(after.iconOffsetY, before.iconOffsetY)
            assert.equal(after.iconCornerRadius, undefined)
            assert.ok((after.diameter - after.glyph) / 2 >= 20)
            const a = { ...after, id: 'a', x: 100, y: 100, width: 360, height: 136, icon: true }
            const b = { ...a, id: 'b', x: 500, y: 500 }
            const values = topologyFieldConnection(a, b).match(/-?\d+(?:\.\d+)?/g)!.map(Number)
            assert.ok(Math.abs(Math.hypot(values[0] - a.x, values[1] - a.y - after.iconOffsetY) - after.iconRadius) < 1e-6)
            assert.ok(Math.abs(Math.hypot(values[6] - b.x, values[7] - b.y - after.iconOffsetY) - after.iconRadius) < 1e-6)
        }
        assert.equal(topologyObjectIconGeometry('host', false, 'regular', true).diameter, 92)
        assert.equal(topologyObjectIconGeometry('bridge', false, 'regular', true).diameter, 88)
        assert.equal(topologyObjectIconGeometry('libvirt', false, 'dense').diameter, 64)
        assert.deepEqual(topologyObjectIconGeometry('device', true, 'regular', true), topologyObjectIconGeometry('device', true))
    })
    it('terminates diagonal group relations on the rounded square, preserving circular ordinary ports', () => {
        const center = { x: 100, y: 100 }, half = 36, corner = 12
        for (let angle = 0; angle < Math.PI * 2; angle += .1) {
            const target = { x: 100 + Math.cos(angle) * 300, y: 100 + Math.sin(angle) * 300 }
            const square = topologyIconPort(center, target, half, corner)
            const x = Math.abs(square.x - 100), y = Math.abs(square.y - 100)
            if (Math.min(x, y) <= half - corner) assert.ok(Math.abs(Math.max(x, y) - half) < 1e-6)
            else assert.ok(Math.abs(Math.hypot(x - half + corner, y - half + corner) - corner) < 1e-6)
            const circle = topologyIconPort(center, target, half)
            assert.ok(Math.abs(Math.hypot(circle.x - 100, circle.y - 100) - half) < 1e-6)
        }
        assert.equal(topologyObjectIconGeometry('host', false).iconCornerRadius, undefined)
        assert.equal(topologyObjectIconGeometry('device', true).iconCornerRadius, 12)
    })
    it('uses the larger Infrastructure group tile for curve ports without moving its center', () => {
        const group = topologyObjectIconGeometry('device', true, 'regular', false, true)
        const original = topologyObjectIconGeometry('device', true)
        assert.equal(group.diameter, 80)
        assert.equal(original.diameter, 72)
        assert.equal(group.iconOffsetY, original.iconOffsetY)
        assert.equal(group.iconCornerRadius, original.iconCornerRadius)
        const a = { ...group, id: 'group', x: 100, y: 100, width: 160, height: 136, icon: true }
        const b = { ...a, id: 'peer', x: 500 }
        const values = topologyFieldConnection(a, b).match(/-?\d+(?:\.\d+)?/g)!.map(Number)
        assert.equal(values[0], a.x + group.iconRadius)
        assert.equal(values[6], b.x - group.iconRadius)
    })
    it('keeps icon centers fixed across types and density, with room for a glyph and two name lines', () => {
        for (const type of ['switch', 'host', 'device', 'bridge', 'vlan', 'libvirt', 'cluster', 'node', 'pod', 'persistentvolumeclaim']) {
            for (const group of [false, true]) for (const count of [4, 37, 100]) {
                const ink = topologyObjectIconGeometry(type, group, topologyObjectDensity(count))
                assert.equal(ink.iconOffsetY, -26)
                assert.ok((ink.diameter - ink.glyph) / 2 >= 17, 'retain whitespace inside the circle')
                const top = ink.iconOffsetY - ink.iconRadius
                const bottom = ink.iconOffsetY + ink.iconRadius + topologyTokens.fieldNode.nameGap + 52
                assert.ok(top >= -topologyTokens.fieldNode.paintHeight / 2)
                assert.ok(bottom <= topologyTokens.fieldNode.paintHeight / 2)
                assert.ok(bottom - top < topologyTokens.node.height + 32, 'do not invade the next grid row')
            }
        }
        assert.equal(topologyObjectIconGeometry('host', false).diameter, 76)
        assert.equal(topologyObjectIconGeometry('device', false).diameter, 70)
        assert.equal(topologyObjectIconGeometry('device', true, 'cells').diameter, 72)
        assert.equal(topologyObjectIconGeometry('libvirt', false, 'dense').diameter, 64)
        assert.equal(topologyObjectIconGeometry('pod', false, 'cells').diameter, 62)
    })
    it('encloses sibling proxy members and their descendants, never adjacent unrelated resources', () => {
        const nodes = [node('vm-group', { container: true, memberIDs: ['vm-a'] }),
            node('vm-a', { x: 500 }), node('vnic', { parentID: 'vm-a', y: 400 }),
            node('unrelated', { x: 501 }), node('other-group', { container: true, memberIDs: ['other'] }), node('other')]
        const before = JSON.stringify(nodes)
        const regions = topologyObjectEnclosures(nodes)
        assert.deepEqual(regions.find(r => r.id === 'vm-group')!.nodeIDs, ['vm-a', 'vnic'])
        assert.deepEqual(regions.find(r => r.id === 'other-group')!.nodeIDs, ['other'])
        assert.equal(JSON.stringify(nodes), before, 'painting must not move/reparent resources')
        nodes[0].expanded = false
        assert.ok(!topologyObjectEnclosures(nodes).some(r => r.id === 'vm-group'))
    })
    it('retains real nested namespace/workload ownership through invisible alignment nodes', () => {
        const regions = topologyObjectEnclosures([node('ns', { container: true }),
            node('spacer', { visible: false, parentID: 'ns' }), node('workload', { container: true, parentID: 'spacer' }),
            node('pod', { parentID: 'workload' }), node('other-pod')])
        assert.deepEqual(regions.find(r => r.id === 'ns')!.nodeIDs, ['workload', 'pod'])
        assert.deepEqual(regions.find(r => r.id === 'workload')!.nodeIDs, ['pod'])
    })
    it('ignores empty groups and handles malformed ancestry without looping', () => {
        assert.deepEqual(topologyObjectEnclosures([node('group', { container: true }),
            node('a', { parentID: 'b' }), node('b', { parentID: 'a' })]), [])
    })
    it('retains traffic corridors and attaches their ends to icon surfaces', () => {
        const path = 'M100,156 V240 Q100,250 112,250 H488 Q500,250 500,262 V344'
        const full = 'M100,156 L100,240 C100,250 500,250 500,344'
        const result = topologyObjectConnectionPath(full, { x: 100, y: 72 }, { x: 500, y: 372 })
        assert.ok(result.startsWith('M100,98 L100,156 '))
        assert.ok(result.includes('C100,250 500,250 500,344'))
        assert.ok(result.endsWith('L500,346'))
        assert.ok(topologyObjectConnectionPath(path, undefined, { x: 500, y: 372 }).endsWith('L500,346'))
        assert.equal(topologyObjectConnectionPath(path), path)
    })
    it('changes density at 39/100 without changing a member set', () => {
        assert.equal(topologyObjectDensity(20), 'regular')
        assert.equal(topologyObjectDensity(39), 'dense')
        assert.equal(topologyObjectDensity(100), 'cells')
    })
})
