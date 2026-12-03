import { expect } from 'chai'
import { topologyAsymmetricNICSummaryEnabled, topologyRelationPresentation, topologyRelationRevealPlan, RelationPresentationEdge } from '../src/TopologyRelationPresentation'

const fan = (count: number): RelationPresentationEdge[] => Array.from({ length: count }, (_, i) => ({
    id: `edge-${i}`, source: { id: 'bridge0', selected: true, hub: true },
    target: { id: `vm-${i}`, groupID: 'vm-group', selected: false, hub: false },
    kind: 'layer2', directed: false, selected: false
}))

describe('Selection-centred relation presentation', () => {
    it('summarizes 37/100 relations without mutating the collected inputs', () => {
        for (const count of [37, 100]) {
            const edges = fan(count), before = JSON.stringify(edges)
            const plan = topologyRelationPresentation(edges)
            expect(plan.summaries).to.have.length(1)
            expect(plan.summaries[0].sourceID).to.equal('bridge0')
            expect(plan.summaries[0].targetID).to.equal('vm-group')
            expect(plan.summaries[0].memberIDs).to.have.length(count)
            expect(plan.hiddenIDs.size).to.equal(count)
            expect(JSON.stringify(edges)).to.equal(before)
        }
    })
    it('restores an explicitly selected VM even if its group is also selected', () => {
        const edges = fan(37)
        edges[5].target.selected = true
        edges[5].target.selectedGroupID = 'vm-group'
        const plan = topologyRelationPresentation(edges)
        expect(plan.hiddenIDs.has('edge-5')).to.equal(false)
        expect(plan.summaries[0].memberIDs).to.have.length(36)
    })
    it('keeps an explicitly focused relationship separate', () => {
        const edges = fan(20); edges[2].selected = true
        const plan = topologyRelationPresentation(edges)
        expect(plan.hiddenIDs.has('edge-2')).to.equal(false)
        expect(plan.summaries[0].memberIDs).to.have.length(19)
    })
    it('uses the selected group as the anchor without selecting its members', () => {
        const edges = fan(37)
        edges.forEach(edge => {
            edge.source.selected = false; edge.source.hub = false
            edge.target.selectedGroupID = 'vm-group'
        })
        const plan = topologyRelationPresentation(edges)
        expect(plan.summaries[0].targetID).to.equal('vm-group')
        expect(plan.summaries[0].memberIDs).to.have.length(37)
        expect(edges.every(edge => !edge.target.selected)).to.equal(true)
    })
    it('leaves the original relation set intact when there is no selection', () => {
        const edges = fan(37)
        edges.forEach(edge => { edge.source.selected = false; edge.source.hub = false })
        expect(topologyRelationPresentation(edges).hiddenIDs.size).to.equal(0)
    })
    it('aggregates verified identical projections while keeping manual and directed evidence separate', () => {
        const edges = fan(6)
        edges.forEach((edge, index) => {
            edge.source = { id: 'ports', selected: false, hub: false }
            edge.target = { id: 'nics', selected: false, hub: false }
            edge.exactProjection = true
            edge.undirected = index < 4
            edge.kind = index === 3 ? 'manual' : 'collected'
            edge.directed = index > 3
        })
        for (const edge of [edges[1], edges[5]]) {
            const source = edge.source
            edge.source = edge.target
            edge.target = source
        }
        const result = topologyRelationPresentation([...edges, edges[2]], 2)
        expect(result.summaries.map(item => item.memberIDs)).to.deep.equal([['edge-0', 'edge-1', 'edge-2']])
        expect(result.hiddenIDs.size).to.equal(3)
    })
    it('separates direction, endpoint order and relationship kind', () => {
        const edges = fan(16)
        edges.slice(4, 8).forEach(edge => { edge.directed = true })
        edges.slice(8, 12).forEach(edge => { edge.kind = 'ownership' })
        edges.slice(12).forEach(edge => { const source = edge.source; edge.source = edge.target; edge.target = source })
        const plan = topologyRelationPresentation(edges)
        expect(plan.summaries).to.have.length(4)
        expect(new Set(plan.summaries.map(summary => summary.id)).size).to.equal(4)
        expect(plan.summaries.every(summary => /^[a-zA-Z][a-zA-Z0-9-]*$/.test(summary.id))).to.equal(true)
        expect(plan.summaries.every(summary => summary.memberIDs.length === 4)).to.equal(true)
    })
    it('does not invent groups or inflate counts with duplicate IDs', () => {
        const ungrouped = fan(37); ungrouped.forEach(edge => { edge.target.groupID = undefined })
        expect(topologyRelationPresentation(ungrouped).summaries).to.have.length(0)
        const repeated = fan(3)
        expect(topologyRelationPresentation(repeated.concat(repeated)).hiddenIDs.size).to.equal(0)
    })
    it('does not create a summary self-loop for internal group relations', () => {
        const edges = fan(20)
        edges.forEach(edge => {
            edge.source.selectedGroupID = 'vm-group'
            edge.target.selectedGroupID = 'vm-group'
        })
        expect(topologyRelationPresentation(edges).hiddenIDs.size).to.equal(0)
    })

    it('opts into the asymmetric NIC comparison separately from the fan-out experiment', () => {
        expect(topologyAsymmetricNICSummaryEnabled(true, '')).to.equal(false)
        expect(topologyAsymmetricNICSummaryEnabled(true, '?topologyCollapsedFanout=1')).to.equal(false)
        expect(topologyAsymmetricNICSummaryEnabled(true, '?topologyAsymmetricNICSummary=1')).to.equal(true)
        expect(topologyAsymmetricNICSummaryEnabled(false, '?topologyAsymmetricNICSummary=1')).to.equal(false)
    })

    it('summarizes three compatible original IDs per NIC group under the local threshold', () => {
        const edges = fan(11)
        edges.forEach((edge, i) => {
            edge.source = { id: 'ports', selectedGroupID: 'ports', selected: false, hub: false }
            edge.target.groupID = 'nic-' + Math.floor((i % 9) / 3)
            edge.kind = i < 9 ? 'collected' : 'manual'
        })
        expect(topologyRelationPresentation(edges).summaries).to.have.length(0)
        const plan = topologyRelationPresentation(edges, 3)
        expect(plan.summaries.map(s => s.targetID)).to.deep.equal(['nic-0', 'nic-1', 'nic-2'])
        expect(plan.summaries.map(s => s.memberIDs.length)).to.deep.equal([3, 3, 3])
        expect(edges.filter(e => !plan.hiddenIDs.has(e.id)).map(e => e.id)).to.deep.equal(['edge-9', 'edge-10'])
    })
})

describe('Direct relation expansion', () => {
    const nic = { id: 'nic' }, vlan = { id: 'vlan' }
    const resolve = (id: string) => {
        if (id === 'a' || id === 'parallel') return [nic, vlan]
        if (id === 'b') return [nic]
        if (id === 'visible') return []
    }
    it('keeps all original IDs, including parallel originals, while revealing each required object once', () => {
        const originals = ['a', 'b', 'parallel', 'a', 'visible']
        const plan = topologyRelationRevealPlan(originals, resolve)!
        expect([...plan.displayedIDs]).to.deep.equal(['a', 'b', 'parallel', 'visible'])
        expect(plan.addedNodes).to.deep.equal([nic, vlan])
        expect(originals).to.have.length(5)
    })
    it('rejects the entire inline expansion when an original cannot be revealed', () => {
        expect(topologyRelationRevealPlan(['a', 'stale'], resolve)).to.equal(undefined)
        expect(topologyRelationRevealPlan([], resolve)).to.equal(undefined)
        expect(topologyRelationRevealPlan(['visible'], resolve)?.addedNodes).to.deep.equal([])
    })
})
