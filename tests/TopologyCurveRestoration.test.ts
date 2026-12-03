import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { topologyFieldConnection } from '../src/TopologyFieldLayout'
import { topologyObjectIconGeometry } from '../src/TopologyObjectField'

// Exercise the production dispatch, not just a standalone curve helper: an
// old compact plan must never take precedence over Icon Field's Bézier path.
const source = ts.createSourceFile('Topology.tsx', fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
let wrapper: ts.VariableDeclaration | undefined
const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'wrapperLink') wrapper = node
    ts.forEachChild(node, visit)
}
visit(source)
const cls = source.statements.filter(ts.isClassDeclaration).find(n => n.name?.text === 'Topology')!
const connection = cls.members.find(n => n.name?.getText(source) === 'objectFieldConnection')!
const carryLabels = cls.members.find(n => n.name?.getText(source) === 'carryFieldLabelGeometry')!
const context: any = { topologyFieldConnection }
vm.createContext(context)
vm.runInContext(ts.transpile(`class Probe {
    ${connection.getText(source)}
    ${carryLabels.getText(source)}
    path(link) { const wrapperLink = ${wrapper!.initializer!.getText(source)}; return wrapperLink(link, 55); }
}; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)

const resource = (id: string, type: string, x: number, y: number, group = false, expanded = false): any => ({
    x, y, width: group && !expanded ? 160 : 360, height: group && expanded ? 56 : 136, group,
    data: { id, wrapped: { id, data: { Type: type }, state: { expanded } } }
})
const coords = (s: string) => s.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)!.map(Number)
function probe(nodes: any[]) {
    const p = new context.Probe()
    Object.assign(p, { objectFieldPlan: {}, d3nodes: new Map(nodes.map(n => [n.data.id, n])),
        infrastructureTrafficRoutes: new Map([['relation:real-link', { path: 'M0,0 H900 V1000' }]]),
        topologyEdgeBounds: (n: any) => ({ x: n.x, y: n.y, width: n.width, height: n.height }),
        usesCompactObjectNode: () => true, isObjectFieldContainer: (n: any) => n.group,
        linkDisplayOpacity: () => 1,
        objectFieldIconGeometry: (n: any) => topologyObjectIconGeometry(n.data.wrapped.data.Type, n.group) })
    return p
}
describe('Committed Bézier routing restoration', () => {
    it('bypasses Manhattan plans for normal objects and closed/open NIC, VLAN and VM groups', () => {
        for (const type of ['device', 'vlan', 'libvirt']) for (const expanded of [false, true]) {
            const a = resource('host', 'host', 200, 100), b = resource(`${type}-group`, type, 800, 700, true, expanded)
            const p = probe([a, b]), before = JSON.stringify([a, b])
            for (const [from, to] of [[a, b], [b, a]]) {
                const curve = p.path({ id: 'real-link', source: { id: from.data.id }, target: { id: to.data.id } })
                assert.match(curve, /^M[^A-Za-z]+ C[^A-Za-z]+$/)
                const n = coords(curve)
                assert.equal(n[0], from.x); assert.equal(n[6], to.x)
                if (from.group && expanded) assert.equal(Math.abs(n[1] - from.y), 28)
                else {
                    const ink = topologyObjectIconGeometry(from.data.wrapped.data.Type, from.group)
                    assert.equal(Math.abs(n[1] - from.y - ink.iconOffsetY), ink.iconRadius)
                }
            }
            assert.equal(JSON.stringify([a, b]), before, 'routing never rewrites identities or group state')
        }
    })
    it('recomputes endpoints after a grid/group move and keeps horizontal relationships cubic', () => {
        const a = resource('bridge', 'bridge', 100, 300), b = resource('nic', 'device', 800, 300), p = probe([a, b])
        const link = { id: 'real-link', source: { id: 'bridge' }, target: { id: 'nic' } }
        const before = p.path(link)
        assert.match(before, /^M135,274 C/)
        b.x = 1000; b.y = 900
        const after = p.path(link), n = coords(after)
        assert.notEqual(after, before)
        assert.match(after, /^M[^A-Za-z]+ C[^A-Za-z]+$/)
        assert.equal(n[6], 1000); assert.equal(n[7], 839)
    })

    it('keeps measured labels available through a live node-map rebuild', () => {
        const host = resource('host', 'host', 200, 100)
        const group = resource('nic', 'device', 800, 700, true)
        const p = probe([host, group])
        p.nodeTagActive = 'infrastructure'
        const measured = [host, group].map(node => {
            const { iconRadius: radius, iconOffsetY } = p.objectFieldIconGeometry(node)
            return { id: node.data.id, x: node.x, y: node.y + iconOffsetY, radius,
                label: { nodeID: node.data.id, left: node.x - 80, right: node.x + 80, top: node.y + 30, bottom: node.y + 60 } }
        })
        p.fieldLabelGeometry = { nodes: p.d3nodes, zoom: .55, explorer: false,
            terminals: new Map(measured.map(node => [node.id, node])) }
        p.d3nodes = new Map([['host', { ...host }], ['nic', { ...group, y: 820 }]])
        p.carryFieldLabelGeometry()
        assert.equal(p.fieldLabelGeometry.nodes, p.d3nodes)
        assert.equal(p.fieldLabelGeometry.terminals.get('host'), measured[0])
        assert.equal(p.fieldLabelGeometry.terminals.get('nic').label.bottom, measured[1].label.bottom + 120)

        p.d3nodes = new Map([['nic', resource('nic', 'device', 800, 820, true, true)]])
        p.carryFieldLabelGeometry()
        assert.equal(p.fieldLabelGeometry.terminals.size, 0, 'removed nodes and expanded group headers do not reuse icon bounds')
    })
})
