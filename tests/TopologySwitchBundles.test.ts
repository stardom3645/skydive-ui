import { strict as assert } from 'assert'
import { topologyCollapsedFanoutEnabled, topologyCollapsedFanoutGeometry, topologyOpenNICCurves, topologySwitchBundleComparisonEnabled, topologySwitchBundleGeometry } from '../src/TopologySwitchBundles'

const frame = { left: 110, right: 800, top: 40, bottom: 376 }
const routes = [205, 380, 620].map((x, i) => ({ id: `port-${i}`, path: `M390,600 C390,470 ${x},470 ${x},330` }))
const numbers = (path: string) => path.match(/-?\d+(?:\.\d+)?/g)!.map(Number)

describe('Switch relationship presentation', () => {
    it('keeps the independent comparison behind its development URL flag', () => {
        assert.equal(topologySwitchBundleComparisonEnabled(true, '?topologyLayout=1'), false)
        assert.equal(topologySwitchBundleComparisonEnabled(false, '?topologyEdgeBundling=1'), false)
        assert.equal(topologySwitchBundleComparisonEnabled(true, '?topologyLayout=1&topologyEdgeBundling=1'), true)
    })

    it('starts at the existing NIC terminal, forks outside the group and retains every exact port terminal', () => {
        const plan = topologySwitchBundleGeometry(routes, frame, false)!
        const trunk = numbers(plan.trunk), fork = trunk.slice(-2)
        assert.deepEqual(trunk.slice(0, 2), [390, 600])
        assert.equal(fork[0], 380)
        assert.ok(fork[1] > frame.bottom && fork[1] < 600)
        assert.equal(trunk[4], fork[0], 'trunk and branches share the junction tangent')
        for (const route of routes) {
            const points = numbers(plan.branches.get(route.id)!)
            assert.deepEqual(points.slice(0, 2), fork)
            assert.equal(points[2], fork[0])
            assert.deepEqual(points.slice(-2), numbers(route.path).slice(-2))
            assert.ok(points[1] > points[3] && points[3] === points[5] && points[5] > points[7])
        }
        assert.equal(topologySwitchBundleGeometry(routes.slice().reverse(), frame, false)!.trunk, plan.trunk)
    })

    it('keeps the original port as the start for a switch-to-NIC relationship', () => {
        const reversed = routes.map(({ id, path }) => {
            const [sx, sy, ax, ay, bx, by, tx, ty] = numbers(path)
            return { id, path: `M${tx},${ty} C${bx},${by} ${ax},${ay} ${sx},${sy}` }
        })
        const plan = topologySwitchBundleGeometry(reversed, frame, true)!
        const trunk = numbers(plan.trunk), fork = trunk.slice(0, 2)
        assert.deepEqual(trunk.slice(-2), [390, 600])
        for (const route of reversed) {
            const points = numbers(plan.branches.get(route.id)!)
            assert.deepEqual(points.slice(0, 2), numbers(route.path).slice(0, 2))
            assert.deepEqual(points.slice(-2), fork)
        }
    })

    it('uses the near side for lateral links and keeps unsuitable curves separate', () => {
        const lateral = [100, 200, 300].map((y, i) => ({ id: `port-${i}`, path: `M-80,410 C20,410 20,${y} 200,${y}` }))
        const plan = topologySwitchBundleGeometry(lateral, frame, false)!
        const fork = numbers(plan.trunk).slice(-2)
        assert.ok(fork[0] > -80 && fork[0] < frame.left)
        assert.equal(fork[1], 200)
        assert.equal(topologySwitchBundleGeometry(routes.slice(1), frame, false), undefined)
        assert.equal(topologySwitchBundleGeometry(routes, { ...frame, bottom: 580 }, false), undefined)
        assert.equal(topologySwitchBundleGeometry([...lateral.slice(0, 2), routes[0]], frame, false), undefined)
    })

    it('aligns a long individual relation with a single monotone curve between its actual icon boundaries', () => {
        const edge = {
            id: 'port-nic', sourceID: 'port', targetID: 'nic',
            source: { id: 'port', x: 0, y: 0, radius: 10 }, target: { id: 'nic', x: 1000, y: 300, radius: 10 },
            path: 'M10,0 C500,0 500,300 990,300'
        }
        const original = JSON.stringify(edge)
        const result = topologyOpenNICCurves([edge], [edge], []).get(edge.id)!
        assert.ok(result && result !== edge.path)
        const p = numbers(result)
        assert.equal(Math.hypot(p[0] - edge.source.x, p[1] - edge.source.y), 10)
        assert.equal(Math.hypot(p[6] - edge.target.x, p[7] - edge.target.y), 10)
        assert.ok(p[0] <= p[2] && p[2] <= p[4] && p[4] <= p[6])
        assert.ok(p[1] <= p[3] && p[3] <= p[5] && p[5] <= p[7])
        assert.equal(JSON.stringify(edge), original)
    })

    it('keeps the existing individual curve when it is already straight', () => {
        const edge = {
            id: 'port-nic', sourceID: 'port', targetID: 'nic',
            source: { id: 'port', x: 0, y: 0, radius: 10 }, target: { id: 'nic', x: 0, y: 300, radius: 10 },
            path: 'M0,10 C0,150 0,150 0,290'
        }
        assert.equal(topologyOpenNICCurves([edge], [edge], []).size, 0)
    })
})

