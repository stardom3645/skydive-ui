import { strict as assert } from 'assert'
import { createHash } from 'crypto'
import { createRouteCardHitTest, segmentHitsCard, routeCrossings, RoutePoint, RoutingCard } from '../src/InfrastructureCompactRouting'
import { infrastructureCompactLayout } from '../src/InfrastructureCompactLayout'
import { compactFixture } from './InfrastructureCompactLayout.test'

// Frozen pre-optimization clipping rule: epsilon boundaries and tiny segments
// must keep the same answer when the hot path stops allocating axis arrays.
function previousClip(a: RoutePoint, b: RoutePoint, card: RoutingCard, padding = 0) {
    const eps = .01
    const box = { left: card.x - card.width / 2 - padding, right: card.x + card.width / 2 + padding,
        top: card.y - card.height / 2 - (card.above || 0) - padding, bottom: card.y + card.height / 2 + (card.below || 0) + padding }
    let lo = 0, hi = 1
    for (const [start, delta, min, max] of [[a.x, b.x - a.x, box.left + eps, box.right - eps],
        [a.y, b.y - a.y, box.top + eps, box.bottom - eps]]) {
        if (Math.abs(delta) < eps) { if (start <= min || start >= max) return false }
        else { const t1 = (min - start) / delta, t2 = (max - start) / delta
            lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)) }
    }
    return lo < hi && hi > 0 && lo < 1
}

