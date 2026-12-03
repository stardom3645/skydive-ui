import { strict as assert } from 'assert'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import * as ts from 'typescript'
import { runInNewContext } from 'vm'
import { topologyBundleBranches } from '../src/TopologyEdgeBundle'
import { topologyFieldGrid, topologyFieldLayout, FieldLayoutNode } from '../src/TopologyFieldLayout'
import { topologyRelationRevealPlan } from '../src/TopologyRelationPresentation'

// Use the renderer's ownership and expansion methods without mounting its UI.
const source = ts.createSourceFile('Topology.tsx', readFileSync(resolve(__dirname, '../src/Topology.tsx'), 'utf8'),
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const methods = new Set(['edgeRevealNodes', 'traceableOriginal', 'expandedFanoutScope', 'expand',
    'releaseEdgeInspection', 'captureEdgeMemberGrids', 'linkOriginalSourceID', 'linkOriginalTargetID', 'syncGroupDisplaySize',
    'setFullGroupDisplay'])
const component = source.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'Topology') as ts.ClassDeclaration
const selectedMethods = component.members.filter(node => node.name && methods.has(node.name.getText(source)))
const context: any = { WrapperType: { Normal: 1, Hidden: 2, Group: 3 }, isKubernetesPod: () => false }
runInNewContext(ts.transpile(`class Probe { ${selectedMethods.map(node => node.getText(source)).join('\n')} } this.Probe = Probe`,
    { target: ts.ScriptTarget.ES2018 }), context)

interface TestNode {
    id: string
    parent: TestNode | null
    data: { IsTopologyGroup?: boolean; RelationType?: string }
    children: TestNode[]
    state: { expanded: boolean; groupFullSize: boolean }
}
function resource(id: string, parent: TestNode | null = null, expanded = false): TestNode {
    return { id, parent, data: {}, children: [], state: { expanded, groupFullSize: false } }
}

function fixture() {
    const root = resource('root', null, true), host = resource('host', root, true), bridge = resource('bridge', host)
    const vm = resource('vm', host), otherVM = resource('other-vm', host)
    const nicA = resource('nic-a', vm), nicB = resource('nic-b', vm), nicC = resource('nic-c', otherVM)
    vm.children.push(nicA, nicB); otherVM.children.push(nicC)
    const group = { ...resource('vm-group', host), data: { IsTopologyGroup: true }, children: [vm, otherVM] }
    const edges = [
        { id: 'one', source: bridge, target: nicA, data: { RelationType: 'layer2' } },
        { id: 'two', source: bridge, target: nicB, data: { RelationType: 'layer2' } },
        { id: 'three', source: bridge, target: nicC, data: { RelationType: 'layer2' } }
    ]
    const probe = new context.Probe()
    Object.assign(probe, {
        root, props: {}, nodeTagActive: 'infrastructure',
        d3nodes: new Map([[host.id, { data: { type: 1 } }], [bridge.id, { data: { type: 1 } }], [group.id, { data: { type: 3 } }]]),
        nodeGroup: new Map([[vm.id, { id: group.id, wrapped: group }], [otherVM.id, { id: group.id, wrapped: group }]]),
        nodes: new Map([root, host, bridge, vm, otherVM, nicA, nicB, nicC].map(node => [node.id, node])),
        groupStates: new Map([[group.id, group.state]]), collectedRelations: new Map(edges.map(edge => [edge.id, edge])),
        selectedGroupListNodeIDs: new Set([vm.id, otherVM.id]), usesObjectFieldLayout: () => true,
        captureGroupViewport: () => undefined, resetCacheAndRenderTree: () => undefined,
        fitAfterBranchChange: () => undefined, clearExpandedEdgeTrace: () => undefined,
    })
    const ids = edges.map(edge => edge.id)
    const activate = () => {
        probe.edgeInspection = { link: { source: bridge, target: group, data: { __summaryDirected: true } },
            originalIDs: ids, displayedIDs: new Set(ids), addedNodeIDs: new Set([vm.id, otherVM.id]), openedNodeIDs: new Set<string>() }
    }
    return { probe, bridge, vm, otherVM, nicA, nicB, group, edges, ids, activate }
}

