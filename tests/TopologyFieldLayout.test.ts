import { strict as assert } from 'assert'
import { FieldLayoutNode, TopologyFieldPlan, topologyFieldLayout, topologyFieldGrid, topologyFieldConnection } from '../src/TopologyFieldLayout'
import { topologyTokens } from '../src/design-system/TopologyTokens'

const node = (id: string, extra: Partial<FieldLayoutNode> = {}): FieldLayoutNode => ({
    id, type: 'device', weight: 10, width: 360, height: 112, container: false, expanded: true, ...extra
})
const overlap = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.abs(a.x - b.x) < 360 && Math.abs(a.y - b.y) < 112
const flatten = <T>(items: T[][]): T[] => ([] as T[]).concat(...items)
const assertDisjoint = (nodes: FieldLayoutNode[], positions: Map<string, { x: number; y: number }>) => {
    assert.equal(positions.size, nodes.length)
    nodes.forEach((a, i) => nodes.slice(i + 1).forEach(b =>
        assert.ok(!overlap(positions.get(a.id)!, positions.get(b.id)!), `${a.id} overlaps ${b.id}`)))
}
describe('Shared topology field layout', () => {
    it('keeps compact group rows uniform with wrapped names, a taller member and a reserved branch gap', () => {
        const group = node('group', { weight: 20, height: topologyTokens.fieldGroup.headerHeight, container: true })
        const members = Array.from({ length: 8 }, (_, i) => node('vm-' + i, {
            type: 'libvirt', weight: 20, groupID: group.id, port: { width: 70, height: 70, offsetY: -26 },
            label: { width: i % 2 ? 344 : 120, height: i % 2 ? 72 : 36 }
        }))
        const child = node('interface', { parentID: 'vm-3', weight: 21 })
        const positions = (plan: TopologyFieldPlan) => members.map(member => plan.positions.get(member.id)!)
        const rows = (plan: TopologyFieldPlan) => [...new Set(positions(plan).map(point => point.y))].sort((a, b) => a - b)
        const input = [group, ...members, child]
        const base = topologyFieldLayout(input, 'infrastructure', 1400)
        const next = topologyFieldLayout(input, 'infrastructure', 1400, 1.6, [], {
            fanoutPadding: () => new Map([[group.id, { top: 0, bottom: 0, beforeMembers: new Map([['vm-6', 24]]) }]])
        })
        for (const plan of [base, next]) {
            const y = rows(plan)
            assert.equal(y.length, 3)
            assert.equal(y[2] - y[1], y[1] - y[0])
            assert.equal(positions(plan)[3].y, positions(plan)[4].y)
            const firstBadgeTop = y[0] - 26 - 35 - topologyTokens.fieldNode.statusOverhang
            assert.ok(firstBadgeTop - plan.regions.get(group.id)!.top >= topologyTokens.canvas.regionHeaderHeight
                + topologyTokens.fieldEdge.clearance + topologyTokens.fieldEdge.cornerRadius)
            assert.ok(plan.positions.get(child.id)!.y + child.height / 2 < y[2] - members[0].height / 2)
        }
        assert.deepEqual(positions(base).map(point => point.x), positions(next).map(point => point.x))
        assert.equal(rows(next)[1] - rows(base)[1], 24)
        const renamed = input.map(member => member.label ? { ...member, label: { width: 50, height: 36 } } : member)
        assert.deepEqual(topologyFieldLayout(renamed, 'infrastructure', 1400).positions, base.positions)
    })

    it('fits nine Infrastructure routers in two rows without repacking a neighboring group', () => {
        const routerIDs = Array.from({ length: 9 }, (_, i) => 'router-' + i)
        const routers = [
            node('routers', { type: 'libvirt', parentID: 'host', weight: 7070, container: true }),
            ...routerIDs.map(id => node(id, { type: 'libvirt', weight: 7070, groupID: 'routers' }))
        ]
        const nodes = [node('host', { type: 'host', region: true, weight: 1 }),
            node('vlan', { parentID: 'host', type: 'vlan', weight: 5040, container: true }),
            ...Array.from({ length: 17 }, (_, i) => node('vlan-' + i, { type: 'vlan', weight: 5040, groupID: 'vlan' })),
            ...routers]
        const rows = (plan: TopologyFieldPlan) => {
            const counts = new Map<number, number>()
            routerIDs.forEach(id => { const { y } = plan.positions.get(id)!; counts.set(y, (counts.get(y) || 0) + 1) })
            return [...counts.entries()].sort(([a], [b]) => a - b).map(([, count]) => count)
        }
        const plan = topologyFieldLayout(nodes, 'infrastructure')
        const baseline = topologyFieldLayout(nodes.map(n => n.id === 'routers' ? { ...n, type: 'vm' } : n), 'infrastructure')
        assert.deepEqual(rows(plan), [5, 4])
        assert.deepEqual(rows(baseline), [3, 3, 3])
        assert.deepEqual(plan.regions.get('vlan'), baseline.regions.get('vlan'))
        assert.deepEqual(plan.positions.get('host'), baseline.positions.get('host'))
        assert.ok(plan.bounds!.bottom < baseline.bounds!.bottom)
        assertDisjoint(nodes, plan.positions)

        const narrow = topologyFieldLayout([nodes[0], ...routers], 'infrastructure', 4000, .75)
        assert.deepEqual(rows(narrow), [3, 3, 3])
        const openChild = node('router-nic', { type: 'device', parentID: routerIDs[0], weight: 7071 })
        const nested = topologyFieldLayout([...nodes, openChild], 'infrastructure')
        const nestedBaseline = topologyFieldLayout([...nodes.map(n => n.id === 'routers' ? { ...n, type: 'vm' } : n), openChild], 'infrastructure')
        assert.deepEqual(nested.positions, nestedBaseline.positions)
    })

    it('centers three direct Infrastructure NICs on one row under their router when they fit', () => {
        const nodes = [node('host', { type: 'host', weight: 1, region: true }),
            node('routers', { type: 'libvirt', parentID: 'host', weight: 20, container: true }),
            node('router', { type: 'libvirt', parentID: 'host', weight: 20, groupID: 'routers' }),
            ...['left', 'middle', 'right'].map(id => node(id, { type: 'device', parentID: 'router', weight: 20 }))]
        const plan = topologyFieldLayout(nodes, 'infrastructure', 2400, 1.6, [], { spaceMode: 'adaptive-grid' })
        const [left, middle, right] = ['left', 'middle', 'right'].map(id => plan.positions.get(id)!)
        assert.equal(left.y, middle.y)
        assert.equal(right.y, middle.y)
        assert.equal(middle.x, plan.positions.get('router')!.x)
        assert.equal(middle.x - left.x, right.x - middle.x)
        assertDisjoint(nodes, plan.positions)
        for (const fallback of [topologyFieldLayout(nodes, 'infrastructure', 1000), topologyFieldLayout(nodes, 'kubernetes')]) {
            assert.equal(new Set(['left', 'middle', 'right'].map(id => fallback.positions.get(id)!.y)).size, 2)
        }
    })

    it('compares bounded port columns independently for each switch and preserves other group grids', () => {
        const switchNodes = (id: string, count: number) => [
            node(id, { type: 'switch', weight: 1 }),
            node(id + '-ports', { type: 'switchport', parentID: id, container: true, weight: 2 }),
            ...Array.from({ length: count }, (_, i) => node(id + '-port-' + i, { type: 'switchport', weight: 2, groupID: id + '-ports' }))
        ]
        const nodes = [...switchNodes('a', 11), ...switchNodes('b', 24), ...switchNodes('c', 48),
            node('host', { type: 'host', weight: 3, region: true }),
            node('nic', { type: 'device', parentID: 'host', container: true, weight: 4 }),
            ...Array.from({ length: 13 }, (_, i) => node('nic-' + i, { groupID: 'nic', weight: 4 }))]
        const makePlan = (width: number, switchPortGridColumns?: 5 | 6) =>
            topologyFieldLayout(nodes, 'infrastructure', width, 1.6, [], { spaceMode: 'adaptive-grid', switchPortGridColumns })
        const dimensions = (plan: ReturnType<typeof makePlan>, id: string) => {
            const region = plan.regions.get(id)!
            return ['x', 'y'].map(axis => new Set(region.nodeIDs.map(n => plan.positions.get(n)![axis as 'x' | 'y'])).size)
        }
        const auto = makePlan(4000)
        assert.deepEqual(dimensions(auto, 'a-ports'), [4, 3])
        for (const [columns, rows] of [[5, [3, 5, 10]], [6, [2, 4, 8]]] as const) {
            const plan = makePlan(4000, columns)
            assertDisjoint(nodes, plan.positions)
            assert.deepEqual(['a', 'b', 'c'].map((id, i) => dimensions(plan, id + '-ports')), rows.map(row => [columns, row]))
            assert.deepEqual(dimensions(plan, 'nic'), dimensions(auto, 'nic'))
            assert.deepEqual(plan.regions.get('b-ports')!.nodeIDs, auto.regions.get('b-ports')!.nodeIDs)
        }
        const narrow = makePlan(1650, 6)
        assert.deepEqual(['a', 'b', 'c'].map(id => dimensions(narrow, id + '-ports')), [[4, 3], [4, 6], [4, 12]])
        assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, [], { switchPortGridColumns: 6 }),
            topologyFieldLayout(nodes, 'kubernetes'))
    })
    for (const [count, columns, rows] of [[4, 2, 2], [15, 4, 4], [39, 7, 6], [97, 10, 10], [200, 10, 20]]) {
        it(`packs all ${count} members without a horizontal strip or discarded members`, () => {
            const grid = topologyFieldGrid(Array.from({ length: count }, () => ({ width: 360, height: 112 })))
            assert.equal(grid.columns, columns); assert.equal(grid.rows, rows)
            assert.equal(grid.positions.length, count)
            assert.ok(grid.width <= 4000)
        })
    }
    it('uses full variable-width subtree rectangles instead of overlapping their descendants', () => {
        const boxes = [{ width: 360, height: 112 }, { width: 800, height: 600 }, { width: 500, height: 150 }]
        const grid = topologyFieldGrid(boxes, 1800)
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
            const p = grid.positions[i], q = grid.positions[i + j + 1]
            assert.ok(p.x + a.width <= q.x || q.x + b.width <= p.x || p.y + a.height <= q.y || q.y + b.height <= p.y)
        }))
    })
    it('encloses proxy siblings and VM/NIC bundles without mutating ownership or including a neighbor', () => {
        const nodes = [node('host', { type: 'host', weight: 1, region: true }),
            node('group', { parentID: 'host', type: 'libvirt', container: true, weight: 20 }),
            ...flatten(Array.from({ length: 39 }, (_, i) => [
                node(`vm-${i}`, { type: 'libvirt', parentID: 'host', groupID: 'group', weight: 20 }),
                node(`nic-${i}`, { parentID: `vm-${i}`, weight: 21 })])),
            node('unrelated', { parentID: 'host', weight: 20 })]
        const before = JSON.stringify(nodes), plan = topologyFieldLayout(nodes, 'infrastructure')
        assert.equal(JSON.stringify(nodes), before)
        assertDisjoint(nodes, plan.positions)
        const region = plan.regions.get('group')!
        assert.equal(region.nodeIDs.length, 78)
        assert.ok(!region.nodeIDs.includes('unrelated'))
        region.nodeIDs.forEach(id => {
            const p = plan.positions.get(id)!
            assert.ok(p.x - 180 >= region.left && p.x + 180 <= region.right)
            assert.ok(p.y - 56 >= region.top && p.y + 56 <= region.bottom)
        })
        assert.ok(plan.bounds!.right < 6000)
    })
    it('aligns Host lanes and leaves separate host regions for asymmetric group sizes', () => {
        const nodes = flatten(['a', 'b'].map((id, index) => [node(id, { type: 'host', region: true, weight: 1 }),
            node(`${id}-nic`, { parentID: id, container: true, weight: 2 }),
            ...Array.from({ length: index ? 4 : 39 }, (_, i) => node(`${id}-${i}`, { parentID: id, groupID: `${id}-nic`, weight: 2 })),
            node(`${id}-bridge`, { parentID: id, type: 'bridge', weight: 3 })]))
        const plan = topologyFieldLayout(nodes, 'infrastructure')
        assertDisjoint(nodes, plan.positions)
        assert.equal(plan.positions.get('a-bridge')!.y, plan.positions.get('b-bridge')!.y)
        const a = plan.regions.get('a')!, b = plan.regions.get('b')!
        assert.ok(a.right <= b.left)
    })
    it('uses wider groups only when the complete Infrastructure scene fits better', () => {
        const nodes = flatten(['a', 'b', 'c'].map((host, index) => [node(host, { type: 'host', region: true, weight: 1 }),
            ...flatten([2, 3, 4, 5].map(weight => {
                const group = `${host}-${weight}`
                return [node(group, { parentID: host, container: true, weight }),
                    ...Array.from({ length: index === weight % 3 ? 46 : 13 }, (_, i) =>
                        node(`${group}-${i}`, { parentID: host, groupID: group, weight }))]
            })),
            node(`${host}-tail`, { parentID: host, weight: 6 })]))
        const base = topologyFieldLayout(nodes, 'infrastructure', 2400, 2)
        const extent = (plan: typeof base) => Math.max(plan.bounds!.right / 2, plan.bounds!.bottom)
        for (const spaceMode of ['adaptive-grid', 'shared-bands'] as const) {
            const plan = topologyFieldLayout(nodes, 'infrastructure', 2400, 2, [], { spaceMode })
            assert.ok(extent(plan) < extent(base))
            assertDisjoint(nodes, plan.positions)
            assert.equal(new Set(['a-tail', 'b-tail', 'c-tail'].map(id => plan.positions.get(id)!.y)).size, 1)
            plan.regions.forEach((region, id) => assert.deepEqual(region.nodeIDs, base.regions.get(id)!.nodeIDs))
            assert.deepEqual(topologyFieldLayout(nodes, 'infrastructure', 2400, 2, [], { spaceMode }), plan)
            assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes', 2400, 2, [], { spaceMode }),
                topologyFieldLayout(nodes, 'kubernetes', 2400, 2))
        }
    })
    it('does not allocate empty host frames or padding even when expansion flags remain set', () => {
        const nodes = [node('switch', { weight: 0 }), ...['a', 'b', 'c'].map(id =>
            node(id, { type: 'host', region: true, weight: 1 }))]
        const plan = topologyFieldLayout(nodes, 'infrastructure')
        assert.equal(plan.regions.size, 0)
        assert.equal(plan.bounds!.bottom, 112 * 2 + 136)
        assert.equal(plan.bounds!.right, 360 * 3 + 32 * 2)
        assertDisjoint(nodes, plan.positions)
    })
    it('frames only hosts with displayed descendants and trims absent trailing layers', () => {
        const hosts = ['a', 'b', 'c'].map(id => node(id, { type: 'host', region: true, weight: 1 }))
        const visible = [node('a-nic', { parentID: 'a', weight: 2 }),
            node('b-nic', { parentID: 'b', weight: 2 }), node('b-vm', { parentID: 'b', weight: 5 })]
        const plan = topologyFieldLayout([...hosts, ...visible], 'infrastructure')
        assert.deepEqual([...plan.regions.keys()].sort(), ['a', 'b'])
        assert.deepEqual(plan.regions.get('a')!.nodeIDs, ['a-nic'])
        assert.ok(plan.regions.get('a')!.bottom < plan.regions.get('b')!.bottom)
        assert.equal(plan.positions.get('a-nic')!.y, plan.positions.get('b-nic')!.y)
        assertDisjoint([...hosts, ...visible], plan.positions)
        const folded = topologyFieldLayout(hosts, 'infrastructure')
        assert.equal(folded.regions.size, 0)
        assert.ok(folded.bounds!.bottom < plan.bounds!.bottom)
        // Visibility, not an expansion flag, is authoritative during partial updates.
        const partial = topologyFieldLayout([{ ...hosts[0], expanded: false }, visible[0]], 'infrastructure')
        assert.deepEqual(partial.regions.get('a')!.nodeIDs, ['a-nic'])
    })
    it('spaces Infrastructure tiers in folded and expanded views while keeping aligned host rows', () => {
        const nodes = [node('switch', { type: 'switch', weight: 0 }),
            node('ports', { type: 'switchport', parentID: 'switch', weight: 1, container: true, expanded: false }),
            ...flatten(['a', 'b', 'c'].map(id => [
                node(id, { type: 'host', weight: 1.5, region: true }),
                node(id + '-nic', { parentID: id, weight: 2, container: true, expanded: false }),
                node(id + '-bridge', { parentID: id, weight: 3 })
            ]))]
        const options = { spaceMode: 'adaptive-grid' as const }
        const overview = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], options)
        const gap = (plan: TopologyFieldPlan, first: string, second: string) =>
            plan.positions.get(second)!.y - plan.positions.get(first)!.y - 112
        assert.equal(gap(overview, 'switch', 'ports'), 136)
        assert.equal(overview.regions.get('a')!.top - overview.positions.get('ports')!.y - 56 - 24, 136)
        assert.equal(gap(overview, 'a', 'a-nic'), 136)
        assert.equal(gap(overview, 'a-nic', 'a-bridge'), 136)
        assert.equal(overview.positions.get('a-bridge')!.y, overview.positions.get('c-bridge')!.y)
        assert.equal(overview.regions.get('b')!.left - overview.regions.get('a')!.right, 80)
        assertDisjoint(nodes, overview.positions)

        const constrained = topologyFieldLayout(nodes, 'infrastructure', 1000, 1.6, [], options)
        assert.equal(constrained.regions.get('b')!.left - constrained.regions.get('a')!.right, 32)
        const emptyExpanded = nodes.map(n => n.id === 'a-nic' ? { ...n, expanded: true } : n)
        assert.deepEqual(topologyFieldLayout(emptyExpanded, 'infrastructure', 4000, 1.6, [], options), overview)

        const partial = [...emptyExpanded, ...Array.from({ length: 4 }, (_, i) => node('member-' + i, { groupID: 'a-nic', weight: 2 }))]
        const opened = topologyFieldLayout(partial, 'infrastructure', 4000, 1.6, [], options)
        const region = opened.regions.get('a-nic')!
        assert.equal(region.top - opened.positions.get('a')!.y - 56, 136)
        assert.equal(opened.positions.get('member-0')!.y - opened.positions.get('a-nic')!.y - 112, 24)
        assert.equal(gap(opened, 'member-0', 'member-2'), 32)
        assert.equal(opened.positions.get('a-bridge')!.y - 56 - region.bottom, 136)
        assert.equal(opened.positions.get('a-bridge')!.y, opened.positions.get('c-bridge')!.y)
        assert.deepEqual(topologyFieldLayout(nodes, 'kubernetes', 4000, 1.6, [], options),
            topologyFieldLayout(nodes, 'kubernetes'))
    })
    it('spaces a VM and its real NIC even when their layer weights match', () => {
        const nodes = [node('vm', { type: 'libvirt', weight: 7080 }),
            node('nic', { type: 'tuntap', weight: 7080, parentID: 'vm' })]
        const plan = topologyFieldLayout(nodes, 'infrastructure')
        assert.equal(plan.positions.get('nic')!.y - plan.positions.get('vm')!.y - 112, 136)
    })
    it('retains nested Kubernetes ownership and isolates same-kind objects in other clusters', () => {
        const nodes = flatten(['cluster-a', 'cluster-b'].map(cluster => [node(cluster, { type: 'cluster', region: true }),
            node(`${cluster}/ns`, { type: 'namespace', parentID: cluster, container: true }),
            ...flatten(Array.from({ length: 4 }, (_, i) => [node(`${cluster}/workload-${i}`, {
                type: 'deployment', parentID: `${cluster}/ns`, container: true }),
                ...Array.from({ length: 20 }, (_, j) => node(`${cluster}/pod-${i}-${j}`, {
                    type: 'pod', parentID: `${cluster}/workload-${i}` }))]))]))
        const plan = topologyFieldLayout(nodes, 'kubernetes')
        assertDisjoint(nodes, plan.positions)
        assert.equal(plan.regions.get('cluster-a/ns')!.nodeIDs.length, 84)
        assert.ok(plan.regions.get('cluster-a/ns')!.nodeIDs.every(id => id.startsWith('cluster-a/')))
    })
    it('keeps group identity through folding and restores identical expanded geometry', () => {
        const group = node('group', { container: true })
        const members = Array.from({ length: 97 }, (_, i) => node(`port-${i}`, { groupID: group.id }))
        const expanded = topologyFieldLayout([group, ...members], 'infrastructure')
        const collapsed = topologyFieldLayout([{ ...group, expanded: false }], 'infrastructure')
        assert.deepEqual([...collapsed.positions.keys()], ['group'])
        assert.equal(collapsed.regions.size, 0)
        assert.deepEqual(topologyFieldLayout([group, ...members], 'infrastructure'), expanded)
    })
    it('wraps complete cluster regions without creating one excessively tall column', () => {
        const nodes = [node('clusters', { container: true, type: 'cluster' }), ...flatten(
            Array.from({ length: 8 }, (_, i) => [node(`cluster-${i}`, { parentID: 'clusters', region: true, type: 'cluster' }),
                node(`namespace-${i}`, { parentID: `cluster-${i}`, container: true, type: 'namespace' }),
                ...Array.from({ length: 39 }, (_, j) => node(`pod-${i}-${j}`, { parentID: `namespace-${i}`, type: 'pod' }))]))]
        const plan = topologyFieldLayout(nodes, 'kubernetes')
        assertDisjoint(nodes, plan.positions)
        assert.ok(plan.bounds!.bottom / plan.bounds!.right < 2)
        assert.ok(new Set(nodes.filter(node => node.region).map(node => plan.positions.get(node.id)!.x)).size > 1)
    })
    it('handles missing parents and malformed cycles without losing real IDs', () => {
        const nodes = [node('a', { parentID: 'b' }), node('b', { parentID: 'a' }), node('c', { parentID: 'absent' })]
        assertDisjoint(nodes, topologyFieldLayout(nodes, 'kubernetes').positions)
        assert.equal(topologyFieldLayout([], 'kubernetes').bounds, undefined)
    })
    it('clips a folded group to its larger circular icon and an open group to its header', () => {
        const group = { x: 100, y: 100, width: 160, height: 112, icon: true, iconRadius: 30, iconOffsetY: -26 }
        const target = { x: 100, y: 600, width: 360, height: 112, icon: true }
        const coords = (path: string) => path.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)!.map(Number)
        assert.equal(coords(topologyFieldConnection(group, target))[1], 104)
        const open = { ...group, width: 360, icon: false }
        assert.equal(coords(topologyFieldConnection(open, target))[1], 156)
        assert.deepEqual(group, { x: 100, y: 100, width: 160, height: 112, icon: true, iconRadius: 30, iconOffsetY: -26 })
    })
    it('connects the actual icon surfaces in both directions and after coordinate changes', () => {
        const a = { x: 10, y: 80, width: 360, height: 112, icon: true }
        for (const b of [{ ...a, x: 700, y: 450 }, { ...a, x: -500, y: 80 }, { ...a, x: 10, y: -700 }]) {
            const nums = topologyFieldConnection(a, b).match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)!.map(Number)
            assert.ok(Math.abs(Math.hypot(nums[0] - a.x, nums[1] - (a.y - 28)) - 26) < .00001)
            assert.ok(Math.abs(Math.hypot(nums[6] - b.x, nums[7] - (b.y - 28)) - 26) < .00001)
            assert.ok(!topologyFieldConnection(a, b).includes('NaN'))
        }
    })
})
