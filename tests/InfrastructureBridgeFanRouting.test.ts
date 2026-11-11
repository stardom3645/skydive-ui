import { strict as assert } from 'assert'
import { coordinateBridgeDepartures, spreadBridgeParallelLinks, roundTrafficDetour } from '../src/InfrastructureBridgeFanRouting'
import { convergenceRoutesCross } from '../src/InfrastructureBridgeConvergenceRouting'
import { compactRouteFromPoints, routeCardHits, CompactRoute } from '../src/InfrastructureCompactRouting'
import { verticalCurve } from '../src/InfrastructureVMInterfaceRouting'
import { reportedBridgeCorridor } from './fixtures/ReportedBridgeCorridor'
import { routeInfrastructureTraffic } from '../src/InfrastructureTrafficRouting'

describe('Bridge fan-out continuity', () => {
    it('removes the reported rectangular departure and mixed-entry wedge at 30/50 VMs, preserving every endpoint and card', () => {
        for (const count of [30, 50]) {
            const { cards, edges } = reportedBridgeCorridor(count), before = JSON.stringify(cards)
            const routes = routeInfrastructureTraffic(cards, edges)
            assert.equal(routes.size, edges.length)
            const shared = new Set<string>()
            for (const edge of edges) {
                const route = routes.get(edge.id)!, target = cards.find(card => card.id === edge.targetID)!
                assert.ok(route.path.startsWith('M0,68 C'), 'depart vertically into a curve, never horizontally into a side bus')
                assert.deepEqual(route.points[0], { x: 0, y: 68 })
                assert.deepEqual(route.points.slice(-1)[0], { x: target.x, y: target.y - target.height / 2 })
                assert.equal(routeCardHits(edge, route.points, cards), 0)
                if (route.path.includes(' L')) shared.add(route.path.slice(0, route.path.indexOf(' L')))
            }
            assert.equal(shared.size, 1, 'all users of the side corridor have exactly one common curved entry, without a loop/wedge')
            assert.equal(JSON.stringify(cards), before)
            const shuffled = routeInfrastructureTraffic(cards.slice().reverse(), edges.slice().reverse())
            edges.forEach(edge => assert.equal(shuffled.get(edge.id)!.path, routes.get(edge.id)!.path))
        }
    }).timeout(10000)
    const cards = [{ id: 'br', type: 'bridge', x: 0, y: 0, width: 340, height: 136 },
        { id: 'vm-a', type: 'libvirt', x: 500, y: 1500, width: 480, height: 388 },
        { id: 'vm-b', type: 'libvirt', x: 1044, y: 1500, width: 480, height: 388 }]
    const edges = cards.slice(1).map(c => ({ id: c.id, sourceID: 'br', targetID: c.id }))
    const initial = () => {
        const first = verticalCurve({ x: 0, y: 68 }, { x: 900, y: 800 }), second = verticalCurve({ x: 900, y: 800 }, { x: 500, y: 1306 })
        return new Map<string, CompactRoute>([['vm-a', { path: first.path + second.path.slice(second.path.indexOf(' C')),
            points: first.points.concat(second.points.slice(1)), trafficNodeID: 'vm-a' }],
            ['vm-b', { ...verticalCurve({ x: 0, y: 68 }, { x: 1044, y: 1306 }), trafficNodeID: 'vm-b' }]])
    }
    it('removes an order reversal within a row without losing relations, endpoint anchors or measured-label identities', () => {
        const routes = initial(), before = JSON.stringify(cards)
        assert.equal(convergenceRoutesCross(routes.get('vm-a')!.points, routes.get('vm-b')!.points), true)
        coordinateBridgeDepartures(cards, edges, routes, (edge, route) => !routeCardHits(edge, route.points, cards))
        assert.equal(convergenceRoutesCross(routes.get('vm-a')!.points, routes.get('vm-b')!.points), false)
        for (const edge of edges) {
            const old = initial().get(edge.id)!, next = routes.get(edge.id)!
            assert.deepEqual(next.points[0], old.points[0]); assert.deepEqual(next.points.slice(-1), old.points.slice(-1))
            assert.equal(next.trafficNodeID, edge.targetID)
            assert.equal(routeCardHits(edge, next.points, cards), 0)
        }
        assert.equal(JSON.stringify(cards), before)
        const shuffled = initial()
        coordinateBridgeDepartures(cards.slice().reverse(), edges.slice().reverse(), shuffled, (edge, route) => !routeCardHits(edge, route.points, cards))
        assert.deepEqual(shuffled, routes)
    })
    it('preserves blocked fans and already ordered curves', () => {
        const routes = initial(), before = Array.from(routes.values())
        coordinateBridgeDepartures(cards, edges, routes, () => false)
        assert.deepEqual(Array.from(routes.values()), before)
        const ordered = new Map(edges.map(edge => [edge.id, verticalCurve({ x: 0, y: 68 }, { x: cards.find(c => c.id === edge.targetID)!.x, y: 1306 })]))
        const stable = Array.from(ordered.values())
        coordinateBridgeDepartures(cards, edges, ordered, () => true)
        assert.deepEqual(Array.from(ordered.values()), stable)
    })
    it('can reuse an absolute safe corridor when proportional bends are obstructed', () => {
        const routes = initial()
        coordinateBridgeDepartures(cards, edges, routes, (edge, route) => (route.path.match(/ C/g) || []).length === 2
            && routeCardHits(edge, route.points, cards) === 0)
        assert.equal(convergenceRoutesCross(routes.get('vm-a')!.points, routes.get('vm-b')!.points), false)
        assert.deepEqual(routes.get('vm-a')!.points[16], routes.get('vm-b')!.points[16])
    })
    it('separates coincident collected NIC curves onto real card borders without changing their traffic identities', () => {
        const relation = [edges[0], { ...edges[0], id: 'extra-nic' }]
        for (const direct of [verticalCurve({ x: 0, y: 68 }, { x: 500, y: 1306 }), compactRouteFromPoints([
            { x: 0, y: 68 }, { x: 0, y: 100 }, { x: -500, y: 100 }, { x: -500, y: 1200 }, { x: 500, y: 1200 }, { x: 500, y: 1306 }
        ])]) {
        const routes = new Map(relation.map(edge => [edge.id, { ...direct, trafficNodeID: 'vm-a' }]))
        spreadBridgeParallelLinks(cards, relation, routes, (edge, route) => !routeCardHits(edge, route.points, cards))
        assert.notEqual(routes.get('vm-a')!.path, routes.get('extra-nic')!.path)
        for (const edge of relation) {
            const route = routes.get(edge.id)!
            assert.equal(route.points[0].y, 68)
            assert.equal(route.points.slice(-1)[0].y, 1306)
            assert.ok(Math.abs(route.points[0].x) < cards[0].width / 2)
            assert.ok(Math.abs(route.points.slice(-1)[0].x - 500) < cards[1].width / 2)
            assert.equal(route.trafficNodeID, 'vm-a')
        }
        }
    })
    it('rounds required detours with validated quadratic samples and keeps tight blocked corners unchanged', () => {
        const old = { ...compactRouteFromPoints([{ x: 0, y: 0 }, { x: -500, y: 0 }, { x: -500, y: 1000 }, { x: 500, y: 1000 }]), trafficNodeID: 'vm' }
        const rounded = roundTrafficDetour(old, () => true)
        assert.ok(rounded.path.includes(' L-404,0 Q-500,0 -500,96'))
        assert.deepEqual(rounded.points[0], old.points[0]); assert.deepEqual(rounded.points.slice(-1), old.points.slice(-1))
        assert.ok(rounded.points.length > old.points.length, 'collision checks include the actual curved corners')
        assert.equal(rounded.trafficNodeID, 'vm')
        assert.strictEqual(roundTrafficDetour(old, () => false), old)
    })
})
