import { strict as assert } from 'assert'
import { centerTrafficCorridors } from '../src/InfrastructureTrafficCorridors'
import { compactRouteFromPoints, routeCardHits, RoutingCard } from '../src/InfrastructureCompactRouting'
import { routeInfrastructureTraffic } from '../src/InfrastructureTrafficRouting'
import * as fs from 'fs'
import * as path from 'path'

const cards: RoutingCard[] = [
    { id: 'left', x: 0, y: 500, width: 480, height: 300 },
    { id: 'right', x: 544, y: 500, width: 480, height: 300 }
]
const edge = { id: 'actual', sourceID: 'bridge', targetID: 'port' }
const points = [{ x: 400, y: 0 }, { x: 248, y: 100 }, { x: 248, y: 900 }, { x: 800, y: 900 }, { x: 800, y: 1000 }]

describe('Traffic corridors between card borders', () => {
    it('terminates on the real staggered host rows that kept extending a protected endpoint passage', () => {
        const scene = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'fixtures/TrafficCorridorTermination.json'), 'utf8'))
        const route = compactRouteFromPoints(scene.points)
        let checks = 0
        const result = centerTrafficCorridors(route, scene.obstacles, () => {
            assert(++checks <= 12, 'newly inserted approach legs must not be processed recursively')
            return true
        })
        assert(checks > 0); assert(result.points.length <= route.points.length + 8)
        assert.deepEqual(result.points[0], scene.points[0]); assert.deepEqual(result.points[result.points.length - 1], scene.points[scene.points.length - 1])
    })
    it('centers a vertical trunk in the actual 64-unit gap, retaining ports, metadata and inputs', () => {
        // Orthogonal entry, matching the screenshot's rounded detour.
        const route = { ...compactRouteFromPoints([{ x: 400, y: 0 }, { x: 400, y: 100 }, ...points.slice(1)]), trafficNodeID: 'port' }
        const original = JSON.stringify(route), scene = JSON.stringify(cards)
        const result = centerTrafficCorridors(route, cards, candidate => !routeCardHits(edge, candidate.points, cards))
        assert(result.points.some((p, i) => i > 0 && p.x === 272 && result.points[i - 1].x === 272 && p.y === 900))
        assert.deepEqual(result.points[0], route.points[0]); assert.deepEqual(result.points[result.points.length - 1], route.points[route.points.length - 1])
        assert.equal(result.trafficNodeID, 'port'); assert.equal(routeCardHits(edge, result.points, cards), 0)
        assert.equal(JSON.stringify(route), original); assert.equal(JSON.stringify(cards), scene)
        assert.deepEqual(centerTrafficCorridors(route, cards.slice().reverse(), () => true), result)
        const reversed = { ...route, ...compactRouteFromPoints(route.points.slice().reverse()) }
        assert.deepEqual(centerTrafficCorridors(reversed, cards, () => true).points, result.points.slice().reverse())
    })
    it('also centers horizontal passages, respecting painted badges and footers', () => {
        const transpose = (p: { x: number; y: number }) => ({ x: p.y, y: p.x })
        const obstacles = cards.map(card => ({ ...card, ...transpose(card), width: card.height, height: card.width }))
        obstacles[0].below = 8; obstacles[1].above = 16
        const route = compactRouteFromPoints([{ x: 400, y: 0 }, { x: 400, y: 100 }, ...points.slice(1)].map(transpose))
        const result = centerTrafficCorridors(route, obstacles, candidate => !routeCardHits(edge, candidate.points, obstacles))
        assert(result.points.some(p => p.y === 268)) // (240+8 + 304-16) / 2
    })
    it('keeps the original route when centering would hit another object or there is no bounded gap', () => {
        const route = compactRouteFromPoints([{ x: 400, y: 0 }, { x: 400, y: 100 }, ...points.slice(1)])
        assert.strictEqual(centerTrafficCorridors(route, cards, () => false), route)
        assert.strictEqual(centerTrafficCorridors(route, cards.slice(0, 1), () => true), route)
        assert.strictEqual(centerTrafficCorridors({ ...route, path: 'M0,0 C0,1 1,1 1,2' }, cards, () => true).path, 'M0,0 C0,1 1,1 1,2')
    })
    it('does not create a shelf beside the target or infer a corridor from borders in different rows', () => {
        const terminal = compactRouteFromPoints([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 220 }])
        const adjacent = [{ id: 'left', x: 350, y: 220, width: 200, height: 180 },
            { id: 'right', x: 700, y: 220, width: 200, height: 180 }]
        assert.strictEqual(centerTrafficCorridors(terminal, adjacent, () => true), terminal)
        const detour = compactRouteFromPoints([{ x: 400, y: 0 }, { x: 400, y: 100 }, ...points.slice(1)])
        const staggered = [cards[0], { ...cards[1], y: 900 }]
        assert.strictEqual(centerTrafficCorridors(detour, staggered, () => true), detour)
    })
    it('uses centered trunks in production traffic routing without changing the scene', () => {
        const scene = [{ id: 'bridge', type: 'bridge', x: 400, y: 0, width: 340, height: 136 }, ...cards,
            { id: 'port', type: 'device', x: 270, y: 1100, width: 340, height: 136 }]
        const before = JSON.stringify(scene)
        const route = routeInfrastructureTraffic(scene, [edge], new Map(), [], { smooth: false }).get(edge.id)!
        assert.equal(routeCardHits(edge, route.points, scene), 0)
        const throughRow = route.points.slice(1).filter((p, i) => Math.abs(p.x - route.points[i].x) < .01
            && Math.min(p.y, route.points[i].y) < 500 && Math.max(p.y, route.points[i].y) > 500)
        assert(throughRow.some(p => p.x === 272))
        assert.equal(JSON.stringify(scene), before)
    })
})
