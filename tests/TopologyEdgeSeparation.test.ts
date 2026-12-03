import { expect } from 'chai'
import { topologyBadgeCollisionProbe, topologySeparateEdges } from '../src/TopologyEdgeSeparation'
import { topologyCurveControlPoints, topologyCurveTextHits, topologyRoundedOrthogonalPath } from '../src/TopologyLabelConnection'
import { TopologySmartRoutingScene } from '../src/TopologySmartRouting'

const relationship = (id: string, path: string, eligible = true) => ({
    id, path, eligible, badge: eligible, endpoints: new Set([id + '-source', id + '-target'])
})
const bridgeToVM = relationship('vm', 'M1040,1158 C680,1158 880,3054 1240,3054')
const bridgeToRouter = relationship('router', 'M1040,1158 C680,1158 880,2774 1240,2774')

describe('Adaptive topology edge separation', () => {
    const bypass = 'M0,0 C0,80 -70,160 -70,240 C-70,300 -70,360 -70,420 C-70,480 20,500 20,550'
        + ' C20,610 -70,640 -70,700 C-70,760 -70,820 -70,880 C-70,930 0,970 0,1000'

    it('removes a redundant return from a natural bypass and retains the final group ingress', () => {
        const edge = { ...relationship('long', bypass, false), simplify: true, ingress: 'target' as const }
        const label = { nodeID: 'header', left: -32, right: 55, top: 250, bottom: 375 }
        const route = topologySeparateEdges([edge], [], [label]).get(edge.id)!
        const before = topologyCurveControlPoints(bypass), after = topologyCurveControlPoints(route)
        expect(after.length).to.be.below(before.length)
        expect(after[0]).to.deep.equal(before[0])
        expect(after.slice(-4)).to.deep.equal(before.slice(-4))
        expect(topologyCurveTextHits(route, [label])).to.have.length(0)
        expect(after.filter(point => point.y > 400 && point.y < 700).every(point => point.x <= -40)).to.equal(true)
    })

    it('keeps the longer bypass where shortening would cross protected ink or a peer stroke', () => {
        const edge = { ...relationship('long', bypass, false), simplify: true, ingress: 'target' as const }
        const label = { nodeID: 'center-label', left: -110, right: 0, top: 523, bottom: 570 }
        const peer = relationship('peer', 'M-130,550 C-102,550 -72,550 -38,550', false)
        const route = topologySeparateEdges([edge, peer], [], [label]).get(edge.id) ?? bypass
        expect(topologyCurveTextHits(route, [label])).to.have.length(0)
        const clearOfPeer = topologySeparateEdges([edge, peer], [], []).get(edge.id) ?? bypass
        expect(topologyBadgeCollisionProbe(clearOfPeer)!(-70, 550, 8)).to.equal(false)
    })

    it('smoothly offsets independent multi-cubic curves while leaving both ports on the same anchors', () => {
        const base = 'M0,0 C0,100 0,230 0,330 C0,430 0,530 0,630'
        const peers = [relationship('first', base), relationship('second', base)].map(edge => ({ ...edge, curved: true }))
        const changes = topologySeparateEdges(peers, [])
        expect(changes.size).to.equal(1)
        const points = topologyCurveControlPoints([...changes.values()][0])
        expect(points[0]).to.deep.equal({ x: 0, y: 0 })
        expect(points[points.length - 1]).to.deep.equal({ x: 0, y: 630 })
        expect(points.some(p => Math.abs(p.x) >= 22)).to.equal(true)
        expect([...topologySeparateEdges(peers.slice().reverse(), [])]).to.deep.equal([...changes])
    })

    it('separates a long shared approach without changing collected endpoints or anchor tangents', () => {
        const originals = [bridgeToVM, bridgeToRouter]
        const changes = topologySeparateEdges(originals, [])
        expect(changes.size).to.equal(1)
        const edge = originals.find(e => changes.has(e.id))!
        const a = topologyCurveControlPoints(edge.path)
        const b = topologyCurveControlPoints(changes.get(edge.id)!)
        expect(b[0]).to.deep.equal(a[0])
        expect(b[b.length - 1]).to.deep.equal(a[3])
        expect(b[1].y).to.equal(a[1].y)
        expect(b[b.length - 2].y).to.equal(a[2].y)
        expect(edge.endpoints.size).to.equal(2)
        expect([...topologySeparateEdges(originals.slice().reverse(), [])]).to.deep.equal([...changes])
    })

    it('retains normal curves with a short crossing and leaves opaque path formats untouched', () => {
        const lines = [
            relationship('a', 'M0,0 C100,100 200,200 300,300'),
            relationship('b', 'M300,0 C200,100 100,200 0,300'),
            relationship('straight', 'M15,0 L15,450')
        ]
        expect(topologySeparateEdges(lines, []).size).to.equal(0)
    })

    it('separates an independent overlap inside a rounded orthogonal route without changing its corners', () => {
        const path = topologyRoundedOrthogonalPath([
            { x: -150, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 750 }, { x: 150, y: 750 }
        ], 18)
        const first = relationship('first', path)
        const other = relationship('other', 'M5,200 C5,300 5,450 5,550', false)
        const result = topologySeparateEdges([first, other], [])
        expect([...result.keys()]).to.deep.equal(['first'])
        const before = topologyCurveControlPoints(path), after = topologyCurveControlPoints(result.get('first')!)
        expect(after.slice(0, 7)).to.deep.equal(before.slice(0, 7))
        expect(after.slice(-7)).to.deep.equal(before.slice(-7))
        expect(after.some(p => Math.abs(p.x) >= 22 && p.y > 200 && p.y < 550)).to.equal(true)
    })

    it('falls back to the original when safe sides are unavailable', () => {
        const a = relationship('a', 'M0,0 C0,150 0,350 0,500')
        const b = relationship('b', a.path)
        const icon = (x: number) => ({ nodeID: String(x), left: x - 12, right: x + 12, top: 220, bottom: 278, radius: 12 })
        expect(topologySeparateEdges([a, b], [-42, -22, 22, 42].map(icon)).size).to.equal(0)
    })

    it('does not shift a closed scope with no editable edges', () => {
        expect(topologySeparateEdges([bridgeToVM, bridgeToRouter].map(e => ({ ...e, eligible: false })), []).size).to.equal(0)
    })

    it('reuses a world-coordinate decision and rechecks a changed scene route', () => {
        const scene = new TopologySmartRoutingScene({ nodes: [], labels: [], boundaries: [], references: [] })
        const original = scene.separateEdges([bridgeToVM, bridgeToRouter])
        expect(scene.separateEdges([{ ...bridgeToVM }, { ...bridgeToRouter }])).to.equal(original)
        expect(scene.separateEdges([bridgeToVM, { ...bridgeToRouter, path: 'M0,0 C0,10 0,90 0,100' }]).size).to.equal(0)
    })

    it('can separate coincident collected paths spanning different host lanes', () => {
        const a = relationship('host-a', 'M-250,0 C-150,0 150,500 250,500')
        const b = relationship('host-b', a.path)
        const lanes = [{ left: -350, right: -180, top: -80, bottom: 700 },
            { left: 180, right: 350, top: -80, bottom: 700 }]
        const routes = topologySeparateEdges([a, b], [], [], lanes)
        expect(routes.size).to.equal(1)
        const points = topologyCurveControlPoints([...routes.values()][0])
        expect(points[0]).to.deep.equal({ x: -250, y: 0 })
        expect(points[points.length - 1]).to.deep.equal({ x: 250, y: 500 })
    })

    it('reports obstacles near a number on the path at different scales', () => {
        const probe = topologyBadgeCollisionProbe('M0,0 C0,100 0,300 0,400')!
        expect(probe(20, 200, 12 / .36)).to.equal(true)
        expect(probe(20, 200, 12 / .75)).to.equal(false)
        expect(probe(20, 600, 12 / .17)).to.equal(false)
    })
})