describe('progressive object disclosure in edge inspection', () => {
    it('reveals only real group members and respects filtered descendants', () => {
        const { probe, vm, otherVM, nicA, ids } = fixture()
        const plan = topologyRelationRevealPlan(ids, id => probe.edgeRevealNodes(id))!
        assert.deepEqual(plan.addedNodes.map(node => (node as typeof vm).id), [vm.id, otherVM.id])
        probe.d3nodes.set(vm.id, { data: { type: 1 } })
        assert.deepEqual(Array.from(probe.edgeRevealNodes(ids[0])), [])
        probe.props.displayNodeVisible = (node: typeof nicA) => node !== nicA
        assert.equal(probe.edgeRevealNodes(ids[0]), undefined)
    })

    it('groups projected branches by visible owner while preserving each canonical pair and ID', () => {
        const { probe, bridge, vm, otherVM, nicA, nicB, group, edges, ids, activate } = fixture()
        activate()
        const original = edges[0]
        assert.equal(probe.traceableOriginal({ ...original, target: vm, data: { __targetNodeID: nicA.id } }), original)
        assert.equal(probe.traceableOriginal({ ...original, target: vm, data: { __targetNodeID: nicB.id } }), undefined)
        const at = (id: string) => id === 'nic-c' ? otherVM.id : id.startsWith('nic-') ? vm.id : id
        const current = probe.expandedFanoutScope(at)
        const from = { id: bridge.id }, frame = { top: 220, bottom: 440, left: 0, right: 200 }
        const to = (nodes: string[]) => ({ id: group.id, region: { ...frame, nodeIDs: new Set(nodes) } })
        const path = 'M100,80 C100,110 100,190 100,220'
        const branches = topologyBundleBranches(path, from, to([vm.id, otherVM.id]), current.originals, current.directed)!
        assert.deepEqual(branches.find(branch => branch.nodeID === vm.id)?.originalIDs, ids.slice(0, 2))
        const after = probe.expandedFanoutScope((id: string) => ['nic-a', 'nic-b'].includes(id) ? id : at(id))
        assert.deepEqual(topologyBundleBranches(path, from, to([vm.id, otherVM.id, nicA.id, nicB.id]),
            after.originals, after.directed)!.filter(branch => branch.nodeID !== otherVM.id).map(branch => branch.nodeID), [nicA.id, nicB.id])
        assert.deepEqual(edges.map(edge => edge.target.id), ['nic-a', 'nic-b', 'nic-c'])
    })

    it('keeps a deliberately opened member when releasing the temporary group members', () => {
        const { probe, vm, otherVM, group, activate } = fixture()
        activate()
        probe.expand(vm)
        assert.equal(vm.state.expanded, true)
        assert(probe.edgeInspection)
        probe.expand(otherVM)
        probe.expand(otherVM)
        assert.deepEqual([...probe.edgeInspection.openedNodeIDs], [vm.id])
        assert.equal(probe.releaseEdgeInspection(), true)
        assert.deepEqual([...probe.selectedGroupListNodeIDs], [vm.id])
        assert.equal(group.state.expanded, true)
        assert.equal(vm.state.expanded, true)
    })

    it('uses the taller of two open members only for their containing row', () => {
        const grid = (heights: number[]) => topologyFieldGrid(heights.map(height => ({ width: 100, height })), 600, 2)
        const folded = grid([70, 70, 70, 70, 70, 70])
        const oneOpen = grid([190, 70, 70, 70, 70, 70])
        const bothOpen = grid([190, 150, 70, 70, 70, 70])
        assert.equal(oneOpen.height - folded.height, 120)
        assert.deepEqual(bothOpen, oneOpen)
        assert.deepEqual(grid([70, 70, 70, 70, 70, 70]), folded)
    })

    it('retains the visible member order and row header height as owned interfaces appear', () => {
        const entry = (id: string, extra: Partial<FieldLayoutNode>): FieldLayoutNode => ({
            id, type: 'vm', weight: 7080, width: 260, height: 112, container: false, expanded: false, ...extra
        })
        const group = entry('group', { container: true, expanded: true })
        const members = ['a', 'b', 'c', 'd'].map(id => entry(id, { groupID: group.id }))
        const order = ['b', 'a', 'c', 'd']
        const memberGrids = new Map([[JSON.stringify([group.id, group.weight]), { order, columns: 2 }]])
        const layout = (children: FieldLayoutNode[]) => topologyFieldLayout([group, ...members, ...children],
            'infrastructure', 2400, 1.6, [], { memberGrids })
        const folded = layout([])
        const open = layout([entry('nic', { type: 'tuntap', parentID: 'b' })])
        const point = (id: string) => open.positions.get(id)!
        assert(point('b').x < point('a').x)
        assert.equal(point('b').y, point('a').y)
        assert(point('nic').y > point('b').y && point('nic').y < point('c').y)
        assert.equal(point('nic').x, point('b').x)
        assert(point('c').y > folded.positions.get('c')!.y)
        assert.deepEqual(layout([]).positions, folded.positions)
    })
})
