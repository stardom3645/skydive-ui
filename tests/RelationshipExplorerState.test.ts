import * as assert from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { relationshipRelation, relationshipLabels } from '../src/TopologyRelations'
import { kubernetesRelationNode } from '../src/KubernetesRelations'
import { isExpiredLLDPLink } from '../src/LLDPTopologyValidity'

function probe() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
    const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const topology = ast.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
    const names = ['openRelationshipExplorer', 'closeRelationshipExplorer', 'relationshipTree',
        'applyRelationshipSelectionRestore', 'finishRelationshipSelectionRestore', 'nodeByID',
        'captureRelationshipFullView', 'openRelationshipSummary', 'openRelationshipSummaryScope', 'collapsedTrunkName', 'relationshipSummaryName',
        'selectLink', 'openInspectedLinkDetail', 'closeInspectedLinkDetail']
    const methods = topology.members.filter(m => m.name && names.includes(m.name.getText(ast))).map(m => m.getText(ast)).join('\n')
    class Wrapper {
        children: Wrapper[] = []
        constructor(public id: string, public type: number, public wrapped: any, public parent: Wrapper | null) {}
    }
    const context: any = { isExpiredLLDPLink, relationshipRelation, relationshipLabels, kubernetesRelationNode, NodeWrapper: Wrapper, WrapperType: { Normal: 1 } }
    vm.createContext(context)
    vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
    const p = new context.Probe(), transform = { x: 22, y: 33, k: .41 }
    const node = (id: string, Type: string, weight: number) => ({ id, type: 'node' as const, data: { Type, Name: id }, state: { expanded: false, selected: false }, getWeight: () => weight })
    const host = node('host', 'host', 5020), machine = node('vm', 'libvirt', 7060), nic = node('nic', 'tuntap', 7060)
    p.displayedNodeName = (n: any) => n.data?.Name || n.id
    p.root = node('root', 'root', 0); p.nodes = new Map([host, machine, nic].map(n => [n.id, n]))
    p.nodeTagActive = '인프라스트럭처'; p.svg = { node: () => ({ __zoom: transform }) }
    p.groupStates = new Map([['group', { expanded: true, groupFullSize: true, selected: true }]])
    p.selectedGroupListNodeIDs = new Set(['nic'])
    p.pinnedContainerMiniNodeID = ''
    p.expandedContainerMiniNodeIDs = new Set()
    p.links = new Map()
    p.groups = new Map()
    const panel = { selection: [] as any[], open: false }
    const clicks: string[] = []
    p.props = {
        sortNodesFnc: (a: any, b: any) => a.id.localeCompare(b.id),
        captureRelationshipSelection: () => ({ items: panel.selection.map(({ id, type }) => ({ id, type })), panelOpen: panel.open }),
        restoreRelationshipSelection: (selection: any[], open: boolean) => { panel.selection = [...selection]; panel.open = open }
    }
    p.selectNode = (id: string) => {
        clicks.push(id)
        p.nodes.forEach((n: any) => { n.state.selected = n.id === id })
        p.links.forEach((l: any) => { l.state.selected = false })
        panel.selection = [p.nodes.get(id)]
        panel.open = true
    }
    p.clearTopologyNodeFocus = p.clearInfrastructureFocus = () => undefined
    const commit = () => { p.applyRelationshipSelectionRestore(); p.finishRelationshipSelectionRestore() }
    p.refreshRelationshipExplorer = commit
    return { p, host, machine, nic, transform, panel, clicks, commit }
}

