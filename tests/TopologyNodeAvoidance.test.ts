import { expect } from 'chai'
import { topologyAvoidNodeInk, topologyAvoidObjectInk, topologyNearestOriginalStroke, topologyNearestStrokeTies, TopologyRouteIcon } from '../src/TopologyNodeAvoidance'
import { topologyCurveSamples, topologyCurveTextHits, topologyRoundedOrthogonalPath } from '../src/TopologyLabelConnection'
import { TopologySmartRoutingScene } from '../src/TopologySmartRouting'

const circle = (nodeID: string, x: number, y: number, radius = 25): TopologyRouteIcon =>
    ({ nodeID, left: x - radius, right: x + radius, top: y - radius, bottom: y + radius, radius })
const straight = 'M0,0 C0,100 0,300 0,400'
const fromAndTo = new Set(['from', 'to'])

describe('Local relationship node avoidance', () => {
    it('preserves the incumbent SVG, including its formatting, for a near miss inside a broad bounds overlap', () => {
        const path = 'M-100,0 C-33.333333333,66.666666667 33.333333333,133.333333333 100,200'
        expect(topologyAvoidNodeInk(path, [circle('near-corner', 37, 100)], fromAndTo)).to.equal(path)
    })

    it('preserves endpoints, direction and unchanged segments around a round intermediate icon', () => {
        const path = topologyAvoidNodeInk(straight, [circle('middle', 0, 200)], fromAndTo)
        expect(path).not.to.equal(straight)
        const points = topologyCurveSamples(path)
        expect(points[0]).to.deep.equal({ x: 0, y: 0 })
        expect(points[points.length - 1]).to.deep.equal({ x: 0, y: 400 })
        expect(points.every((p, i) => !i || p.y >= points[i - 1].y)).to.equal(true)
        expect(points.every(p => Math.hypot(p.x, p.y - 200) > 25)).to.equal(true)
        expect(points.filter(p => p.y < 95 || p.y > 305).every(p => p.x === 0)).to.equal(true)
    })

    it('uses one side for two successive icons, and favors the unblocked corridor', () => {
        const icons = [circle('upper', 0, 145), circle('lower', 0, 224), circle('neighbor', -35, 185)]
        const path = topologyAvoidNodeInk(straight, icons, fromAndTo)
        const points = topologyCurveSamples(path)
        expect(path).not.to.equal(straight)
        expect(points.filter(p => p.y >= 145 && p.y <= 224).every(p => p.x >= 30)).to.equal(true)
        expect(points.every(p => Math.hypot(p.x, p.y - 145) > 25 && Math.hypot(p.x, p.y - 224) > 25)).to.equal(true)
    })

    it('keeps the corridor continuous over the measured CCVM and vNIC row spacing', () => {
        const path = 'M0,0 C0,150 0,450 0,600'
        const icons = [circle('vm', 0, 176, 44), circle('interface', 0, 424, 44)]
        const points = topologyCurveSamples(topologyAvoidNodeInk(path, icons, fromAndTo))
        expect(points.filter(p => p.y > 176 && p.y < 424).every(p => Math.abs(p.x) >= 49)).to.equal(true)
    })

    it('reuses a relation only with the same projected path and verified endpoints', () => {
        const routeIcons = [circle('intermediate', 0, 200)]
        const scene = new TopologySmartRoutingScene({ nodes: [], labels: [], references: [], boundaries: [], routeIcons })
        const state = {}
        const bypass = scene.avoidNodeInk(straight, fromAndTo, state)
        expect(bypass).not.to.equal(straight)
        expect(scene.avoidNodeInk(straight, new Set([...fromAndTo, 'intermediate']), state)).to.equal(straight)
        const side = 'M100,0 C100,100 100,300 100,400'
        expect(scene.avoidNodeInk(side, fromAndTo, state)).to.equal(side)
        expect(scene.avoidNodeInk(straight, fromAndTo, state)).to.equal(bypass)
    })

    it('preserves genuine projected and collected endpoints and ignores standalone labels', () => {
        const ids = new Set([...fromAndTo, 'original-member'])
        const path = topologyAvoidNodeInk(straight, [circle('original-member', 0, 160)], ids,
            [{ nodeID: 'label-only', left: -60, right: 60, top: 200, bottom: 230 }])
        expect(path).to.equal(straight)
    })

    it('locally repairs a caption and status hit across existing cubic joins', () => {
        const path = 'M0,0 C0,60 0,120 0,180 C0,260 0,320 0,400'
        const captions = [
            { nodeID: 'upper', left: -50, right: 18, top: 167, bottom: 189 },
            { nodeID: 'lower', left: -12, right: 16, top: 211, bottom: 230 }
        ]
        const icons = [circle('upper', -34, 137, 20), circle('lower', -28, 240, 16)]
        const repaired = topologyAvoidObjectInk(path, icons, fromAndTo, captions)
        expect(topologyCurveTextHits(repaired, captions)).to.deep.equal([])
        const points = topologyCurveSamples(repaired)
        expect(points[0]).to.deep.equal({ x: 0, y: 0 })
        expect(points[points.length - 1]).to.deep.equal({ x: 0, y: 400 })
        expect(points.filter(p => p.y > 167 && p.y < 230).every(p => Math.abs(p.x - 25) < .001)).to.equal(true)
    })

    it('compacts an aligned representative bypass while clearing the wider object name', () => {
        const path = topologyRoundedOrthogonalPath([{ x: 0, y: 0 }, { x: 0, y: 80 }, { x: -172, y: 80 },
            { x: -172, y: 530 }, { x: 0, y: 530 }, { x: 0, y: 600 }], 18)
        const captions = [
            { nodeID: 'vm', left: -35, right: 34, top: 198, bottom: 223 },
            { nodeID: 'router', left: -82, right: 88, top: 414, bottom: 446 }
        ]
        const icons = [circle('vm', 0, 160), circle('router', 0, 380)]
        expect(topologyAvoidObjectInk(path, icons, fromAndTo, captions)).to.equal(path)
        const repaired = topologyAvoidObjectInk(path, icons, fromAndTo, captions, [], true)
        expect(topologyCurveTextHits(repaired, captions)).to.deep.equal([])
        expect(Math.max(...topologyCurveSamples(repaired).map(p => Math.abs(p.x)))).to.be.within(89, 95)
    })

    it('uses the folded group face and ignores its rounded corner outside the fill', () => {
        const tile = { nodeID: 'folded', left: -36, right: 36, top: 164, bottom: 236, radius: 14 }
        const path = topologyAvoidNodeInk(straight, [tile], fromAndTo)
        expect(path).not.to.equal(straight)
        expect(topologyCurveSamples(path).filter(p => p.y > 178 && p.y < 222).every(p => Math.abs(p.x) >= 36)).to.equal(true)
        const corner = 'M-80,210 C-64,194 -48,178 -32,162'
        expect(topologyAvoidNodeInk(corner, [tile], fromAndTo)).to.equal(corner)
    })

    it('keeps the original in a narrow blocked corridor and when no local shape can fit', () => {
        const icons = [circle('middle', 0, 200), circle('left', -47, 200), circle('right', 47, 200)]
        expect(topologyAvoidNodeInk(straight, icons, fromAndTo)).to.equal(straight)
        expect(topologyAvoidNodeInk(straight, [circle('too-close', 0, 20)], fromAndTo)).to.equal(straight)
    })

    it('resolves nearby distinct originals and treats exact or near ties as ambiguous', () => {
        const right = 'M10,0 C10,100 10,300 10,400'
        const candidates = [{ edge: 'left', path: straight }, { edge: 'right', path: right }]
        expect(topologyNearestOriginalStroke({ x: 9, y: 180 }, candidates, 2)).to.equal('right')
        expect(topologyNearestOriginalStroke({ x: 4.8, y: 180 }, candidates, 2)).to.equal(undefined)
        expect(topologyNearestOriginalStroke({ x: 0, y: 180 }, [...candidates, { edge: 'coincident', path: straight }], 2)).to.equal(undefined)
        expect(topologyNearestStrokeTies({ x: 0, y: 180 }, [...candidates, { edge: 'coincident', path: straight }], 2))
            .to.deep.equal(['left', 'coincident'])
    })
})
