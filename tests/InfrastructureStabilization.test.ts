import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import { infrastructureCompactLayout, compactCardOverlaps } from '../src/InfrastructureCompactLayout'
import { routeCompactEdges, routeCardHits, segmentHitsCard } from '../src/InfrastructureCompactRouting'

describe('Infrastructure expanded topology stabilization', () => {
    it('folds the real 740-card scene without relaxing collision or ownership checks', () => {
        // Anonymous geometry only: 740 visible cards, 113 alignment wrappers.
        const input = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/InfrastructureExpandedGeometry.json'), 'utf8'))
        const snapshot = JSON.stringify(input), plan = infrastructureCompactLayout(input.cards, input.edges, input.viewport)
        assert.equal(plan.wrappedVMs, 128)
        assert.ok(plan.rowCount > 1)
        const cards = input.cards.map((card: any) => ({ ...card, ...plan.positions.get(card.id) }))
        assert.equal(compactCardOverlaps(cards.filter((card: any) => card.width && card.height)), 0)
        assert.ok(plan.after.width < plan.before.width * .7, `${plan.before.width} -> ${plan.after.width}`)
        const edges = new Map<string, any>(input.edges.map((edge: any) => [edge.id, edge]))
        plan.routes.forEach((route, id) => {
            const edge = edges.get(id)!
            assert.ok(edge, 'a preferred path must keep a collected or hierarchy edge identity')
            assert.equal(routeCardHits(edge, route.points, cards), 0, id)
            for (const region of plan.bundles) if (!region.nodeIDs.includes(edge.sourceID) && !region.nodeIDs.includes(edge.targetID))
                assert.ok(!route.points.slice(1).some((point, i) => segmentHitsCard(route.points[i], point, region)), id)
        })
        assert.equal(JSON.stringify(input), snapshot)
    }).timeout(60000)
    it('routes bounded corridors when unrelated lanes exceed the unchanged grid budget', () => {
        const cards = Array.from({ length: 300 }, (_, i) => ({ id: `c${i}`, x: i * 80, y: i * 100, width: 40, height: 40 }))
        const edge = { id: 'observed', sourceID: 'c0', targetID: 'c1' }
        const result = routeCompactEdges(cards, [edge])
        assert.equal(result?.size, 1)
        assert.equal(routeCardHits(edge, result!.get(edge.id)!.points, cards), 0)
        const blocked = cards.concat({ id: 'blocking-source', x: 0, y: 0, width: 180, height: 180 })
        assert.equal(routeCompactEdges(blocked, [edge]), undefined, 'an occupied endpoint must still fail safely')
    })
})