describe('Relationship Explorer presentation context', () => {
    it('restores the original resource, panel, expansion and camera without a new selection event', () => {
        const { p, machine, host, transform, panel, clicks } = probe()
        p.selectNode('host')
        host.state.expanded = true
        p.pinnedContainerMiniNodeID = 'nic'
        p.expandedContainerMiniNodeIDs.add('nic')
        assert.equal(p.openRelationshipExplorer('host'), true)
        p.openRelationshipExplorer('vm') // A new anchor is still the same investigation.
        host.state.expanded = false
        p.groupStates.clear(); p.selectedGroupListNodeIDs.clear(); p.pinnedContainerMiniNodeID = ''
        p.expandedContainerMiniNodeIDs.clear()
        p.closeRelationshipExplorer()
        assert.equal(host.state.expanded, true); assert.equal(host.state.selected, true); assert.equal(machine.state.selected, false)
        assert.equal(p.groupStates.get('group').expanded, true)
        assert.deepEqual([...p.selectedGroupListNodeIDs], ['nic'])
        assert.deepEqual([...p.expandedContainerMiniNodeIDs], ['nic'])
        assert.equal(p.pinnedContainerMiniNodeID, 'nic')
        assert.strictEqual(p.relationshipReturnViewport, transform)
        assert.equal(p.relationshipExplorer, undefined)
        assert.deepEqual(panel.selection, [host])
        assert.equal(panel.open, true)
        assert.deepEqual(clicks, ['host', 'host', 'vm'])
        assert.doesNotThrow(() => p.closeRelationshipExplorer())
    })

    it('enters a summary without selecting an arbitrary endpoint or expanding its group', () => {
        const { p, host, machine, panel, transform, clicks } = probe()
        p.selectNode('host')
        const group = { id: 'group', state: p.groupStates.get('group') }
        group.state.expanded = false
        p.openRelationshipSummary({ source: host, target: group,
            data: { __summaryMemberIDs: ['real-relation', 'view-only'], __summaryOriginalIDs: ['real-relation'] } })
        assert.equal(p.relationshipExplorer.anchorID, undefined)
        assert.deepEqual([...p.relationshipExplorer.summary.originalIDs], ['real-relation'])
        assert.equal(p.relationshipExplorer.summary.representedCount, 2)
        assert.deepEqual(clicks, ['host'])
        assert.equal(group.state.expanded, false)
        assert.equal(machine.state.selected, false)
        p.closeRelationshipExplorer()
        assert.equal(p.groupStates.get('group').expanded, false)
        assert.deepEqual(panel.selection, [host])
        assert.strictEqual(p.relationshipReturnViewport, transform)
        assert.deepEqual(clicks, ['host'])
    })

    it('opens the chosen S1 original in the existing detail panel and clears it on return', () => {
        const { p, host, nic, panel } = probe()
        const original = { id: 'real-relation', type: 'link', source: host, target: nic,
            data: { RelationType: 'layer2' }, state: { selected: false } }
        p.collectedRelations = new Map([[original.id, original]])
        p.links.set(original.id, original)
        p.gLinks = { selectAll: () => ({ classed: () => undefined }) }
        p.forceUpdate = () => undefined
        p.props.onLinkSelected = (link: typeof original, active: boolean) => {
            panel.selection = active ? [link] : []
            panel.open = active
        }
        p.openRelationshipSummaryScope({ name: 'Summary', originalIDs: [original.id], representedCount: 1 })
        p.relationshipNeighborhood = { linkIDs: new Set([original.id]) }
        p.selectLink('outside-scope', true)
        assert.deepEqual(panel.selection, [])
        p.selectLink(original.id, true)
        assert.strictEqual(panel.selection[0], original)
        assert.equal(panel.open, true)
        assert.equal(p.relationshipExplorer.relationID, original.id)
        assert.equal(original.state.selected, false)
        p.selectLink(original.id, false)
        assert.equal(panel.open, false)
        assert.equal(p.relationshipExplorer.relationID, undefined)
        p.selectLink(original.id, true)
        p.closeRelationshipExplorer()
        assert.deepEqual(panel.selection, [])
        assert.equal(panel.open, false)
    })

    it('restores an empty selection and a closed detail panel', () => {
        const { p, machine, panel } = probe()
        p.openRelationshipExplorer('vm')
        p.closeRelationshipExplorer()
        assert.equal(machine.state.selected, false)
        assert.deepEqual(panel.selection, [])
        assert.equal(panel.open, false)
    })

    it('names a shared trunk by its scope and passes only the original IDs to S1', () => {
        const { p, host, clicks } = probe()
        p.openRelationshipSummary({ source: host, target: host, data: {
            __fieldBundle: { groupName: '포트 그룹', peerCount: 3, reverse: false },
            __summaryDirected: true, __summaryMemberIDs: ['a', 'b', 'c'], __summaryOriginalIDs: ['a', 'b', 'c']
        } })
        assert.equal(p.relationshipExplorer.summary.name, '포트 그룹 → 대상 3개')
        assert.deepEqual([...p.relationshipExplorer.summary.originalIDs], ['a', 'b', 'c'])
        assert.deepEqual(clicks, [])
    })

    it('identifies the host of an asymmetric NIC summary and uses its captured relations', () => {
        const { p, host, clicks } = probe()
        p.openRelationshipSummary({ source: host, target: host, data: {
            __asymmetricNICSummary: { name: 'host-2 NIC 그룹', atSource: false },
            __summaryDirected: false, __summaryMemberIDs: ['a', 'b', 'c'], __summaryOriginalIDs: ['a', 'b', 'c']
        } })
        assert.equal(p.relationshipExplorer.summary.name, 'host ↔ host-2 NIC 그룹')
        assert.deepEqual([...p.relationshipExplorer.summary.originalIDs], ['a', 'b', 'c'])
        assert.deepEqual(clicks, [])
    })

    it('restores an edge and a selected group in order without opening a previously closed panel', () => {
        const { p, host, machine, panel, commit } = probe()
        const edge = { id: 'edge', type: 'link', source: host, target: machine, data: {}, state: { selected: true } }
        const group = { id: 'group', type: 'node', state: p.groupStates.get('group') }
        p.links.set(edge.id, edge)
        panel.selection = [edge, group]
        p.openRelationshipExplorer('vm')
        p.refreshRelationshipExplorer = () => undefined
        p.closeRelationshipExplorer()
        const rebuilt = { ...group, state: p.groupStates.get('group') }
        p.groups.set(group.id, { wrapped: rebuilt })
        commit()
        assert.equal(edge.state.selected, true)
        assert.equal(rebuilt.state.selected, true)
        assert.deepEqual(panel.selection, [edge, rebuilt])
        assert.strictEqual(panel.selection[1], rebuilt)
        assert.equal(panel.open, false)
    })

    it('skips deleted resources and relations and keeps the remaining viewport context', () => {
        const { p, host, machine, panel, transform } = probe()
        const edge = { id: 'edge', type: 'link', source: host, target: machine, data: {}, state: { selected: true } }
        p.links.set(edge.id, edge)
        panel.selection = [host, edge]
        panel.open = true
        p.openRelationshipExplorer('vm')
        p.nodes.delete('host'); p.links.delete('edge')
        p.closeRelationshipExplorer()
        assert.deepEqual(panel.selection, [])
        assert.equal(panel.open, false)
        assert.strictEqual(p.relationshipReturnViewport, transform)
        assert.equal(p.groupStates.get('group').expanded, true)
    })

    it('leaves a new navigation free to choose a different selection without restoring the old panel', () => {
        const { p, host, panel } = probe()
        p.selectNode('host')
        p.openRelationshipExplorer('vm')
        p.closeRelationshipExplorer(false)
        assert.equal(host.state.selected, false)
        assert.equal(panel.selection[0].id, 'vm')
        assert.equal(p.relationshipReturnSelection, undefined)
    })
    it('resumes hop/filter context for the same anchor and rejects groups or resources from the inactive layer', () => {
        const { p } = probe()
        p.openRelationshipExplorer('vm'); p.relationshipExplorer.hops = 2; p.relationshipExplorer.types = new Set(['virtual'])
        p.closeRelationshipExplorer(); p.openRelationshipExplorer('vm', true)
        assert.equal(p.relationshipExplorer.hops, 2); assert.deepEqual([...p.relationshipExplorer.types], ['virtual'])
        p.nodes.set('group', { id: 'group', data: { IsTopologyGroup: true } })
        assert.equal(p.openRelationshipExplorer('group'), false)
        p.nodeTagActive = 'kubernetes'; assert.equal(p.openRelationshipExplorer('vm'), false)
    })
    it('opens Kubernetes on the same engine with domain filters and no small-environment display cap', () => {
        const { p } = probe()
        const pod = { id: 'pod', data: { Type: 'pod', Manager: 'k8s', K8s: { UID: 'pod-uid' }, ClusterName: 'a' }, state: {}, getWeight: () => 3040 }
        p.nodes.set('pod', pod); p.nodeTagActive = 'kubernetes'
        assert.equal(p.openRelationshipExplorer('pod'), true)
        assert.equal(p.relationshipExplorer.limit, Number.MAX_SAFE_INTEGER)
        p.nodes.set('new-live-resource', { id: 'new-live-resource', data: {}, state: {} })
        assert.ok(p.relationshipExplorer.limit > p.nodes.size, 'new live objects must not be capped at the entry-time inventory')
        assert.deepEqual([...p.relationshipExplorer.types], ['membership', 'owner', 'scheduling', 'reference', 'storage'])
        p.relationshipExplorer.hops = 2; p.closeRelationshipExplorer(); p.openRelationshipExplorer('pod', true)
        assert.equal(p.relationshipExplorer.hops, 2)
    })
    it('prefers Kubernetes OwnerReference containment over namespace membership and scheduling', () => {
        const { p } = probe()
        const make = (id: string, Type: string, weight: number, k8s: any = {}) => ({ id, data: { Type, Name: id, Manager: 'k8s', ClusterName: 'c', K8s: { UID: id + '-uid', Namespace: 'app', ...k8s } }, getWeight: () => weight, state: {} })
        const ns = make('app', 'namespace', 3030, { Namespace: '' }), rs = make('rs', 'replicaset', 3035)
        const pod = make('pod', 'pod', 3040, { Node: 'node', OwnerReferences: [{ kind: 'ReplicaSet', uid: 'rs-uid', controller: true }] }), node = make('node', 'node', 3020, { Namespace: '' })
        p.nodes = new Map([ns, rs, pod, node].map(n => [n.id, n]))
        const edge = (id: string, source: any, target: any, RelationType: string) => ({ id, source, target, data: { RelationType } })
        const edges = [edge('own', rs, pod, 'replicaset'), edge('member', ns, pod, 'ownership'), edge('rs-ns', ns, rs, 'ownership'), edge('schedule', node, pod, 'node')]
        p.collectedRelations = new Map(edges.map(e => [e.id, e])); p.relationshipNeighborhood = { nodeIDs: new Set(p.nodes.keys()), linkIDs: new Set(edges.map(e => e.id)) }
        const root = p.relationshipTree(), all: any[] = []; const visit = (w: any) => { all.push(w); w.children.forEach(visit) }; visit(root)
        assert.equal(all.find(w => w.id === 'pod').parent.id, 'rs')
        assert.equal(pod['parent'], undefined)
    })
    it('uses verified virtual ownership ahead of physical host ownership, even for equal-weight VM/NIC cards', () => {
        const { p, host, machine, nic } = probe()
        const edge = (id: string, source: any, target: any, RelationType: string) => ({ id, source, target, data: { RelationType } })
        // Reverse insertion order must not overwrite a VM's NIC with its physical host.
        const edges = [edge('vowner', machine, nic, 'vownership'), edge('physical', host, nic, 'ownership'), edge('run', host, machine, 'ownership')]
        p.collectedRelations = new Map(edges.map(e => [e.id, e]))
        p.relationshipNeighborhood = { nodeIDs: new Set(['host', 'vm', 'nic']), linkIDs: new Set(edges.map(e => e.id)) }
        const root = p.relationshipTree()
        assert.equal(root.children[0].id, 'host')
        assert.equal(root.children[0].children[0].id, 'vm')
        assert.equal(root.children[0].children[0].children[0].id, 'nic')
        assert.equal(nic['parent'], undefined, 'display containment must never rewrite the canonical object')
        assert.equal(p.groupStates.size, 1)
    })
})
