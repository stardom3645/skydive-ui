import { strict as assert } from 'assert'
import { TopologyDerivedTerminal, topologyDerivedRoutes } from '../src/TopologyDerivedRouting'
import { topologyCurveSamples, topologyCurveTextHits } from '../src/TopologyLabelConnection'
import { topologyRouteInkHits } from '../src/TopologyNodeAvoidance'

const terminal = (id: string, x: number, y: number): TopologyDerivedTerminal => ({ id, x, y, radius: 30, bottom: y + 58 })
const icon = ({ id, x, y, radius }: TopologyDerivedTerminal) => ({
    nodeID: id, left: x - radius, right: x + radius, top: y - radius, bottom: y + radius, radius
})

describe('Infrastructure derived-edge routing', () => {
    it('keeps one below-caption source port and top-center target ports for a same-direction fan', () => {
        const source = terminal('owner', 0, 0)
        const targets = [terminal('right', 230, 240), terminal('middle', 0, 240), terminal('left', -230, 240)]
        const paths = topologyDerivedRoutes(source, targets, [source, ...targets].map(icon), [])
        assert.deepEqual([...paths.keys()], ['left', 'middle', 'right'])
        const samples = [...paths.values()].map(topologyCurveSamples)
        samples.forEach((points, i) => {
            assert.deepEqual(points[0], { x: 0, y: 58 })
            assert.deepEqual(points[points.length - 1], { x: (i - 1) * 230, y: 210 })
            assert(points.every((p, j) => j === 0 || p.y >= points[j - 1].y))
        })
        assert(samples[0][12].x < samples[1][12].x && samples[1][12].x < samples[2][12].x)
    })

    it('avoids a blocking icon and caption while retaining the shared anchor and distinct targets', () => {
        const source = terminal('owner', 0, 450), left = terminal('left', -140, 0), right = terminal('right', 100, 0)
        const blocker = icon(terminal('blocker', 0, 230))
        const caption = { nodeID: blocker.nodeID, left: -65, right: 65, top: 263, bottom: 297 }
        const peers = [left, right], icons = [icon(source), icon(left), icon(right), blocker]
        const paths = topologyDerivedRoutes(source, peers, icons, [caption])
        for (const path of paths.values()) {
            const points = topologyCurveSamples(path)
            assert.deepEqual(points[0], { x: 0, y: 420 })
            assert(!topologyRouteInkHits(points, blocker))
            assert.equal(topologyCurveTextHits(path, [caption]).length, 0)
            assert(points.every((p, j) => j === 0 || p.y <= points[j - 1].y + 1e-6))
        }
        assert.notEqual(paths.get('left'), paths.get('right'))
        assert.deepEqual(topologyDerivedRoutes(source, peers.reverse(), icons, [caption]), paths)
    })

    it('chooses a clear shared flank when the preferred anchor is immediately blocked', () => {
        const source = terminal('owner', 0, 300), targets = [terminal('a', -160, 0), terminal('b', 150, 0)]
        const blocker = { nodeID: 'header', left: -42, right: 42, top: 245, bottom: 275 }
        const paths = topologyDerivedRoutes(source, targets, [source, ...targets].map(icon), [blocker])
        const starts = [...paths.values()].map(path => {
            assert.equal(topologyCurveTextHits(path, [blocker]).length, 0)
            return topologyCurveSamples(path)[0]
        })
        assert.notDeepEqual(starts[0], { x: 0, y: 270 })
        assert.deepEqual(starts[0], starts[1])
    })
})