describe('Collapsed group fan-out', () => {
    const anchor = { x: 40, y: 80 }
    const routes = [
        { id: 'left', path: 'M0,40 C-140,40 -80,380 -200,380' },
        { id: 'right', path: 'M80,40 C220,40 330,110 330,250' }
    ]

    it('is opt-in and development-only', () => {
        assert.equal(topologyCollapsedFanoutEnabled(true, ''), false)
        assert.equal(topologyCollapsedFanoutEnabled(false, '?topologyCollapsedFanout=1'), false)
        assert.equal(topologyCollapsedFanoutEnabled(true, '?topologyCollapsedFanout=1'), true)
    })

    it('joins a short vertical stem smoothly to separate branches with the same receiving ports', () => {
        const plan = topologyCollapsedFanoutGeometry(anchor, routes, false, 150)
        const trunk = numbers(plan.trunk!)
        const fork = trunk.slice(-2)
        assert.deepEqual(trunk.slice(0, 2), [40, 80])
        assert.equal(fork[0], 40)
        assert.ok(fork[1] > 80 && fork[1] <= 155)
        for (const route of routes) {
            const branch = numbers(plan.branches.get(route.id)!)
            assert.deepEqual(branch.slice(0, 2), fork)
            assert.equal(branch[2], fork[0])
            assert.ok(branch[3] > fork[1])
            assert.deepEqual(branch.slice(-2), numbers(route.path).slice(-2))
        }
        assert.equal(topologyCollapsedFanoutGeometry(anchor, routes.slice().reverse(), false, 150).trunk, plan.trunk)
    })

    it('preserves SVG direction when the folded group is the actual target', () => {
        const reversed = routes.map(route => {
            const [sx, sy, ax, ay, bx, by, tx, ty] = numbers(route.path)
            return { id: route.id, path: `M${tx},${ty} C${bx},${by} ${ax},${ay} ${sx},${sy}` }
        })
        const plan = topologyCollapsedFanoutGeometry(anchor, reversed, true, 150)
        assert.deepEqual(numbers(plan.trunk!).slice(-2), [40, 80])
        for (const route of reversed) assert.deepEqual(numbers(plan.branches.get(route.id)!).slice(0, 2), numbers(route.path).slice(0, 2))
    })

    it('omits a stem in tight space or for one receiving port and skips upward or back-facing ports', () => {
        for (const [input, clearance] of [[routes, 10], [routes.slice(0, 1), 150]] as const) {
            const plan = topologyCollapsedFanoutGeometry(anchor, input, false, clearance)
            assert.equal(plan.trunk, undefined)
            assert.deepEqual(numbers(plan.branches.get('left')!).slice(0, 2), [40, 80])
        }
        assert.equal(topologyCollapsedFanoutGeometry(anchor, [
            { id: 'above', path: 'M0,40 C12,50 120,40 120,50' },
            { id: 'back-facing', path: 'M0,40 C12,50 120,270 120,250' }
        ], false, 150).branches.size, 0)
    })
})
