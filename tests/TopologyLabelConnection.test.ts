import { strict as assert } from 'assert'
import { topologyLabelBottomAnchor, topologyLabelConnection, topologyCurveSamples, topologyCurveTextHits, topologyLabelSafeCurve, TopologyTextBounds } from '../src/TopologyLabelConnection'
import { topologyFieldConnection } from '../src/TopologyFieldLayout'

const a = { id: 'actual-group', x: 0, y: 0, width: 160, height: 136, icon: true, iconRadius: 36, iconOffsetY: -26 }
const b = { ...a, id: 'actual-target', y: 500, width: 360, iconRadius: 35 }
const labels: TopologyTextBounds[] = [
    { nodeID: a.id, left: -170, right: 170, top: 12, bottom: 54 },
    { nodeID: a.id, left: -32, right: 32, top: 60, bottom: 95 },
    { nodeID: b.id, left: -80, right: 80, top: 512, bottom: 550 }
]
describe('Label-aware Bézier terminals', () => {
    it('keeps the exact incumbent cubic if it does not cross text', () => {
        assert.equal(topologyLabelConnection(a, b, []), topologyFieldConnection(a, b))
    })
    it('avoids the group name and count in either stored direction without moving nodes', () => {
        const before = JSON.stringify([a, b, labels])
        for (const [source, target] of [[a, b], [b, a]]) {
            assert.ok(topologyCurveTextHits(topologyFieldConnection(source, target), labels).length > 0)
            const curve = topologyLabelConnection(source, target, labels)
            assert.equal(topologyCurveTextHits(curve, labels).length, 0)
            assert.match(curve, /^M[^A-Za-z]+ C[^A-Za-z]+ C[^A-Za-z]+$/)
            const values = curve.match(/-?\d+(?:\.\d+)?/g)!.map(Number)
            assert.ok(Math.abs(Math.hypot(values[0] - source.x, values[1] - source.y - source.iconOffsetY) - source.iconRadius) < .0001)
            assert.ok(Math.abs(Math.hypot(values[values.length - 2] - target.x, values[values.length - 1] - target.y - target.iconOffsetY) - target.iconRadius) < .0001)
        }
        assert.equal(JSON.stringify([a, b, labels]), before)
    })
    it('clears an intervening same-layer name with top surface terminals', () => {
        const target = { ...b, x: 700, y: 0 }
        const text = [{ nodeID: 'third-object', left: 290, right: 410, top: -42, bottom: -12 }]
        const curve = topologyLabelConnection(a, target, text)
        assert.equal(topologyCurveTextHits(curve, text).length, 0)
        assert.ok(!/[HV]/.test(curve))
    })
})

