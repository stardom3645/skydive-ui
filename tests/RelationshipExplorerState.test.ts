import * as assert from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { relationshipRelation, relationshipLabels } from '../src/TopologyRelations'
import { kubernetesRelationNode } from '../src/KubernetesRelations'

function probe() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
    const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const topology = ast.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
    const names = ['openRelationshipExplorer', 'closeRelationshipExplorer', 'relationshipTree']
    const methods = topology.members.filter(m => m.name && names.includes(m.name.getText(ast))).map(m => m.getText(ast)).join('\n')
    class Wrapper {
        children: Wrapper[] = []
        constructor(public id: string, public type: number, public wrapped: any, public parent: Wrapper | null) {}
    }
    const context: any = { relationshipRelation, relationshipLabels, kubernetesRelationNode, NodeWrapper: Wrapper, WrapperType: { Normal: 1 } }
    vm.createContext(context)
    vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
    const p = new context.Probe(), transform = { x: 22, y: 33, k: .41 }
    const node = (id: string, Type: string, weight: number) => ({ id, data: { Type, Name: id }, state: { expanded: false, selected: false }, getWeight: () => weight })
    const host = node('host', 'host', 5020), machine = node('vm', 'libvirt', 7060), nic = node('nic', 'tuntap', 7060)
    p.root = node('root', 'root', 0); p.nodes = new Map([host, machine, nic].map(n => [n.id, n]))
    p.nodeTagActive = '인프라스트럭처'; p.svg = { node: () => ({ __zoom: transform }) }
    p.groupStates = new Map([['group', { expanded: true, groupFullSize: true, selected: true }]])
    p.selectedGroupListNodeIDs = new Set(['nic'])
    p.props = { sortNodesFnc: (a: any, b: any) => a.id.localeCompare(b.id) }
    p.selectNode = (id: string) => p.nodes.forEach((n: any) => { n.state.selected = n.id === id })
    p.clearTopologyNodeFocus = p.clearInfrastructureFocus = p.refreshRelationshipExplorer = () => undefined
    return { p, host, machine, nic, transform }
}
describe('Relationship Explorer presentation context', () => {
    it('restores full-view expansion, group members and camera while keeping the actual current selection', () => {
        const { p, machine, host, transform } = probe()
        assert.equal(p.openRelationshipExplorer('vm'), true)
        p.nodes.get('host').state.expanded = true
        p.groupStates.clear(); p.selectedGroupListNodeIDs.clear(); p.selectNode('host')
        p.closeRelationshipExplorer()
        assert.equal(host.state.expanded, false); assert.equal(host.state.selected, true); assert.equal(machine.state.selected, false)
        assert.equal(p.groupStates.get('group').expanded, true); assert.equal(p.groupStates.get('group').selected, false)
        assert.deepEqual([...p.selectedGroupListNodeIDs], ['nic'])
        assert.strictEqual(p.relationshipReturnViewport, transform)
        assert.equal(p.relationshipExplorer, undefined)
        assert.doesNotThrow(() => p.closeRelationshipExplorer())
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
