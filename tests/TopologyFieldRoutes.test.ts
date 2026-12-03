import { strict as assert } from 'assert'
import { topologyFieldRoutes, fieldRouteFollowsBoundary, FieldRouteNode, FieldRouteEdge } from '../src/TopologyFieldRoutes'
import { segmentHitsCard } from '../src/InfrastructureCompactRouting'
import { topologyObjectIconGeometry } from '../src/TopologyObjectField'
import { topologyTokens } from '../src/design-system/TopologyTokens'
const hub: FieldRouteNode = { id: 'bridge', x: 200, y: 100, width: 360, height: 112, icon: true, iconOffsetY: -26, iconRadius: 28 }
const nodes: FieldRouteNode[] = [hub, ...Array.from({ length: 39 }, (_, i) => ({ id: `vm-${i}`, x: 100 + i % 7 * 392,
    y: 600 + Math.floor(i / 7) * 144, width: 360, height: 112, icon: true, iconOffsetY: -26, iconRadius: 28 }))]
const edges: FieldRouteEdge[] = nodes.slice(1).map(node => ({ id: `edge-${node.id}`, sourceID: hub.id, targetID: node.id, kind: 'layer2', directed: false }))
describe('Icon field shared relationship corridors', () => {
    it('leaves an expanded workload header without tracking its enclosure top', () => {
        const header: FieldRouteNode = { id: 'workload', x: 210, y: 228, width: 420, height: 56, icon: false, corridorGap: 16 }
        const pod: FieldRouteNode = { id: 'pod', x: 210, y: 400, width: 360, height: 136, icon: true, iconRadius: 35, iconOffsetY: -26, corridorGap: 4 }
        const frames = [{ left: 0, right: 600, top: 200, bottom: 500 }]
        const routes = topologyFieldRoutes([header, pod], [{ id: 'ownership', sourceID: 'workload', targetID: 'pod', kind: 'ownership', directed: true }], frames)
        assert.equal(routes.size, 1)
        assert.equal(fieldRouteFollowsBoundary(routes.get('ownership')!.points, frames), false)
        assert.deepEqual(routes.get('ownership')!.points[0], { x: 210, y: 256 })
    })
    it('rejects a frame-aligned trunk but permits a real relation to cross that frame', () => {
        const frames = [{ left: -104, right: 2676, top: 400, bottom: 1500 },
            { left: -64, right: 2636, top: 480, bottom: 1460 }]
        assert.equal(fieldRouteFollowsBoundary([{ x: -104, y: 100 }, { x: -104, y: 1400 }], frames), true)
        assert.equal(fieldRouteFollowsBoundary([{ x: 200, y: 100 }, { x: 200, y: 600 }], frames), false)
        const before = JSON.stringify([nodes, edges]), routes = topologyFieldRoutes(nodes, edges, frames)
        assert.equal(routes.size, edges.length)
        for (const edge of edges) {
            const route = routes.get(edge.id)!, target = nodes.find(n => n.id === edge.targetID)!
            assert.equal(fieldRouteFollowsBoundary(route.points, frames), false)
            assert.deepEqual(route.points[0], { x: hub.x, y: hub.y - 54 })
            assert.deepEqual(route.points[route.points.length - 1], { x: target.x, y: target.y - 54 })
        }
        assert.equal(JSON.stringify([nodes, edges]), before)
    })
    it('routes enlarged circles through the unchanged dense grid and retains exact ports at every zoom', () => {
        const enlarged = nodes.map(node => ({ ...node, height: topologyTokens.fieldNode.paintHeight,
            ...topologyObjectIconGeometry(node.id === 'bridge' ? 'bridge' : 'libvirt', false, node.id === 'bridge' ? 'regular' : 'dense'),
            corridorGap: topologyTokens.fieldNode.routeGap }))
        const routes = topologyFieldRoutes(enlarged, edges)
        assert.equal(routes.size, edges.length)
        for (const edge of edges) {
            const route = routes.get(edge.id)!
            const source = enlarged.find(node => node.id === edge.sourceID)!, target = enlarged.find(node => node.id === edge.targetID)!
            for (const scale of [.33, .55, 1]) {
                for (const [point, node] of [[route.points[0], source], [route.points[route.points.length - 1], target]] as const)
                    assert.ok(Math.abs(Math.hypot(point.x - node.x, point.y - node.y - node.iconOffsetY) * scale - node.iconRadius * scale) < 1e-6)
            }
            enlarged.filter(node => node.id !== edge.sourceID && node.id !== edge.targetID).forEach(node =>
                route.points.slice(1).forEach((point, i) => assert.ok(!segmentHitsCard(route.points[i], point, node), `${edge.id} crosses ${node.id}`)))
        }
    })
    it('retains every relation and exact individual ports without crossing other object slots', () => {
        const original = JSON.stringify([nodes, edges]), routes = topologyFieldRoutes(nodes, edges)
        assert.equal(routes.size, 39)
        const bundles = new Map<string, number>()
        for (const edge of edges) {
            const route = routes.get(edge.id)!, target = nodes.find(node => node.id === edge.targetID)!
            assert.deepEqual(route.points[0], { x: hub.x, y: hub.y - 26 - 28 })
            assert.deepEqual(route.points[route.points.length - 1], { x: target.x, y: target.y - 26 - 28 })
            assert.ok(route.memberIDs.includes(edge.id))
            bundles.set(route.bundleID, (bundles.get(route.bundleID) || 0) + 1)
            nodes.filter(node => node.id !== edge.sourceID && node.id !== edge.targetID).forEach(node =>
                route.points.slice(1).forEach((point, i) => assert.ok(!segmentHitsCard(route.points[i], point, node), `${edge.id} crosses ${node.id}`)))
        }
        assert.ok(Math.max(...bundles.values()) >= 20, 'share a trunk instead of drawing 39 diagonal curves')
        assert.equal(JSON.stringify([nodes, edges]), original)
    })
    it('does not reverse collected direction when the common endpoint is a target', () => {
        const reverse = edges.map(edge => ({ ...edge, sourceID: edge.targetID, targetID: edge.sourceID, directed: true }))
        const routes = topologyFieldRoutes(nodes, reverse)
        for (const edge of reverse) {
            const route = routes.get(edge.id)!, source = nodes.find(node => node.id === edge.sourceID)!
            assert.equal(route.points[0].x, source.x)
            assert.deepEqual(route.points[route.points.length - 1], { x: hub.x, y: hub.y - 54 })
        }
    })
    it('keeps different relation meanings and direction roles out of the same bundle', () => {
        const mixed = [...edges.slice(0, 8), ...edges.slice(8, 16).map(edge => ({ ...edge, kind: 'ownership', directed: true }))]
        const routes = topologyFieldRoutes(nodes, mixed)
        assert.notEqual(routes.get(mixed[0].id)!.bundleID, routes.get(mixed[8].id)!.bundleID)
        assert.ok(routes.get(mixed[0].id)!.memberIDs.every(id => mixed.slice(0, 8).some(edge => edge.id === id)))
    })
    it('ignores unavailable endpoints instead of fabricating a node or relation', () => {
        assert.equal(topologyFieldRoutes(nodes, [{ ...edges[0], targetID: 'missing' }]).size, 0)
    })
})
