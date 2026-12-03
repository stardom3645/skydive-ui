import { expect } from 'chai'
import { BundleBranch, topologyBundleBranches } from '../src/TopologyEdgeBundle'
import { FanoutMember, FanoutScope, topologyFanoutJunctions, topologyFanoutPadding,
    topologyMoveFanoutJunctions, topologyDirectionalBranch, topologyFanoutTrunk, topologySharedFanout } from '../src/TopologyEdgeFanout'
import { FieldLayoutNode, topologyFieldGrid, topologyFieldLayout } from '../src/TopologyFieldLayout'
import { topologyCurveControlPoints, topologyCurveSamples, topologyCurveTextHits } from '../src/TopologyLabelConnection'
import { topologyRouteInkHits } from '../src/TopologyNodeAvoidance'
import { topologyTokens } from '../src/design-system/TopologyTokens'

describe('Adaptive group fan-out', () => {
    const node = (id: string, weight: number, parentID?: string, container = false): FieldLayoutNode => ({
        id, parentID, container, expanded: container, width: 118, height: container ? 56 : 112,
        type: 'bridge', weight, port: { width: 70, height: 70, offsetY: -26 }, label: { width: 90, height: 36 }
    })
    const nodes = [node('a', 1, undefined, true), node('a1', 1, 'a'), node('a2', 1, 'a'),
        node('b', 2, undefined, true), node('b1', 2, 'b'), node('b2', 2, 'b'),
        node('child', 2, 'b', true), node('b3', 2, 'child'),
        node('c', 3, undefined, true), node('c1', 3, 'c'), node('c2', 3, 'c')]
    const scope = (source: string, target: string, from: string[], to: string[]): FanoutScope => ({
        source, target, directed: false, originals: from.map((sourceID, i) => ({ id: `${source}-${i}`, sourceID, targetID: to[i] }))
    })
    const first = scope('a', 'b', ['a1', 'a2'], ['b1', 'b3'])
    const second = scope('b', 'c', ['b2', 'b3'], ['c2', 'c1'])

    it('reserves only the used faces and keeps a nested frame in its parent slot', () => {
        const base = topologyFieldLayout(nodes, 'infrastructure')
        const layout = topologyFieldLayout(nodes, 'infrastructure', 4000, 1.6, [], {
            fanoutPadding: plan => topologyFanoutPadding(plan, nodes, [first, second, first])
        })
        const a = layout.fanoutPadding!.get('a')!, b = layout.fanoutPadding!.get('b')!, c = layout.fanoutPadding!.get('c')
        expect([a.top, c?.bottom ?? 0]).to.deep.equal([0, 0])
        expect([a.bottom, b.top, b.bottom].every(value => value > 0 && value <= 108)).to.equal(true)
        // The two-member receiving group can reuse its default top runway.
        expect(c?.top ?? 0).to.equal(0)
        expect(layout.fanoutPadding!.has('child')).to.equal(false)
        expect([...layout.positions].map(([id, point]) => [id, point.x])).to.deep.equal([...base.positions].map(([id, point]) => [id, point.x]))
        const offset = (plan: typeof layout, member: string, parent: string) => plan.positions.get(member)!.y - plan.positions.get(parent)!.y
        expect(offset(layout, 'child', 'b') - offset(base, 'child', 'b')).to.equal(b.top)
        expect(offset(layout, 'b3', 'child')).to.equal(offset(base, 'b3', 'child'))
        expect(layout.regions.get('b')!.bottom).to.be.below(layout.regions.get('c')!.top)
        expect(topologyFieldLayout(nodes, 'infrastructure')).to.deep.equal(base)
    })

    it('skips unverified membership, one visible branch, and unrelated groups', () => {
        const base = topologyFieldLayout(nodes, 'infrastructure')
        const invalid = scope('a', 'b', ['a1', 'a2'], ['b1', 'c1'])
        const single = scope('a', 'b', ['a1', 'a1'], ['b1', 'b1'])
        expect(topologyFanoutPadding(base, nodes, [invalid, single]).size).to.equal(0)
    })

    it('uses the existing group spacing and routing budget for the obstructed row', () => {
        const members = Array.from({ length: 6 }, (_, i) => ({
            ...node(`member-${i}`, 2, 'b'), width: 320, label: { width: 258, height: 65 }
        }))
        const layoutNodes = [nodes[0], nodes[1], nodes[2], nodes[3], ...members, ...nodes.slice(-3)]
        const scoped = scope('a', 'b', ['a1', 'a2'], ['member-3', 'member-4'])
        const layout = (corridors: boolean) => topologyFieldLayout(layoutNodes, 'infrastructure', 4000, 1.6, [], {
            fanoutPadding: plan => topologyFanoutPadding(plan, layoutNodes, [{ ...scoped, corridors }])
        })
        const base = layout(false), next = layout(true)
        const space = next.fanoutPadding!.get('b')!.beforeMembers!
        expect([...space.keys()]).to.deep.equal(['member-3', 'member-4'])
        expect(next.positions.get('member-0')).to.deep.equal(base.positions.get('member-0'))
        const shifts = members.slice(3).map(member => next.positions.get(member.id)!.y - base.positions.get(member.id)!.y)
        const nominal = topologyFieldGrid(members, 4000, 3).positions[3].y
        const pitch = next.positions.get('member-3')!.y - next.positions.get('member-0')!.y
        expect(pitch).to.equal(nominal + topologyTokens.fieldEdge.memberRowReserveLimit)
        expect(shifts.every(shift => shift === shifts[0] && shift > 0 && shift <= Math.max(...space.values()))).to.equal(true)
        expect(next.regions.get('c')!.bottom - next.regions.get('c')!.top)
            .to.equal(base.regions.get('c')!.bottom - base.regions.get('c')!.top)
    })

    const branch: BundleBranch = { nodeID: 'b1', side: 'target', join: { x: 100, y: 240 }, port: 'top', originalIDs: ['one'] }
    const upper = { bounds: { left: 0, right: 600, top: 0, bottom: 140 },
        branch: { ...branch, port: 'bottom' as const, side: 'source' as const },
        targets: [{ x: 330, y: 90 }, { x: 410, y: 100 }] }
    const lower = { bounds: { left: 0, right: 600, top: 240, bottom: 600 }, branch,
        targets: [{ x: 350, y: 400 }, { x: 450, y: 550 }] }
    const trunk = 'M100,140 C100,175 100,205 100,240'
    const clear = { icons: [], labels: [] }

    it('jointly aligns the trunk to real endpoint distribution and avoids an occupied junction', () => {
        const occupied = { source: [370], target: [400] }
        const join = topologyFanoutJunctions(trunk, upper, lower, clear, new Set(), occupied)!
        expect(join.sourceX).to.be.above(290)
        expect(Math.abs(400 - join.targetX)).to.be.below(150)
        expect(Math.abs(400 - join.targetX)).to.be.above(56)
        expect(Math.abs(join.sourceX - join.targetX)).to.be.below(100)
        expect(topologyFanoutJunctions(trunk, upper, lower, clear, new Set(), occupied)).to.deep.equal(join)
        const moved = topologyCurveControlPoints(topologyMoveFanoutJunctions(trunk, join.sourceX, join.targetX))
        expect(moved[0].x).to.equal(moved[1].x)
        expect(moved[2].x).to.equal(moved[3].x)
        expect([moved[0].y, moved[3].y]).to.deep.equal([140, 240])
    })

    it('keeps the previous trunk if alternatives would cross an unrelated icon', () => {
        const blocker = { nodeID: 'other', left: 135, right: 594, top: 150, bottom: 235, radius: 8 }
        const ink = { icons: [blocker], labels: [] }
        const join = topologyFanoutJunctions(trunk, upper, lower, ink, new Set(), { source: [], target: [] })!
        const path = topologyMoveFanoutJunctions(trunk, join.sourceX, join.targetX)
        expect(topologyRouteInkHits(topologyCurveSamples(path), blocker)).to.equal(false)
    })

    for (const direction of [-1, 1]) for (const side of ['source', 'target'] as const) {
        it(`uses the inward side anchor for column ${direction} on the ${side} branch`, () => {
            const bottom = side === 'source', sign = bottom ? -1 : 1
            const member = { x: 300 + direction * 200, y: sign * 440, radius: 28 }
            const join = { x: 300, y: 0 }
            const arm = { ...branch, side, port: bottom ? 'bottom' as const : 'top' as const, join }
            const terminal = { x: member.x, y: member.y - sign * 32 }
            const wall = { nodeID: 'label', left: member.x - 75, right: member.x + 75,
                top: sign * 210 - 35, bottom: sign * 210 + 35 }
            const route = topologyDirectionalBranch(arm, terminal, member, { left: 0, right: 600, top: -600, bottom: 600 }, [wall])!
            const points = topologyCurveControlPoints(route)
            if (bottom) points.reverse()
            expect(points[0]).to.deep.equal(join)
            expect(points[points.length - 1]).to.deep.equal({ x: member.x - direction * 28, y: member.y })
            expect(points[points.length - 2].y).to.equal(member.y)
            expect(topologyCurveTextHits(route, [wall])).to.deep.equal([])
            expect(arm.originalIDs).to.deep.equal(['one'])
        })
    }

    const segments = (path: string) => {
        const points = topologyCurveControlPoints(path)
        return points.filter((_, index) => index % 3 === 0 && index < points.length - 1)
            .map((_, index) => points.slice(index * 3, index * 3 + 4))
    }

    const member = (id: string, x: number, y: number): FanoutMember => ({
        branch: { ...branch, nodeID: id, originalIDs: [`edge-${id}`], join: { x: 400, y: 0 } },
        icon: { x, y, radius: 32 }, terminal: { x, y: y - 32 }
    })
    const groupFrame = { left: 0, right: 800, top: 0, bottom: 720 }

    it('shares both faces of a many-to-many summary without inventing endpoint pairs', () => {
        const upper = { id: 'upper', region: { ...groupFrame, top: -720, bottom: 0, nodeIDs: new Set(['a', 'b']) } }
        const lower = { id: 'lower', region: { ...groupFrame, top: 220, bottom: 940, nodeIDs: new Set(['c', 'd']) } }
        const originals = [
            { id: 'ac', sourceID: 'a', targetID: 'c' },
            { id: 'bc', sourceID: 'b', targetID: 'c' },
            { id: 'bd', sourceID: 'b', targetID: 'd' }
        ]
        const path = 'M400,0 C400,73 400,147 400,220'
        const branches = topologyBundleBranches(path, upper, lower, originals, true)!
        const expected = new Map([['a', ['ac']], ['b', ['bc', 'bd']], ['c', ['ac', 'bc']], ['d', ['bd']]])
        for (const [side, frame] of [['source', upper.region], ['target', lower.region]] as const) {
            const y = side === 'source' ? -238 : 458
            const rows = branches.filter(branch => branch.side === side).map((branch, i) => {
                const row = member(branch.nodeID, [170, 620][i], y)
                return { ...row, branch, terminal: { ...row.terminal, y: y + (side === 'source' ? 32 : -32) } }
            })
            const strokes = topologySharedFanout(rows, frame, [], [170, 620])!
            expect(strokes.find(stroke => stroke.key === 'feed')?.originalIDs.slice().sort()).to.deep.equal(['ac', 'bc', 'bd'])
            const levels = new Set(strokes.filter(stroke => stroke.key.startsWith('horizontal')).map(stroke => segments(stroke.path)[0][0].y))
            expect(levels.size).to.equal(1)
            for (const stroke of strokes.filter(stroke => stroke.member)) {
                expect(stroke.originalIDs).to.deep.equal(expected.get(stroke.member!.branch.nodeID))
                const parts = segments(stroke.path)
                const endpointPart = side === 'source' ? parts[0][0] : parts[parts.length - 1][3]
                const { icon } = stroke.member!
                expect(endpointPart).to.deep.equal({ x: icon.x + Math.sign(395 - icon.x) * icon.radius, y: icon.y })
            }
        }
        const reversed = [{ id: 'ac', sourceID: 'c', targetID: 'a' }, ...originals.slice(1)]
        expect(topologyBundleBranches(path, upper, lower, reversed, true)).to.equal(undefined)
        expect(topologyBundleBranches(path, upper, lower, reversed, false)).to.deep.equal(branches)
        const outside = [{ id: 'ac', sourceID: 'unrelated', targetID: 'c' }, ...originals.slice(1)]
        expect(topologyBundleBranches(path, upper, lower, outside, false)).to.equal(undefined)
    })

    it('draws one horizontal trunk for a single row and emits only collected endpoints', () => {
        const rows = [member('a', 160, 238), member('b', 520, 238), member('c', 680, 238)]
        const plan = topologySharedFanout(rows, groupFrame, [], [160, 320, 520, 680])!
        const horizontal = plan.filter(stroke => stroke.key.startsWith('horizontal'))
        expect(new Set(horizontal.map(stroke => segments(stroke.path)[0][0].y)).size).to.equal(1)
        expect(plan.filter(stroke => stroke.member).map(stroke => stroke.key).sort()).to.deep.equal(['a', 'b', 'c'])
        expect(plan.find(stroke => stroke.key === 'feed')!.originalIDs).to.deep.equal(['edge-a', 'edge-b', 'edge-c'])
        const right = horizontal.filter(stroke => stroke.key.startsWith('horizontal-1'))
        expect(right.map(stroke => stroke.originalIDs)).to.deep.equal([['edge-b', 'edge-c']])
    })

    for (const side of ['source', 'target'] as const) {
        it(`shares adjacent columns and feeds only their original IDs on the ${side} face`, () => {
            const columns = [110, 270, 430, 590, 750], sign = side === 'source' ? -1 : 1
            const frame = { left: 0, right: 900, top: sign < 0 ? -720 : 0, bottom: sign < 0 ? 0 : 720 }
            const rows = ([] as FanoutMember[]).concat(...[260, 470].map((y, level) => columns.map((x, col) => {
                const row = member(`${level}-${col}`, x, y * sign)
                return { ...row, branch: { ...row.branch, side, port: sign === -1 ? 'bottom' as const : 'top' as const },
                    terminal: { x, y: row.icon.y - sign * row.icon.radius } }
            })))
            const obstacles = rows.map(({ branch, icon }) => ({ nodeID: branch.nodeID,
                left: icon.x - 51, right: icon.x + 51, top: icon.y - 36, bottom: icon.y + 57 }))
            const strokes = topologySharedFanout(rows, frame, obstacles, columns)!
            const paths = strokes.filter(stroke => stroke.key !== 'feed').map(stroke => segments(stroke.path))
            const axes = new Set(([] as ReturnType<typeof segments>).concat(...paths)
                .filter(part => part.every(point => point.x === part[0].x) && Math.abs(part[3].y - part[0].y) > 28)
                .map(part => part[0].x))
            expect([...axes].sort((a, b) => a - b)).to.deep.equal([190, 510, 670])
            const firstPair = strokes.find(stroke => stroke.key === 'column-0-0')!
            expect(firstPair.originalIDs.slice().sort()).to.deep.equal(['edge-0-0', 'edge-0-1', 'edge-1-0', 'edge-1-1'])
            for (const stroke of strokes) expect(topologyCurveTextHits(stroke.path,
                obstacles.filter(box => box.nodeID !== stroke.member?.branch.nodeID))).to.deep.equal([])
            for (const row of rows) {
                const route = strokes.filter(s => s.originalIDs.includes(row.branch.originalIDs[0])).map(s => {
                    const points = topologyCurveControlPoints(s.path)
                    return sign < 0 ? points.reverse() : points
                })
                let end = row.branch.join
                while (route.length) {
                    const next = route.findIndex(points => points[0].x === end.x && points[0].y === end.y)
                    expect(next).to.be.at.least(0)
                    const [points] = route.splice(next, 1)
                    end = points[points.length - 1]
                }
                expect(end.y).to.equal(row.icon.y)
                expect(Math.abs(end.x - row.icon.x)).to.equal(row.icon.radius)
            }
        })
    }

    it('shares a column rail across rows while preserving each original ID and endpoint', () => {
        const rows = [member('a', 155, 240), member('b', 155, 455), member('c', 640, 240)]
        const ink = rows.map(({ branch: row, icon }) => ({ nodeID: row.nodeID,
            left: icon.x - 60, right: icon.x + 60, top: icon.y - 40, bottom: icon.y + 64 }))
        const plan = topologySharedFanout(rows, groupFrame, ink, [155, 400, 640])!
        const rails = plan.filter(stroke => stroke.key.startsWith('column-'))
        expect(rails.map(stroke => stroke.originalIDs)).to.deep.equal([['edge-a', 'edge-b']])
        expect(plan.filter(stroke => stroke.member).map(stroke => stroke.originalIDs[0]).sort())
            .to.deep.equal(['edge-a', 'edge-b', 'edge-c'])
        for (const stroke of plan) expect(topologyCurveTextHits(stroke.path,
            ink.filter(box => box.nodeID !== stroke.member?.branch.nodeID))).to.deep.equal([])
        for (const row of rows) {
            const route = plan.filter(stroke => stroke.originalIDs.includes(row.branch.originalIDs[0]))
                .map(stroke => topologyCurveControlPoints(stroke.path))
            let end = row.branch.join
            while (route.length) {
                const next = route.findIndex(points => points[0].x === end.x && points[0].y === end.y)
                expect(next).to.be.at.least(0)
                const [points] = route.splice(next, 1)
                end = points[points.length - 1]
            }
            expect(end.y).to.equal(row.icon.x === 155 ? row.icon.y : row.terminal.y)
        }
        const blocked = { nodeID: 'header', left: 0, right: 800, top: 82, bottom: 232 }
        expect(topologySharedFanout(rows, groupFrame, [...ink, blocked], [155, 400, 640])).to.equal(undefined)
    })

    it('uses straight runs with round tangent-continuous corners', () => {
        const icon = { x: branch.join.x + 170, y: 530, radius: 28 }
        const terminal = { x: icon.x, y: icon.y - icon.radius }
        const parts = segments(topologyDirectionalBranch(branch, terminal, icon, lower.bounds, [])!)
        expect(parts).to.have.length(5)
        for (const [index, [a, b, c, d]] of parts.entries()) {
            if (a.x !== d.x && a.y !== d.y) {
                expect(Math.max(Math.abs(d.x - a.x), Math.abs(d.y - a.y))).to.be.at.most(18)
            }
            if (index === parts.length - 1) continue
            const next = parts[index + 1][1]
            const u = { x: d.x - c.x, y: d.y - c.y }, v = { x: next.x - d.x, y: next.y - d.y }
            expect(u.x * v.y - u.y * v.x).to.be.closeTo(0, .0001)
            expect(u.x * v.x + u.y * v.y).to.be.greaterThan(0)
        }
        expect(parts[0][0]).to.deep.equal(branch.join)
        expect(parts[4][3]).to.deep.equal(terminal)
    })

    it('assigns an outer column an earlier track even when only its path passes the header', () => {
        const arm = { ...branch, join: { x: 630, y: 200 } }
        const frame = { left: 0, right: 960, top: 200, bottom: 560 }
        const track = (x: number) => {
            const path = topologyDirectionalBranch(arm, { x, y: 424 }, { x, y: 456, radius: 32 },
                frame, [], [160, 480, 630])!
            return segments(path).find(([a, , , d]) => a.y === d.y && Math.abs(d.x - a.x) > 36)![0].y
        }
        expect(track(160)).to.be.at.least(frame.top + 96)
        expect(track(480) - track(160)).to.equal(18)
    })

    it('straightens a long trunk from a side anchor without moving either endpoint', () => {
        const path = 'M72,42 C-288,42 72,456 72,620'
        const next = topologyFanoutTrunk(path, clear, new Set())
        const parts = segments(next)
        const last = parts[parts.length - 1]
        expect(next).not.to.equal(path)
        expect(parts[0][0]).to.deep.equal({ x: 72, y: 42 })
        expect(parts[0][1].x).to.be.below(72)
        expect(parts[0][1].y).to.equal(42)
        expect(last[3]).to.deep.equal({ x: 72, y: 620 })
        expect(last[2].x).to.equal(72)
        expect(parts.some(([a, , , d]) => a.x === d.x && d.y - a.y > 300)).to.equal(true)
    })

    it('keeps both side anchors of an intergroup trunk and clears a status badge', () => {
        const path = 'M0,0 C270,0 670,220 940,220'
        const badge = { nodeID: 'badge', left: 450, right: 490, top: 99, bottom: 135 }
        const next = topologyFanoutTrunk(path, { ...clear, branchLabels: [badge] }, new Set())
        const parts = segments(next)
        const last = parts[parts.length - 1]
        expect(next).not.to.equal(path)
        expect(parts[0][0]).to.deep.equal({ x: 0, y: 0 })
        expect(parts[0][1].y).to.equal(0)
        expect(last[3]).to.deep.equal({ x: 940, y: 220 })
        expect(last[2].y).to.equal(220)
        expect(topologyCurveTextHits(next, [badge])).to.deep.equal([])
    })

    for (const columns of [5, 6]) for (const lastRow of [1, 2, columns]) {
        it(`uses the adjoining slot in a ${columns}-column group with ${lastRow} final members`, () => {
            const grid = topologyFieldGrid(Array.from({ length: columns * 2 + lastRow }, () => ({ width: 200, height: 120 })), 4000, columns)
            for (const direction of [1, -1]) {
                const nodes = grid.positions.map(({ x, y }, i) => ({ nodeID: String(i),
                    x: direction === 1 ? x + 100 : grid.width - x - 100, y: y + 60 }))
                const columnsAt = nodes.map(node => node.x)
                const boxes = nodes.map(({ nodeID, x, y }) => ({ nodeID, left: x - 40, right: x + 40, top: y - 30, bottom: y + 30 }))
                const frame = { left: 0, right: grid.width, top: -90, bottom: grid.height + 70 }
                const join = { x: grid.width / 2, y: frame.bottom }
                const side = { ...branch, side: 'source' as const, port: 'bottom' as const, join }
                for (const member of [nodes[0], nodes[columns * 2]]) {
                    const terminal = { x: member.x, y: member.y + 40 }
                    const path = topologyDirectionalBranch({ ...side, nodeID: member.nodeID }, terminal,
                        { ...member, radius: 30 }, frame, boxes, columnsAt)!
                    const points = topologyCurveControlPoints(path).reverse()
                    const end = points[points.length - 1]
                    if (member === nodes[0]) {
                        const lane = (nodes[0].x + nodes[1].x) / 2
                        expect(segments(path).some(part => part.every(point => point.x === lane))).to.equal(true)
                        expect(end.x).to.equal(member.x + direction * 30)
                    } else {
                        expect(end.x).to.equal(member.x)
                        expect(end.y).to.equal(terminal.y)
                    }
                    expect(topologyCurveTextHits(path, boxes.filter(box => box.nodeID !== member.nodeID))).to.deep.equal([])
                }
            }
        })
    }

    it('takes the direct anchor through a clear central column', () => {
        const icon = { x: branch.join.x, y: 410, radius: 28 }
        const terminal = { x: icon.x, y: icon.y - icon.radius }
        const points = topologyCurveControlPoints(topologyDirectionalBranch(branch, terminal, icon, lower.bounds, [])!)
        expect(points).to.have.length(4)
        expect(points[3]).to.deep.equal(terminal)
    })
})