describe('Label-safe rendered relationships', () => {
    const terminal = { id: a.id, x: 0, y: -26, radius: 36,
        label: { nodeID: a.id, left: -100, right: 100, top: 12, bottom: 95 } }

    it('uses the visible caption and count bottom in either stored direction', () => {
        for (const [path, source, target, pattern] of [
            ['M0,10 C0,160 70,280 90,400', terminal, undefined, /^M0,103 C/],
            ['M90,400 C70,280 0,160 0,10', undefined, terminal, / 0,103$/]
        ] as const) {
            const result = topologyLabelSafeCurve(path, source, target, 8)
            assert.match(result, pattern)
            assert.deepEqual(topologyCurveTextHits(result, [terminal.label]), [])
        }
        const withoutCount = { ...terminal, label: { ...terminal.label, bottom: 54 } }
        assert.match(topologyLabelSafeCurve('M0,10 C0,160 70,280 90,400', withoutCount, undefined, 8), /^M0,62 C/)
    })

    it('uses one bottom rule for a multiline node and a group count without adding space for a hidden label', () => {
        const hidden = { ...terminal, labelVisible: false }
        assert.equal(topologyLabelBottomAnchor(hidden, 8), 10)
        const source = { ...terminal, label: { ...terminal.label, bottom: 65 } }
        const group = { ...terminal, label: { ...terminal.label, bottom: 95 } }
        const path = 'M0,10 C0,170 0,250 0,400'
        for (const [node, y] of [[source, 73], [group, 103]] as const) {
            const points = topologyCurveSamples(topologyLabelSafeCurve(path, node, undefined, 8))
            assert.equal(points[0].y, y)
            assert.ok(points.every(point => point.x === 0), 'unobstructed vertical paths stay straight')
        }
    })

    it('preserves top and side ports that clear the caption', () => {
        for (const path of ['M0,-62 C0,-110 10,-160 10,-200', 'M36,-26 C80,-26 110,0 160,120']) {
            assert.equal(topologyLabelSafeCurve(path, terminal, undefined, 8), path)
        }
    })

    it('keeps an arrival from below under the caption even if the source is higher in the layout', () => {
        const target = { id: 'vlan', x: 11184, y: 1510, radius: 32,
            label: { nodeID: 'vlan', left: 11097.25, right: 11270.75, top: 1550.25, bottom: 1581.5 } }
        const path = 'M9616,1334 C9616,974 11184,1902 11184,1542'
        const route = topologyLabelSafeCurve(path, undefined, target, 16.66)
        const points = topologyCurveSamples(route)
        assert.deepEqual(points[points.length - 1], { x: 11184, y: 1598.16 })
        assert.deepEqual(topologyCurveTextHits(route, [target.label]), [])
    })

    it('preserves the incumbent route when only a third object crosses it', () => {
        const path = 'M1280,121 C1280,323 1280,301 1280,526'
        const intermediate = { nodeID: 'host', left: 1186, right: 1374, top: 354, bottom: 386 }
        assert.equal(topologyCurveTextHits(path, [intermediate]).length, 1)
        assert.equal(topologyLabelSafeCurve(path, undefined, undefined, 8), path)
    })

    it('changes only the bottom endpoint and its own handle in a multi-segment route', () => {
        const path = 'M0,10 C0,60 40,130 40,170 C40,200 90,280 90,400'
        assert.equal(topologyLabelSafeCurve(path, terminal, undefined, 5),
            'M0,100 C0,121.875 40,130 40,170 C40,200 90,280 90,400')
    })

    it('leaves enclosure boundary paths and horizontal connections as they were', () => {
        const horizontal = 'M36,-26 C80,-26 110,20 160,20'
        const enclosure = 'M2236,1856 C2236,2016 2236,2478 2236,2638'
        assert.equal(topologyLabelSafeCurve(horizontal, terminal, undefined, 8), horizontal)
        assert.equal(topologyLabelSafeCurve(enclosure, undefined, undefined, 8), enclosure)
    })

    it('uses the lower anchor for a side port that descends through its own caption', () => {
        const bridge = { id: 'bridge', x: 8668, y: 2798, radius: 35,
            label: { nodeID: 'bridge', left: 8558.75, right: 8777, top: 2855, bottom: 2886.25 } }
        const outward = 'M8703,2798 C9063,2798 5068,4675 5068,5035'
        const inward = 'M5068,5035 C5068,4675 9063,2798 8703,2798'
        assert.equal(topologyCurveTextHits(outward, [bridge.label]).length, 1)
        const start = topologyLabelSafeCurve(outward, bridge, undefined, 16.75)
        const end = topologyLabelSafeCurve(inward, undefined, bridge, 16.75)
        assert.match(start, /^M8668,2903 C8668,[\d.]+ 5068,4675 5068,5035$/)
        assert.match(end, /^M5068,5035 C5068,4675 8668,[\d.]+ 8668,2903$/)
        assert.deepEqual(topologyCurveTextHits(start, [bridge.label]), [])
        assert.deepEqual(topologyCurveTextHits(end, [bridge.label]), [])
    })
})
