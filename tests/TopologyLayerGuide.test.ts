import { strict as assert } from 'assert'
import { topologyLayerGuide, LayerGuideLayout, layerGuideCompactHeight, layerGuideTickRowHeight } from '../src/TopologyLayerGuide'

const verify = (layout: Map<number, LayerGuideLayout>, selected: number | null = null) => {
    const visible = [...layout.values()].filter(row => row.visible).sort((a, b) => a.y - b.y)
    visible.forEach((row, i) => {
        const previous = visible[i - 1]
        const height = (value: LayerGuideLayout) => value.compact ? layerGuideCompactHeight : value.expandedHeight
        if (previous) assert.ok(row.y - previous.y >= (height(row) + height(previous)) / 2,
            `overlapping layers ${previous.weight}/${row.weight}`)
    })
    const inView = [...layout.values()].filter(row => row.y >= 18 && row.y <= 982)
    assert.deepEqual(visible.reduce<number[]>((all, row) => all.concat(row.members), []).sort((a, b) => a - b), inView.map(row => row.weight).sort((a, b) => a - b))
    if (selected !== null && inView.some(row => row.weight === selected)) assert.equal(layout.get(selected)?.visible, true)
}

describe('Screen-space topology layer guide', () => {
    for (const layer of ['Kubernetes', 'Infrastructure']) {
        const count = layer === 'Kubernetes' ? 7 : 12
        for (const direction of [1, -1]) it(`${layer}: no overlap and unchanged lane centers from 10–100% (${direction > 0 ? 'in' : 'out'})`, () => {
            let previous = new Map<number, LayerGuideLayout>()
            const percentages = Array.from({ length: 91 }, (_, i) => direction > 0 ? i + 10 : 100 - i)
            for (const percent of percentages) {
                const items = Array.from({ length: count }, (_, i) => ({ weight: i, y: 50 + i * 260 * percent / 100, expandedHeight: i % 2 ? 82 : 99 }))
                const snapshot = JSON.stringify(items)
                for (const selected of [null, 0, 2, count - 1]) {
                    const layout = topologyLayerGuide(items, 1000, selected, previous)
                    verify(layout, selected)
                    for (const row of layout.values()) assert.equal(row.y, items.find(item => item.weight === row.weight)!.y)
                    assert.equal(JSON.stringify(items), snapshot)
                    previous = layout
                }
            }
        })
    }

    it('uses actual separation, rather than zoom or graph ordering', () => {
        const crowded = topologyLayerGuide([{ weight: 1, y: 100, expandedHeight: 82 }, { weight: 2, y: 140, expandedHeight: 82 }], 1000, null)
        assert.ok([...crowded.values()].every(row => row.compact))
        const sparse = topologyLayerGuide([{ weight: 2, y: 500, expandedHeight: 82 }, { weight: 1, y: 100, expandedHeight: 82 }], 1000, null)
        assert.ok([...sparse.values()].every(row => !row.compact))
    })
    it('uses one mode for mixed sparse and crowded lanes, and keeps it stable while panning', () => {
        const items = [{ weight: 1, y: 100, expandedHeight: 82 }, { weight: 2, y: 150, expandedHeight: 82 },
            { weight: 3, y: 400, expandedHeight: 82 }, { weight: 4, y: 650, expandedHeight: 82 }]
        const layout = topologyLayerGuide(items, 1000, null)
        assert.ok([...layout.values()].every(item => item.compact))
        const panned = topologyLayerGuide(items.map(item => ({ ...item, y: item.y - 200 })), 1000, null, layout)
        assert.ok([...panned.values()].every(item => item.compact))
        const spread = topologyLayerGuide(items.map((item, i) => ({ ...item, y: 100 + i * 200 })), 1000, null, panned)
        assert.ok([...spread.values()].every(item => !item.compact))
    })

    it('keeps the selected layer at its own center when icons cannot all fit, without losing tooltip members', () => {
        const rows = Array.from({ length: 12 }, (_, i) => ({ weight: i, y: 100 + i * 12, expandedHeight: 82 }))
        for (const selected of rows.map(row => row.weight)) {
            const layout = topologyLayerGuide(rows, 1000, selected)
            verify(layout, selected)
            assert.equal(layout.get(selected)?.y, rows[selected].y)
            assert.ok([...layout.values()].some(row => row.members.length > 1))
        }
    })

    it('prevents compact/full flicker around the boundary and restores full labels once space is sufficient', () => {
        const rows = (gap: number) => [{ weight: 1, y: 100, expandedHeight: 82 }, { weight: 2, y: 100 + gap, expandedHeight: 82 }]
        let layout = topologyLayerGuide(rows(81), 1000, null)
        for (const gap of [82, 85, 81, 90, 91]) {
            layout = topologyLayerGuide(rows(gap), 1000, null, layout)
            assert.equal(layout.get(1)?.compact, true)
        }
        layout = topologyLayerGuide(rows(92), 1000, null, layout)
        assert.equal(layout.get(1)?.compact, false)
    })

    it('does not let an offscreen selection hide visible layers during vertical panning', () => {
        const layout = topologyLayerGuide([{ weight: 1, y: -10, expandedHeight: 82 }, { weight: 2, y: 30, expandedHeight: 82 },
            { weight: 3, y: 70, expandedHeight: 82 }], 1000, 1)
        assert.equal(layout.get(1)?.visible, false)
        assert.equal(layout.get(2)?.visible, true)
        assert.equal(layout.get(3)?.visible, true)
        verify(layout)
    })

    it('keeps a single layer full-size and handles an empty layer without geometry', () => {
        assert.equal(topologyLayerGuide([{ weight: 1, y: 100, expandedHeight: 82 }], 1000, null).get(1)?.compact, false)
        assert.equal(topologyLayerGuide([], 1000, null).size, 0)
    })

    it('keeps all twelve tick labels at their own row centers at 24%', () => {
        const items = Array.from({ length: 12 }, (_, weight) => ({ weight, y: 30 + weight * 62, expandedHeight: 82 }))
        const layout = topologyLayerGuide(items, 960, 3, undefined, { ticks: true })
        assert.ok([...topologyLayerGuide(items, 960, 3).values()].every(row => row.compact))
        for (const item of items) {
            const row = layout.get(item.weight)!
            assert.equal(row.y, item.y)
            assert.ok(row.visible && !row.compact)
            assert.deepEqual(row.members, [item.weight])
        }
    })

    it('keeps a crowded selected tick at its projected center and skips rows behind recent objects', () => {
        const items = [
            { weight: 1, y: 24, expandedHeight: 82 },
            { weight: 2, y: 40, expandedHeight: 82 },
            { weight: 3, y: 40 + layerGuideTickRowHeight, expandedHeight: 82 },
            { weight: 4, y: 93, expandedHeight: 82 }
        ]
        const layout = topologyLayerGuide(items, 160, 2, undefined, { ticks: true, visibleBottom: 100 })
        assert.deepEqual([...layout.values()].filter(row => row.visible).map(row => row.weight), [2, 3])
        assert.equal(layout.get(2)?.y, 40)
        assert.deepEqual(layout.get(2)?.members, [1, 2])
        assert.ok([...layout.values()].every(row => !row.members.includes(4)))
    })

    it('keeps stacked icons aligned, with labels wherever there is room above recent objects', () => {
        const items = [20, 67, 106, 145, 210, 241].map((y, weight) => ({ weight, y, expandedHeight: 46 }))
        const layout = topologyLayerGuide(items, 300, 2, undefined, { stacked: true, visibleBottom: 229 })
        const visible = [...layout.values()].filter(row => row.visible)
        assert.deepEqual(visible.map(row => row.weight), [0, 1, 2, 3, 4])
        assert.deepEqual(visible.map(row => row.y), items.slice(0, 5).map(row => row.y))
        assert.deepEqual(visible.map(row => row.compact), [true, true, false, true, true])
    })

    it('keeps both names at their own centers when expanded Fit cannot fit stacked icons', () => {
        const items = [{ weight: 7090, y: 415, expandedHeight: 49 }, { weight: 7050, y: 443, expandedHeight: 49 }]
        const rows = topologyLayerGuide(items, 700, 7050, undefined, { stacked: true })
        for (const item of items) {
            const row = rows.get(item.weight)!
            assert.equal(row.visible, true)
            assert.equal(row.compact, true)
            assert.equal(row.y, item.y)
            assert.deepEqual(row.members, [item.weight])
        }
    })

    it('centers a tall expanded lane in its visible span when panning hides its center', () => {
        const item = { weight: 7080, y: 640, expandedHeight: 49, span: [310, 970] as [number, number] }
        const read = (y: number, span: [number, number]) =>
            topologyLayerGuide([{ ...item, y, span }], 520, 7080, undefined, { stacked: true, visibleBottom: 490 }).get(7080)!
        assert.equal(read(item.y, item.span).y, 400)
        assert.equal(read(item.y, item.span).visible, true)
        assert.equal(read(402, [100, 704]).y, 402)
        assert.equal(read(-110, [-470, 250]).y, 125)
        assert.equal(read(730, [505, 955]).visible, false)
    })
})