describe('Infrastructure routing performance regressions', () => {
    it('keeps crossing, collinear, shared-endpoint and epsilon-contact rules with cached segment bounds', () => {
        const edges = [{ id: 'a', sourceID: 'a0', targetID: 'a1' }, { id: 'b', sourceID: 'b0', targetID: 'b1' }]
        const a = [{ x: 0, y: 0 }, { x: 10, y: 10 }]
        assert.equal(routeCrossings(edges, new Map([['a', a], ['b', [{ x: 0, y: 10 }, { x: 10, y: 0 }]]])), 1)
        assert.equal(routeCrossings(edges, new Map([['a', a], ['b', [{ x: 1000, y: 0 }, { x: 1010, y: 10 }]]])), 0)
        assert.equal(routeCrossings(edges, new Map([['a', a], ['b', [{ x: 5, y: 5 }, { x: 15, y: 15 }]]])), 1)
        assert.equal(routeCrossings([edges[0], { ...edges[1], sourceID: 'a0' }], new Map([['a', a], ['b', a]])), 0)
        for (const [gap, expected] of [[.005, 1], [.02, 0]]) assert.equal(routeCrossings(edges,
            new Map([['a', [{ x: 0, y: 0 }, { x: 10, y: 0 }]], ['b', [{ x: 10 + gap, y: 0 }, { x: 20, y: 0 }]]])), expected)
    })
    it('reuses validated first-host paths when a second 30-VM host is expanded', () => {
        const fixture = compactFixture(30), first = fixture.nodes.map(card => ({ ...card, hostID: card.id === 'host' ? undefined : 'host' }))
        const second = first.map(card => ({ ...card, id: `b-${card.id}`, x: card.x + 24000,
            parentID: card.parentID ? `b-${card.parentID}` : undefined, hostID: card.id === 'host' ? undefined : 'b-host', bridgeIDs: card.bridgeIDs?.map(id => `b-${id}`) }))
        const edges = fixture.edges.concat(fixture.edges.map(edge => ({ ...edge, id: `b-${edge.id}`, sourceID: `b-${edge.sourceID}`, targetID: `b-${edge.targetID}` })))
        const previous = infrastructureCompactLayout(first.concat(second.filter(card => card.type !== 'libvirt')), fixture.edges, fixture.viewport)
        const routing = require('../src/InfrastructureCompactRouting'), original = routing.routeCompactEdges
        let calls = 0
        try {
            routing.routeCompactEdges = (...args: any[]) => { calls++; return original(...args) }
            const fresh = infrastructureCompactLayout(first.concat(second), edges, fixture.viewport), coldCalls = calls
            calls = 0
            const retained = infrastructureCompactLayout(first.concat(second), edges, fixture.viewport, previous)
            assert.ok(calls < coldCalls, `retained ${calls}, fresh ${coldCalls}`)
            assert.equal(retained.wrappedVMs, 60)
            assert.equal(retained.after.cardHits, 0); assert.equal(retained.after.overlaps, 0)
            for (const [id, row] of previous.vmRows) assert.equal(retained.vmRows.get(id), row)
            assert.equal(retained.routes.size, fresh.routes.size)
        } finally { routing.routeCompactEdges = original }
    }).timeout(10000)
    it('preserves clipping at rims, zero-sized routing points and 10000 reproducible diagonal samples', () => {
        let seed = 5143
        const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 0x100000000)
        for (let i = 0; i < 10000; i++) {
            const card = { id: 'card', x: random() * 1000, y: random() * 1000,
                width: i % 9 ? random() * 600 : i % 3 * .01, height: i % 7 ? random() * 600 : 0,
                above: random() * 41, below: random() * 16 }
            const a = { x: random() * 1500, y: random() * 1500 }
            const b = i % 5 ? { x: random() * 1500, y: random() * 1500 } : { x: a.x + .009, y: a.y }
            const padding = i % 3 * 8
            assert.equal(segmentHitsCard(a, b, card, padding), previousClip(a, b, card, padding))
        }
        const card = { id: 'card', x: 0, y: 0, width: 100, height: 100 }
        for (const x of [-50.01, -50, -49.999, -49.99, -49.989, 0, 49.989, 49.99, 50]) {
            const a = { x, y: -60 }, b = { x, y: 60 }
            assert.equal(segmentHitsCard(a, b, card), previousClip(a, b, card))
        }
    })
    it('matches full scans for prepared obstacle bounds and rechecks a changed scene', () => {
        const cards = Array.from({ length: 50 }, (_, i) => ({ id: `vm-${i}`, x: i % 5 * 544,
            y: Math.floor(i / 5) * 758, width: 480, height: 534, above: 40.5 }))
        const edge = { id: 'edge', sourceID: 'vm-0', targetID: 'vm-49' }, hit = createRouteCardHitTest(cards)
        const snapshot = JSON.stringify(cards)
        for (let i = 0; i < 500; i++) {
            const points = [{ x: -300, y: i * 16 }, { x: i * 13, y: i * 7 }, { x: 3000, y: 7200 - i * 3 }]
            const expected = cards.some(card => card.id !== edge.sourceID && card.id !== edge.targetID
                && points.slice(1).some((point, index) => previousClip(points[index], point, card)))
            assert.equal(hit(edge, points), expected)
        }
        assert.equal(JSON.stringify(cards), snapshot)
        const point = [{ x: -500, y: -500 }, { x: -300, y: -300 }]
        assert.equal(hit(edge, point), false)
        cards[4].x = cards[4].y = -400
        assert.equal(createRouteCardHitTest(cards)(edge, point), true)
    })
    it('retains pre-change 30/50 VM positions, exact paths, congestion ties and collision statistics', () => {
        const expected = { 30: '4452015be8bf8d8418fc76dbb3e16c69c49359bda838d1dba71f116fb8091481',
            50: '3739aac4ad08414d65bb1ed0a0265000eb08306e8b84e4341025b334e5e190f7' }
        for (const count of [30, 50]) {
            const fixture = compactFixture(count), plan = infrastructureCompactLayout(fixture.nodes, fixture.edges, fixture.viewport)
            const signature = JSON.stringify({ positions: [...plan.positions], routes: [...plan.routes], rows: [...plan.vmRows], before: plan.before, after: plan.after })
            assert.equal(createHash('sha256').update(signature).digest('hex'), expected[count])
        }
    }).timeout(10000)
})
