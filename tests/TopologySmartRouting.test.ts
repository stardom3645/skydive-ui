import { strict as assert } from 'assert'
import { topologyAggregationBottomAnchor, topologyExpandedRelationPorts, topologyRepresentativeDirectFirstEnabled,
    TopologySmartRoutingScene, TopologyRoutingContext } from '../src/TopologySmartRouting'
import { TopologyLabelEndpoint, topologyCurveControlPoints, topologyCurveSamples, topologyCurveTextHits } from '../src/TopologyLabelConnection'
import { topologyFieldConnection } from '../src/TopologyFieldLayout'

const node = (id: string, x: number, y: number): TopologyLabelEndpoint => ({ id, x, y, width: 360, height: 136, icon: true, iconRadius: 38, iconOffsetY: -26 })
const shape = (path: string) => { const points = topologyCurveSamples(path); return [points[0], points[points.length - 1]] }
const routeLength = (path: string) => { const p = topologyCurveSamples(path); return p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - p[i].x, q.y - p[i].y), 0) }
describe('Direct Bézier routing with surface port selection', () => {
    it('keeps a clear vertical face connection when a remote curve reaches the same endpoint', () => {
        const owner = node('owner', 0, 0), adapter = node('adapter', 0, 248), remote = node('remote', -196, -1000)
        const label = { nodeID: owner.id, left: -90, right: 90, top: 18, bottom: 107 }
        const routeIcons = [{ nodeID: owner.id, left: -38, right: 38, top: -64, bottom: 12, radius: 38 }]
        const scene = new TopologySmartRoutingScene({ nodes: [owner, adapter, remote], labels: [label], boundaries: [], references: [], routeIcons }, true)
        const options = { natural: true }
        const direct = { id: 'vertical', source: adapter, target: owner, options }
        const remoteEdge = { id: 'remote', source: remote, target: adapter, options }
        const planned = scene.planCommonAnchors([direct, remoteEdge])
        const short = planned.get(direct.id)!
        assert.deepEqual(shape(short), [{ x: 0, y: 184 }, { x: 0, y: 114 }])
        assert(topologyCurveControlPoints(short).every(point => point.x === 0))
        const long = planned.get(remoteEdge.id) ?? scene.route(remote, adapter, options)
        assert.notDeepEqual(shape(long)[1], shape(short)[0])
        assert.equal(topologyCurveTextHits(short, [label]).length, 0)
    })

    it('uses horizontal facing ports only when the segment clears the status and caption ink', () => {
        const a = node('a', 0, 0), b = node('b', 240, 0)
        const badge = { nodeID: 'status', left: 95, right: 135, top: -40, bottom: -12 }
        const options = { natural: true }, context = { nodes: [a, b], labels: [], boundaries: [], references: [] }
        const clear = new TopologySmartRoutingScene(context, true).route(a, b, options)
        assert.deepEqual(shape(clear), [{ x: 38, y: -26 }, { x: 202, y: -26 }])
        assert(topologyCurveControlPoints(clear).every(p => p.y === -26))
        const scene = new TopologySmartRoutingScene({ ...context, badges: [badge] }, true)
        const blocked = scene.route(a, b, options)
        assert(topologyCurveControlPoints(blocked).some(p => p.y !== -26))
        assert.equal(topologyCurveTextHits(blocked, [badge]).length, 0)
    })

    it('separates collapsed group approaches until the common top-center port, in either edge direction', () => {
        const ingress = { x: -6, y: 636 }
        const group = { ...node('collapsed', 0, 700), groupIngress: ingress }
        const left = node('left', -170, 26), right = node('right', 210, 180)
        const scene = new TopologySmartRoutingScene({ nodes: [group, left, right], labels: [], boundaries: [], references: [] }, true)
        const top = ['top'] as const
        const edges = [
            { id: 'left-1', source: left, target: group, options: { natural: true, targetPorts: [...top] } },
            { id: 'left-2', source: group, target: left, options: { natural: true, sourcePorts: [...top] } },
            { id: 'right', source: right, target: group, options: { natural: true, targetPorts: [...top] } }
        ]
        const paths = scene.planCommonAnchors(edges)
        const curves = edges.map(({ id }) => topologyCurveControlPoints(paths.get(id)!))
        assert.deepEqual(curves.map((points, i) => i === 1 ? points[0] : points[points.length - 1]), [ingress, ingress, ingress])
        assert(curves[0][2].x < curves[1][1].x && curves[1][1].x < curves[2][2].x)
        assert(curves.every((points, i) => (i === 1 ? points[1] : points[points.length - 2]).y < ingress.y))
        assert.deepEqual([...scene.planCommonAnchors(edges.slice().reverse())], [...paths])
    })

    it('coordinates obstructed upper approaches onto one side without changing the opposite approach', () => {
        const target = { ...node('group', 0, 700), iconOffsetY: 0 }
        const sources = [node('upper-left', -170, 26), node('upper-center', 0, 266), node('right', 490, 676)]
        const nodes = [target, ...sources]
        const label = { nodeID: 'intermediate-caption', left: -120, right: 120, top: 520, bottom: 638 }
        const routeIcons = nodes.map(({ id, x, y, iconOffsetY = 0 }) => ({ nodeID: id, radius: 38,
            left: x - 38, right: x + 38, top: y + iconOffsetY - 38, bottom: y + iconOffsetY + 38 }))
        const scene = new TopologySmartRoutingScene({ nodes, labels: [label], boundaries: [], references: [], routeIcons }, true)
        const edges = sources.map(source => ({ id: source.id, source, target, options: { natural: true } }))
        const before = edges.map(edge => scene.route(edge.source, target, edge.options))
        assert.notDeepEqual(shape(before[0])[1], shape(before[1])[1])
        const planned = scene.planCommonAnchors(edges)
        assert.deepEqual([...scene.planCommonAnchors(edges.slice().reverse())], [...planned])
        const after = edges.map((edge, index) => planned.get(edge.id) ?? before[index])
        assert.deepEqual(after.map(path => shape(path)[1]), [{ x: -38, y: 700 }, { x: -38, y: 700 }, { x: 38, y: 700 }])
        assert.notEqual(after[0], after[1])
        assert.equal(after[2], before[2])
        assert(after.every(path => !topologyCurveTextHits(path, [label]).length))
    })

    it('uses a single cubic for a displayed stroke regardless of collected member count', () => {
        const source = node('owner', 0, 0), near = node('router', 110, 740), far = node('vm', 145, 1020)
        const label = { nodeID: 'owner', left: -50, right: 50, top: 14, bottom: 56 }
        const scene = new TopologySmartRoutingScene({ nodes: [source, near, far], labels: [label], boundaries: [], references: [] }, true)
        const single = scene.route(source, near, { natural: true })
        const summary = scene.route(source, near, { natural: true, memberIDs: ['id-1', 'id-2'] })
        const second = scene.route(source, far, { natural: true, memberIDs: ['id-3', 'id-4'] })
        assert.equal(single, summary)
        assert.equal(topologyCurveControlPoints(single).length, 4)
        assert.deepEqual(shape(single)[0], { x: 0, y: 63 })
        assert.deepEqual(shape(second)[0], shape(single)[0])
        assert.notEqual(second, summary)
    })

    it('reuses the existing router with facing ports only for the backward lower terminal', () => {
        const nic = { ...node('nic', 1844, 982), iconOffsetY: 0, iconRadius: 35 }
        const vlan = { ...node('vlan', 1060, 2038), iconOffsetY: 0, iconRadius: 35 }
        const previous = 'M1809,982 C1449,982 1060,2433 1060,2073'
        const ports = topologyExpandedRelationPorts(previous, nic, vlan)!
        assert.deepEqual(ports, { targetPorts: ['top', 'left', 'right'] })
        const scene = new TopologySmartRoutingScene({ nodes: [nic, vlan], labels: [], boundaries: [], references: [] })
        const after = scene.route(nic, vlan, ports)
        assert.ok(topologyCurveSamples(after).every(point => point.y <= vlan.y))
        assert.deepEqual(topologyExpandedRelationPorts('M1060,2073 C1060,2433 1449,982 1809,982', vlan, nic),
            { sourcePorts: ['top', 'left', 'right'] })
        assert.equal(topologyExpandedRelationPorts(after, nic, vlan), undefined)
        assert.equal(topologyExpandedRelationPorts(previous, nic, { ...vlan, icon: false }), undefined)
        assert.equal(topologyExpandedRelationPorts(previous, { ...nic, y: vlan.y - 50 }, vlan), undefined)
    })

    it('defaults to the Infrastructure policy and only accepts the legacy override in development', () => {
        assert.equal(topologyRepresentativeDirectFirstEnabled(true, false, ''), true)
        assert.equal(topologyRepresentativeDirectFirstEnabled(true, true, '?topologyLayout=1'), true)
        assert.equal(topologyRepresentativeDirectFirstEnabled(true, true, '?topologyEdgeRouting=direct-first'), true)
        assert.equal(topologyRepresentativeDirectFirstEnabled(true, true, '?topologyEdgeRouting=legacy'), false)
        assert.equal(topologyRepresentativeDirectFirstEnabled(true, false, '?topologyEdgeRouting=legacy'), true)
        assert.equal(topologyRepresentativeDirectFirstEnabled(false, true, '?topologyEdgeRouting=direct-first'), false)
    })
    it('connects wide stacked enclosures on facing edges with only local movement for actual icon ink', () => {
        const top = { id: 'bridge', x: 2400, y: 200, width: 3600, height: 400, icon: false }
        const bottom = { id: 'router', x: 2400, y: 1700, width: 4200, height: 800, icon: false }
        const middle = node('intermediate', 2400, 800)
        const labels = [{ nodeID: 'caption', left: 2350, right: 2450, top: 760, bottom: 850 }]
        const context = { nodes: [middle], labels, boundaries: [], references: [] }
        const options = { memberIDs: ['real-a', 'real-b'] }
        const scene = new TopologySmartRoutingScene(context, true)
        const path = scene.route(top, bottom, options), [p, q] = shape(path)
        assert.equal(p.y, 400)
        assert.equal(q.y, 1300)
        assert.equal(p.x, q.x)
        assert.ok(Math.abs(p.x - 2400) >= 50 && Math.abs(p.x - 2400) <= 155)
        assert.equal(topologyCurveTextHits(path, labels).length, 0)
        assert.equal(routeLength(path), 900)
        assert.deepEqual(shape(scene.route(bottom, top, options)), [q, p])
        const baseline = new TopologySmartRoutingScene(context).route(top, bottom)
        assert.notEqual(baseline, path)
        const individual = scene.route(top, bottom)
        assert.deepEqual(shape(individual), [{ x: 2400, y: 400 }, { x: 2400, y: 1300 }])
        assert.equal(topologyCurveTextHits(individual, labels).length, 0)
    })
    it('does not drive a facing summary through an intervening group header', () => {
        const a = { ...node('a', 0, 0), icon: false }, b = { ...node('b', 0, 500), icon: false }
        const labels = [{ nodeID: 'header', left: -55, right: 55, top: 200, bottom: 240 }]
        const scene = new TopologySmartRoutingScene({ nodes: [a, b], labels, references: [],
            boundaries: [{ id: 'group', left: -400, right: 400, top: 150, bottom: 300 }] }, true)
        const path = scene.route(a, b, { memberIDs: ['example'] })
        const [source, target] = shape(path)
        assert.equal(source.y, 68)
        assert.equal(target.y, 432)
        assert.equal(source.x, target.x)
        assert.equal(topologyCurveTextHits(path, labels).length, 0)
        assert.equal(routeLength(path), 364)
    })
    it('uses a rounded facing corridor and shifts the crossing when the middle track is occupied', () => {
        const a = node('a', 0, 0), b = node('b', 175, 700)
        const header = { nodeID: 'group-header', left: 58, right: 119, top: 304, bottom: 345 }
        const badge = { nodeID: 'status', left: 66, right: 115, top: 418, bottom: 459 }
        const context = { nodes: [a, b], labels: [header], badges: [badge], boundaries: [], references: [] }
        const scene = new TopologySmartRoutingScene(context, true)
        const ports = { sourcePorts: ['bottom'] as const, targetPorts: ['top'] as const }
        const options = { sourcePorts: [...ports.sourcePorts], targetPorts: [...ports.targetPorts] }
        const path = scene.route(a, b, options)
        const controls = topologyCurveControlPoints(path)
        assert.equal(controls.length, 16)
        assert.deepEqual(shape(path), [{ x: 0, y: 12 }, { x: 175, y: 636 }])
        assert.equal(topologyCurveTextHits(path, [header, badge]).length, 0)
        assert.equal(controls[6].y, controls[9].y)
        assert.ok(controls[6].y < header.top - 20)
        const points = topologyCurveSamples(path)
        assert.ok(points.every((p, i) => !i || p.x >= points[i - 1].x - 1e-6 && p.y >= points[i - 1].y - 1e-6))
        assert.equal(scene.route(a, b, { ...options, id: 'selected-relation' }), path)
    })
    it('keeps a short clear diagonal natural', () => {
        const a = node('a', 0, 0), b = node('b', 185, 216)
        const scene = new TopologySmartRoutingScene({ nodes: [a, b], labels: [], boundaries: [], references: [] }, true)
        assert.equal(scene.route(a, b), topologyFieldConnection(a, b))
    })
    it('finds an open intergroup track when every fixed crossing hits rendered ink', () => {
        const a = node('nic', 0, 0), b = node('vm', 205, 1100)
        const labels = [[300, 373], [490, 553], [670, 745]].map(([top, bottom], i) =>
            ({ nodeID: 'intermediate-' + i, left: 70, right: 139, top, bottom }))
        const scene = new TopologySmartRoutingScene({ nodes: [a, b], labels, boundaries: [], references: [] }, true)
        const path = scene.route(a, b, { sourcePorts: ['bottom'], targetPorts: ['top'] })
        const controls = topologyCurveControlPoints(path)
        assert.equal(controls.length, 16)
        assert.deepEqual(shape(path), [{ x: 0, y: 12 }, { x: 205, y: 1036 }])
        assert.equal(topologyCurveTextHits(path, labels).length, 0)
        assert.equal(controls[6].y, controls[9].y)
        assert.ok(labels.slice(0, -1).some((label, i) =>
            controls[6].y > label.bottom + 24 && controls[6].y < labels[i + 1].top - 24))
    })
    it('enters a VM from the open side of a dense group and keeps the NIC count clear', () => {
        const nic = { ...node('nic', 1000, 0), bottomAnchorY: 80 }, vm = node('vm', 100, 900)
        const labels = [
            { nodeID: 'header', left: 0, right: 350, top: 615, bottom: 665 },
            { nodeID: 'upper-row', left: 56, right: 400, top: 730, bottom: 822 },
            { nodeID: 'sibling', left: 220, right: 970, top: 838, bottom: 893 },
            { nodeID: 'intermediate', left: 880, right: 1110, top: 282, bottom: 640 },
            { nodeID: nic.id, left: 900, right: 1100, top: 30, bottom: 94 }
        ]
        const scene = new TopologySmartRoutingScene({ nodes: [nic, vm], labels, boundaries: [], references: [] }, true)
        const path = scene.route(nic, vm, { sourcePorts: ['bottom'] })
        assert.deepEqual(shape(path), [{ x: 1000, y: 119 }, { x: 62, y: 874 }])
        assert.equal(topologyCurveControlPoints(path).length, 22)
        assert.equal(topologyCurveTextHits(path, labels).length, 0)
    })
    it('bypasses a compact obstruction without reversing the direction of travel', () => {
        const a = node('a', 0, 0), b = node('b', 0, 1000)
        const label = { nodeID: 'intermediate-caption', left: -40, right: 40, top: 450, bottom: 490 }
        const scene = new TopologySmartRoutingScene({ nodes: [a, b], labels: [label], boundaries: [], references: [] }, true)
        const path = scene.route(a, b)
        const points = topologyCurveSamples(path)
        assert.deepEqual(shape(path), [{ x: 0, y: 12 }, { x: 0, y: 936 }])
        assert.equal(topologyCurveTextHits(path, [label]).length, 0)
        assert.ok(points.every((p, i) => !i || p.y >= points[i - 1].y - 1e-6))
    })
    it('uses the existing route when the center and all four nearby positions cross icon cores', () => {
        const a = { ...node('group-a', 0, 0), icon: false }, b = { ...node('group-b', 0, 500), icon: false }
        const blockers = [-162, -81, 0, 81, 162].map((x, i) => node('blocker-' + i, x, 260))
        const context = { nodes: blockers, labels: [], boundaries: [], references: [] }
        const options = { memberIDs: ['collected-a'] }
        const expected = new TopologySmartRoutingScene(context).route(a, b, options)
        assert.notEqual(expected, topologyFieldConnection(a, b))
        assert.equal(new TopologySmartRoutingScene(context, true).route(a, b, options), expected)
    })
    it('preserves the side-by-side route and protects an aligned route to a folded node or enclosure', () => {
        const a = { ...node('group-a', 0, 0), icon: false }
        const b = { ...node('group-b', 600, 500), icon: false }
        const child = node('folded', 0, 500)
        const blocker = node('blocker', 0, 240)
        const context = { nodes: [child, blocker], labels: [], boundaries: [], references: [] }
        const legacy = new TopologySmartRoutingScene(context), preferred = new TopologySmartRoutingScene(context, true)
        const options = { memberIDs: ['collected-a'] }
        assert.equal(preferred.route(a, b, options), legacy.route(a, b, options))
        for (const target of [child, { ...b, x: 0 }]) {
            const path = preferred.route(a, target, options)
            assert.deepEqual(shape(path).map(p => p.y), [68, target.icon ? 436 : 432])
            assert.ok(topologyCurveSamples(path).every(p => Math.hypot(p.x, p.y - 214) >= 38))
        }
    })
    it('keeps a short cubic and avoids a label that crosses the original route', () => {
        const sw = node('switch', 572, 56), h1 = node('host-1', 180, 232), h2 = node('host-2', 572, 232), h3 = node('host-3', 964, 232)
        const context: TopologyRoutingContext = { nodes: [sw, h1, h2, h3], boundaries: [], references: [], labels: [
            { nodeID: sw.id, left: 440, right: 704, top: 66, bottom: 122 },
            ...[h1, h2, h3].map(h => ({ nodeID: h.id, left: h.x - 150, right: h.x + 150, top: 242, bottom: 302 }))
        ] }
        const before = JSON.stringify(context), scene = new TopologySmartRoutingScene(context), path = scene.route(sw, h1)
        assert.ok(topologyCurveTextHits(topologyFieldConnection(sw, h1), context.labels).length > 0)
        assert.equal(topologyCurveTextHits(path, context.labels).length, 0)
        assert.ok(!/[HV]/.test(path)); assert.equal(JSON.stringify(context), before)
    })
    it('chooses another side when the direct route crosses an unrelated icon', () => {
        const a = node('a', 0, 0), b = node('b', 0, 500), middle = node('unrelated', 0, 250)
        const scene = new TopologySmartRoutingScene({ nodes: [a, b, middle], labels: [], boundaries: [], references: [] })
        const path = scene.route(a, b)
        assert.notEqual(path, topologyFieldConnection(a, b))
        assert.ok(topologyCurveSamples(path).every(p => Math.hypot(p.x, p.y - 224) >= 38))
        assert.match(path, /^M[^A-Za-z]+ C[^A-Za-z]+$/)
        shape(path).forEach((p, i) => assert.equal(Math.hypot(p.x, p.y - (i ? 474 : -26)), 38))
    })
    it('honours explicitly restricted source and target surfaces', () => {
        const a = node('a', 0, 400), b = node('b', 500, 0), scene = new TopologySmartRoutingScene({ nodes: [a, b], labels: [], boundaries: [], references: [] })
        assert.deepEqual(shape(scene.route(a, b, { sourcePorts: ['top'], targetPorts: ['left'] })), [{ x: 0, y: 336 }, { x: 462, y: -26 }])
    })
    it('shares one lower aggregation port in both relation directions and keeps higher and lateral peers on the icon', () => {
        const group = node('folded', 120, 400)
        const below = node('below', 170, 700), anotherBelow = node('another', -40, 850)
        const above = node('above', 120, 100), lateral = node('lateral', 480, 580), tooClose = node('near', 120, 540)
        const scene = new TopologySmartRoutingScene({ nodes: [group, below, anotherBelow, above, lateral], labels: [], boundaries: [], references: [] })
        const y = topologyAggregationBottomAnchor(group, below)
        assert.ok(y! > group.y + group.iconOffsetY! + group.iconRadius!)
        assert.equal(topologyAggregationBottomAnchor(group, anotherBelow), y)
        assert.equal(topologyAggregationBottomAnchor(group, above), undefined)
        assert.equal(topologyAggregationBottomAnchor(group, lateral), undefined)
        assert.equal(topologyAggregationBottomAnchor(group, tooClose), undefined)
        const endpoint = { ...group, bottomAnchorY: y }
        const [start] = shape(scene.route(endpoint, below, { sourcePorts: ['bottom'] }))
        const [, end] = shape(scene.route(anotherBelow, endpoint, { targetPorts: ['bottom'] }))
        assert.deepEqual(start, { x: group.x, y })
        assert.deepEqual(end, start)
        assert.deepEqual(shape(scene.route(group, above, { sourcePorts: ['top'] }))[0],
            { x: group.x, y: group.y + group.iconOffsetY! - group.iconRadius! })
    })
    it('does not add a bend even when a boundary coincides with a direct path', () => {
        const a = node('a', 0, 0), b = node('b', 0, 500), scene = new TopologySmartRoutingScene({ nodes: [a, b], labels: [], references: [],
            boundaries: [{ id: 'frame', left: 0, right: 600, top: 0, bottom: 550 }] })
        const path = scene.route(a, b), deviation = Math.max(...topologyCurveSamples(path).map(p => Math.abs(p.x)))
        assert.equal(deviation, 0)
        assert.equal(path, topologyFieldConnection(a, b))
        assert.ok(routeLength(path) <= routeLength(topologyFieldConnection(a, b)) * 1.05)
    })
    it('is independent of request order and selected relationship IDs', () => {
        const a = node('a', 0, 0), b = node('b', 500, 500), c = node('c', 0, 500), d = node('d', 500, 0)
        const context: TopologyRoutingContext = { nodes: [a, b, c, d], labels: [], boundaries: [], references: [
            { id: 'ab', sourceID: a.id, targetID: b.id, path: topologyFieldConnection(a, b) },
            { id: 'cd', sourceID: c.id, targetID: d.id, path: topologyFieldConnection(c, d) }
        ] }
        const first = new TopologySmartRoutingScene(context), second = new TopologySmartRoutingScene({ ...context, references: context.references.slice().reverse() })
        const path = first.route(a, b, { id: 'ab' }); second.route(c, d, { id: 'cd' })
        assert.equal(second.route(a, b, { id: 'ab' }), path)
        assert.equal(first.route(a, b, { id: 'another-proxy-id' }), path)
    })
    it('keeps summary terminals on the real enclosure and preserves supplied geometry', () => {
        const group = { id: 'group', x: 400, y: 300, width: 800, height: 600, icon: false }, target = node('target', 1200, 300)
        const context: TopologyRoutingContext = { nodes: [node('member', 400, 300), target], labels: [], boundaries: [
            { id: 'group', left: 0, right: 800, top: 0, bottom: 600 }], references: [] }
        const before = JSON.stringify([group, target, context]), path = new TopologySmartRoutingScene(context).route(group, target, { memberIDs: ['actual-1', 'actual-2'] })
        const [start] = shape(path)
        assert.ok(start.x === 0 || start.x === 800 || start.y === 0 || start.y === 600)
        assert.equal(JSON.stringify([group, target, context]), before)
    })
    it('keeps short vertical and horizontal relationships simple even with wide labels', () => {
        for (const b of [node('b', 0, 180), node('b', 250, 0)]) {
            const a = node('a', 0, 0), labels = [{ nodeID: a.id, left: -170, right: 170, top: 12, bottom: 68 }]
            const scene = new TopologySmartRoutingScene({ nodes: [a, b], labels, boundaries: [], references: [] })
            const path = scene.route(a, b), [p, q] = shape(path)
            assert.ok(routeLength(path) <= Math.hypot(q.x - p.x, q.y - p.y) * 1.1)
            assert.match(path, /^M[^A-Za-z]+ C[^A-Za-z]+$/)
        }
    })
    it('allows a simple curve through an enclosure and its empty interior', () => {
        const a = node('a', 0, 0), b = node('b', 0, 500), group = { id: 'area', x: 0, y: 250, width: 1200, height: 300, icon: false }
        const scene = new TopologySmartRoutingScene({ nodes: [a, b, group], labels: [], references: [], boundaries: [
            { id: group.id, left: -600, right: 600, top: 100, bottom: 400 }] })
        assert.equal(scene.route(a, b), topologyFieldConnection(a, b))
    })
    it('enters a wide lower group near the bridge instead of its distant midpoint', () => {
        const bridge = node('bridge', 200, 100), group = { id: 'actual-group', x: 1000, y: 700, width: 2000, height: 800, icon: false }
        const scene = new TopologySmartRoutingScene({ nodes: [bridge], labels: [], references: [], boundaries: [
            { id: group.id, left: 0, right: 2000, top: 300, bottom: 1100 }] })
        const path = scene.route(bridge, group, { memberIDs: Array.from({ length: 37 }, (_, i) => `actual-${i}`) })
        assert.deepEqual(shape(path), [{ x: 200, y: 112 }, { x: 200, y: 300 }])
        assert.ok(routeLength(path) < routeLength(topologyFieldConnection(bridge, group)) / 2)
    })
    it('uses the near side of a VLAN-like enclosure rather than circling its far side', () => {
        const cloud = node('cloud', -200, 500), group = { id: 'actual-group', x: 600, y: 700, width: 1000, height: 600, icon: false }
        const scene = new TopologySmartRoutingScene({ nodes: [cloud], labels: [], references: [], boundaries: [
            { id: group.id, left: 100, right: 1100, top: 400, bottom: 1000 }] })
        const path = scene.route(cloud, group)
        assert.deepEqual(shape(path), [{ x: -162, y: 474 }, { x: 100, y: 474 }])
        assert.ok(routeLength(path) <= 263)
    })
})
