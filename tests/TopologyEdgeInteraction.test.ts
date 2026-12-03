import { expect } from 'chai'
import { topologyEdgePrimaryAction } from '../src/TopologyEdgeBundle'
import { topologyNearestOriginalStroke } from '../src/TopologyNodeAvoidance'

describe('Infrastructure edge interaction', () => {
    it('opens details for ordinary and single original leaf links', () => {
        expect(topologyEdgePrimaryAction(false, undefined, 1)).to.equal('detail')
        expect(topologyEdgePrimaryAction(true, 'branch', 1)).to.equal('original')
        expect(topologyEdgePrimaryAction(false, 'branch', 1)).to.equal('original')
    })

    it('opens a summary for representatives, shared segments and multiple originals', () => {
        expect(topologyEdgePrimaryAction(true, undefined, 2)).to.equal('summary')
        expect(topologyEdgePrimaryAction(true, 'trunk', 2)).to.equal('summary')
        expect(topologyEdgePrimaryAction(true, 'shared', 1)).to.equal('summary')
        expect(topologyEdgePrimaryAction(true, 'shared', 3)).to.equal('summary')
        expect(topologyEdgePrimaryAction(true, 'branch', 2)).to.equal('summary')
    })

    for (const zoom of [.17, .24, .55, .75]) {
        it(`chooses the nearest rendered segment at ${zoom} without creating a combined scope`, () => {
            const toWorld = (px: number) => px / zoom
            const horizontal = 'M0,0 C40,0 80,0 120,0'
            const vertical = 'M60,-60 C60,-20 60,20 60,60'
            const candidates = [
                { edge: 'summary', path: horizontal },
                { edge: 'individual', path: vertical }
            ]
            const resolve = (x: number, y: number) => topologyNearestOriginalStroke({ x, y }, candidates, toWorld(.25))
            expect(resolve(60, 0)).to.equal(undefined)
            expect(resolve(60, toWorld(2))).to.equal('individual')
            expect(resolve(60 + toWorld(2), 0)).to.equal('summary')
            expect(topologyNearestOriginalStroke({ x: 50, y: 0 }, [
                { edge: 'left', path: horizontal }, { edge: 'right', path: horizontal }
            ], toWorld(.25))).to.equal(undefined)
        })
    }
})
