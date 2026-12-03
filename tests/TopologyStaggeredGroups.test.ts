import { strict as assert } from 'assert'
import { FieldLayoutNode, topologyFieldLayout } from '../src/TopologyFieldLayout'
import { staggerTopologyGroups } from '../src/TopologyStaggeredGroups'
import type { FieldOrderRelation } from '../src/TopologyFieldOrder'

const node = (id: string, extra: Partial<FieldLayoutNode> = {}): FieldLayoutNode => ({
    id, type: 'device', weight: 20, width: 360, height: 112, container: false, expanded: true,
    port: { width: 76, height: 76, offsetY: -26 }, label: { width: 108, height: 36 }, ...extra
})
function scene(vmCount = 37) {
    const nodes = [node('host', { type: 'host', weight: 1, region: true }),
        node('folded-host', { type: 'host', weight: 1, region: true }),
        node('bridge', { type: 'bridge', weight: 30, parentID: 'host' })]
    for (const [id, count, weight, type] of [['nic', 13, 20, 'device'], ['vlan', 17, 40, 'vlan'],
        ['vbr', 18, 50, 'bridge'], ['router', 9, 60, 'libvirt'], ['vm', vmCount, 80, 'libvirt']] as const) {
        nodes.push(node(id, { type, parentID: 'host', weight, width: 360, height: 56, container: true,
            port: { width: 360, height: 56, offsetY: 0 }, label: { width: 140, height: 36 } }))
        for (let i = 0; i < count; i++) nodes.push(node(`${id}-${i}`, { type, weight, groupID: id, parentID: 'host' }))
    }
    const relations: FieldOrderRelation[] = []
    const link = (sourceID: string, targetID: string) => relations.push({ id: `${sourceID}/${targetID}`, sourceID, targetID, kind: 'virtual' })
    for (let i = 0; i < 13; i++) link(`nic-${i}`, 'bridge')
    for (let i = 0; i < 17; i++) link('bridge', `vlan-${i}`)
    for (let i = 0; i < 18; i++) link(`vlan-${i % 17}`, `vbr-${i}`)
    for (let i = 0; i < 9; i++) link(`vbr-${i % 18}`, `router-${i}`)
    for (let i = 0; i < vmCount; i++) link('bridge', `vm-${i}`)
    return { nodes, relations }
}

describe('Relationship/size-based staggered group presentation', () => {
    it('moves whole groups only after a measurable reduction, without a wider or taller graph', () => {
        const { nodes, relations } = scene(), original = JSON.stringify([nodes, relations])
        const base = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        const result = staggerTopologyGroups(nodes, relations, base), stats = result.staggered!
        assert.ok(stats.moves.length > 0, 'representative dense scene should improve')
        assert.equal(stats.reason, 'improved')
        assert.ok(stats.after!.iconHits <= stats.before!.iconHits)
        assert.ok(stats.after!.labelHits <= stats.before!.labelHits)
        assert.ok(stats.after!.crossings + stats.after!.overlaps * 2 <= stats.before!.crossings + stats.before!.overlaps * 2)
        assert.ok(stats.after!.groupPasses <= stats.before!.groupPasses)
        assert.ok(stats.after!.edgeLength <= stats.before!.edgeLength * 1.12)
        assert.deepEqual(result.bounds, base.bounds)
        assert.deepEqual(result.regions.get('host'), base.regions.get('host'))
        assert.equal(result.regions.has('folded-host'), false)
        for (const [id, point] of result.positions) assert.equal(point.y, base.positions.get(id)!.y)
        for (const move of stats.moves) {
            const before = base.regions.get(move.id)!, after = result.regions.get(move.id)!, host = result.regions.get(move.hostID)!
            assert.equal(after.left - before.left, move.dx)
            assert.equal(after.right - before.right, move.dx)
            assert.ok(after.left >= host.left + 24 && after.right <= host.right - 24)
            for (const id of [move.id, ...before.nodeIDs]) {
                assert.ok(Math.abs(result.positions.get(id)!.x - base.positions.get(id)!.x - move.dx) < .001)
                assert.equal(result.positions.get(id)!.y, base.positions.get(id)!.y)
            }
        }
        assert.equal(JSON.stringify([nodes, relations]), original)
        assert.equal(base.staggered, undefined)
    })
    it('is deterministic, restores A exactly, and preserves member Barycenter/Median order', () => {
        const { nodes, relations } = scene()
        const a = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations)
        const b = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations, { staggered: true })
        assert.deepEqual(staggerTopologyGroups(nodes, [...relations].reverse(), a), staggerTopologyGroups(nodes, relations, a))
        assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations), a)
        assert.deepEqual(b.edgeOrder, a.edgeOrder)
        for (const group of nodes.filter(node => node.container)) {
            const members = a.regions.get(group.id)!.nodeIDs, origin = members[0]
            for (const id of members) {
                assert.equal(b.positions.get(id)!.x - b.positions.get(origin)!.x, a.positions.get(id)!.x - a.positions.get(origin)!.x)
                assert.equal(b.positions.get(id)!.y - b.positions.get(origin)!.y, a.positions.get(id)!.y - a.positions.get(origin)!.y)
            }
        }
    })
    it('does not change Kubernetes, even if the comparison option is requested', () => {
        const { nodes, relations } = scene()
        assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, relations, { staggered: true }),
            topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, relations))
    })
    it('keeps the stable arrangement when no relation evidence or horizontal room is available', () => {
        const { nodes } = scene()
        const a = topologyFieldLayout(nodes, 'infrastructure')
        const b = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], { staggered: true })
        assert.deepEqual(b.positions, a.positions); assert.deepEqual(b.regions, a.regions)
        assert.equal(b.staggered!.moves.length, 0)
        const minimal = nodes.filter(node => node.id === 'host' || node.id === 'nic' || node.groupID === 'nic')
        const one = topologyFieldLayout(minimal, 'infrastructure', 4000, 1.6, [], { staggered: true })
        assert.equal(one.staggered!.reason, 'no-space')
    })
    it('keeps a 100-member group in its host and bounds evaluation work', () => {
        const { nodes, relations } = scene(100)
        const result = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, relations, { staggered: true })
        assert.ok(result.staggered!.evaluated <= 97)
        const host = result.regions.get('host')!
        for (const group of nodes.filter(node => node.container)) {
            const frame = result.regions.get(group.id)!
            assert.ok(frame.left >= host.left && frame.right <= host.right && frame.top >= host.top && frame.bottom <= host.bottom)
        }
    })
    it('falls back rather than running an unbounded search in a very large relation scene', () => {
        const { nodes } = scene(100), relations: FieldOrderRelation[] = []
        for (let i = 0; i < 100; i++) for (let j = 0; j < 13; j++) relations.push({
            id: `${i}-${j}`, sourceID: `vm-${i}`, targetID: `nic-${j}`, kind: 'virtual' })
        const base = topologyFieldLayout(nodes, 'infrastructure')
        const result = staggerTopologyGroups(nodes, relations, base)
        assert.deepEqual(result.positions, base.positions)
        assert.equal(result.staggered!.reason, 'budget')
        assert.equal(result.staggered!.before, undefined, 'unmeasured collisions must not be presented as zero')
    })
})
