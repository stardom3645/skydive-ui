import { expect } from 'chai'
import { BundleEnd, topologyBundleBranches, topologyBundleBranchPath } from '../src/TopologyEdgeBundle'
import { topologyCurveControlPoints } from '../src/TopologyLabelConnection'

describe('expanded group boundary bundles', () => {
    const source: BundleEnd = { id: 'nic', region: { left: 0, right: 200, top: 0, bottom: 100, nodeIDs: new Set(['a', 'b']) } }
    const target: BundleEnd = { id: 'vm', region: { left: 0, right: 200, top: 220, bottom: 330, nodeIDs: new Set(['c', 'd']) } }
    const trunk = 'M100,100 C100,135 100,185 100,220'
    const originals = [
        { id: '1', sourceID: 'a', targetID: 'd' },
        { id: '2', sourceID: 'a', targetID: 'c' },
        { id: '3', sourceID: 'b', targetID: 'c' }
    ]

    it('shares each endpoint branch while keeping the real pairs distinct', () => {
        const branches = topologyBundleBranches(trunk, source, target, originals, true)!
        expect(branches.map(({ side, nodeID, originalIDs, port }) => [side, nodeID, originalIDs, port])).to.deep.equal([
            ['source', 'a', ['1', '2'], 'bottom'], ['source', 'b', ['3'], 'bottom'],
            ['target', 'c', ['2', '3'], 'top'], ['target', 'd', ['1'], 'top']
        ])
        expect(branches.filter(branch => branch.originalIDs.includes('3')).map(branch => branch.nodeID)).to.deep.equal(['b', 'c'])
    })

    it('joins each branch to the exact representative terminal in drawing direction', () => {
        const branches = topologyBundleBranches(trunk, source, target, originals, true)!
        const from = topologyCurveControlPoints(topologyBundleBranchPath(branches[0], { x: 15, y: 85 }))
        const to = topologyCurveControlPoints(topologyBundleBranchPath(branches[2], { x: 160, y: 260 }))
        expect([from[0], from[3], to[0], to[3]]).to.deep.equal([
            { x: 15, y: 85 }, { x: 100, y: 100 }, { x: 100, y: 220 }, { x: 160, y: 260 }
        ])
        expect(from[2].x).to.equal(from[3].x)
        expect(to[1].x).to.equal(to[0].x)
    })

    it('allows reversed storage ends only for undirected aggregates', () => {
        const reverse = { id: '2', sourceID: 'c', targetID: 'a' }
        const mixed = [originals[0], reverse, originals[2]]
        expect(topologyBundleBranches(trunk, source, target, mixed, false))
            .to.deep.equal(topologyBundleBranches(trunk, source, target, originals, false))
        expect(topologyBundleBranches(trunk, source, target, mixed, true)).to.equal(undefined)
    })

    it('supports a left or right join when only one endpoint is an enclosure', () => {
        const straight = 'M240,260 C225,260 210,260 200,260'
        const edges = [{ id: '1', sourceID: 'a', targetID: 'c' }, { id: '2', sourceID: 'a', targetID: 'd' }]
        const branches = topologyBundleBranches(straight, { id: 'a' }, target, edges, false)!
        expect(branches.map(branch => [branch.side, branch.nodeID, branch.port])).to.deep.equal([
            ['target', 'c', 'right'], ['target', 'd', 'right']
        ])
        expect(topologyCurveControlPoints(topologyBundleBranchPath(branches[0], { x: 120, y: 285 }))[0])
            .to.deep.equal({ x: 200, y: 260 })
    })

    it('preserves incumbent rendering if membership, cardinality or a boundary terminal cannot be verified', () => {
        const invalid = [{ id: '1', sourceID: 'a', targetID: 'd' }, { id: '2', sourceID: 'b', targetID: 'outside' }]
        expect(topologyBundleBranches(trunk, source, target, invalid, false)).to.equal(undefined)
        expect(topologyBundleBranches(trunk, source, target, [originals[0], originals[0]], true)).to.equal(undefined)
        expect(topologyBundleBranches(trunk, { id: 'a' }, { id: 'd' }, originals, false)).to.equal(undefined)
        expect(topologyBundleBranches(trunk.replace('M100,100', 'M100,70'), source, target, originals, true)).to.equal(undefined)
    })
})
