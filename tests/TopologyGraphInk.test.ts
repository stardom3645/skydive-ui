import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { relationshipRelation } from '../src/TopologyRelations'
import { topologyTokens } from '../src/design-system/TopologyTokens'

const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const cls = ast.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === 'Topology')!
const methods = cls.members.filter(node => ['linkClass', 'isFieldRelationshipFocused'].includes(node.name?.getText(ast) || ''))
    .map(node => node.getText(ast)).join('\n')
const context: any = { relationshipRelation }
vm.createContext(context)
vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
const resource = (id: string, type: string) => ({ id, data: { Type: type }, state: { selected: false } })
const relation = () => ({ id: 'collected-edge', source: resource('nic', 'device'), target: resource('bridge', 'bridge'),
    data: { RelationType: 'layer2' } as any, state: { selected: false } })
const presentation = (original: any, attrs = { directed: false, classes: [] as string[] }) => {
    const probe = new context.Probe()
    Object.assign(probe, { links: new Map([[original.id, original]]), objectFieldPlan: {},
        fieldDirectFocusIDs: new Set<string>(),
        d3nodes: new Map([[original.source.id, { x: 800, y: 800 }], [original.target.id, { x: 10, y: 10 }]]),
        renderedLinkAttrs: () => attrs,
        isLinkNodeSelected: () => original.source.state.selected || original.target.state.selected })
    return probe
}

describe('Topology relationship visual semantics', () => {
    it('keeps guide, boundary, actual edge and selected edge weights distinct', () => {
        const g = topologyTokens.graph
        assert.ok(g.guide < g.nestedBoundary && g.nestedBoundary <= g.boundary)
        assert.ok(g.guide < g.hostBoundary && g.hostBoundary < g.boundary)
        assert.ok(g.boundary < g.edge && g.edge < g.selectedEdge && g.selectedEdge < g.separation)
        assert.notEqual(g.guideDash, g.membershipDash)
    })
    it('keeps terminal screen size stable at 33%, 55% and 100% without moving attachment points', () => {
        const body = cls.members.find(node => node.name?.getText(ast) === 'updateTopologyEdgeMarkers')!.getText(ast)
        const sandbox: any = {}; vm.createContext(sandbox)
        vm.runInContext(ts.transpile(`class Probe { ${body} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), sandbox)
        const markers = [6, 7, 8].map(size => ({ attrs: { 'data-topology-terminal-px': size, refX: 4 } as Record<string, number>,
            getAttribute(key: string) { return this.attrs[key] } }))
        const selection: any = { attr(key: string, value: Function) {
            markers.forEach(marker => marker.attrs[key] = value.call(marker)); return selection
        } }
        const probe = new sandbox.Probe(); probe.svg = { selectAll: () => selection }
        for (const zoom of [.33, .55, 1]) {
            probe.updateTopologyEdgeMarkers(zoom)
            markers.forEach(marker => {
                assert.ok(Math.abs(marker.attrs.markerWidth * zoom - marker.attrs['data-topology-terminal-px']) < .00001)
                assert.equal(marker.attrs.markerHeight, marker.attrs.markerWidth)
                assert.equal(marker.attrs.refX, 4)
            })
        }
    })
    it('shows field labels only for explicit edge focus, never for every edge of a selected hub', () => {
        const body = cls.members.find(node => node.name?.getText(ast) === 'linkLabelOpacity')!.getText(ast)
        const sandbox: any = {}; vm.createContext(sandbox)
        vm.runInContext(ts.transpile(`class Probe { ${body} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), sandbox)
        const probe = new sandbox.Probe(), edge = relation()
        Object.assign(probe, { objectFieldPlan: {}, links: new Map([[edge.id, edge]]), hasInlineLinkLabel: () => true,
            isLinkNodeSelected: () => true, linkDisplayOpacity: () => 1 })
        assert.equal(probe.linkLabelOpacity(edge), 0)
        probe.fieldHoveredLinkID = edge.id
        assert.equal(probe.linkLabelOpacity(edge), 1)
        probe.fieldHoveredLinkID = undefined; edge.state.selected = true
        assert.equal(probe.linkLabelOpacity(edge), 1)
        probe.linkDisplayOpacity = () => 0
        assert.equal(probe.linkLabelOpacity(edge), 0, 'focus must not reveal a hidden relation')
    })
    it('does not invent a direction or traffic role for a network adjacency', () => {
        const edge = relation(), before = JSON.stringify(edge), classes = presentation(edge).linkClass(edge).split(' ')
        assert.ok(classes.includes('topology-edge--virtual'))
        assert.ok(!classes.includes('directed') && !classes.includes('directed-inv'))
        assert.equal(JSON.stringify(edge), before)
    })
    it('classifies a folded drawing anchor from the real edge, not the group type', () => {
        const edge = relation(), projected = { ...edge, target: resource('group', 'group') }
        assert.ok(presentation(edge).linkClass(projected).includes('topology-edge--virtual'))
    })
    it('keeps composition distinct from network connectivity', () => {
        const edge = relation(); edge.source = resource('host', 'host'); edge.data.RelationType = 'ownership'
        assert.ok(presentation(edge).linkClass(edge).includes('topology-edge--membership'))
        edge.data.KubernetesPodOwnershipGuide = true
        assert.ok(presentation(edge).linkClass(edge).includes('topology-edge--owner'))
        edge.data.KubernetesPodOwnershipGuide = false; edge.data.KubernetesStorageBindingLink = true
        assert.ok(presentation(edge).linkClass(edge).includes('topology-edge--storage'))
    })
    it('preserves the real path direction when its source is below and right of its target', () => {
        const edge = relation(), classes = presentation(edge, { directed: true, classes: [] }).linkClass(edge).split(' ')
        assert.ok(classes.includes('directed')); assert.ok(!classes.includes('directed-inv'))
    })
    it('uses selected ink only for an actual selected object or edge, independently of hover', () => {
        const edge = relation(), probe = presentation(edge)
        probe.relationHoveredID = edge.source.id
        assert.ok(!probe.linkClass(edge).includes('is-connection-selected'))
        edge.source.state.selected = true
        probe.fieldDirectFocusIDs.add(edge.id)
        assert.ok(probe.linkClass(edge).includes('is-connection-selected'))
        assert.ok(!probe.linkClass(edge).includes('is-edge-focused'))
        probe.fieldDirectFocusIDs.clear()
        edge.source.state.selected = false; edge.state.selected = true
        assert.ok(probe.linkClass(edge).includes('is-edge-focused'))
        assert.ok(probe.linkClass(edge).includes('is-connection-selected'))
    })
})
