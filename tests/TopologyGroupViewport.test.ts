import { strict as assert } from 'assert'
import { groupViewportTranslation } from '../src/TopologyGroupViewport'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'

describe('Group expansion viewport continuity', () => {
    it('retains both real host branches through async sequential expansion, collapse, and panel resize', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const component = ast.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
        const names = ['usesObjectFieldLayout', 'captureGroupViewport', 'restoreGroupViewport', 'fitAfterBranchChange', 'expand', 'collapse', 'setFullGroupDisplay', 'relayoutInfrastructureVMs']
        const methods = component.members.filter(n => n.name && names.includes(n.name.getText(ast))).map(n => n.getText(ast)).join('\n')
        const identity = { translate(x: number, y: number) { return { scale(k: number) { return { x, y, k } } } } }
        const context: any = { groupViewportTranslation, zoomIdentity: identity, topologyLevelLabelSafeInset: 130,
            WrapperType: { Normal: 1, Group: 3 }, document: { querySelectorAll: () => [] } }
        vm.createContext(context); vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe=Probe`, { target: ts.ScriptTarget.ES2018 }), context)
        for (const scale of [.1, .2, .35, .55]) {
            const graph = new context.Probe(), hosts = ['host-1', 'host-2'].map(id => ({ id, data: { Type: 'host' }, state: { expanded: false, selected: false }, children: [] }))
            let transform = { x: 250, y: 150, k: scale }
            graph.nodeTagActive = '인프라스트럭처'; graph.props = {}; graph.groupStates = new Map(); graph.selectedGroupListNodeIDs = new Set()
            graph.d3nodes = new Map(hosts.map((host, i) => [host.id, { x: 700 + i * 300, y: 200, data: { id: host.id, type: 1, wrapped: host } }]))
            graph.svg = { interrupt() {}, node: () => ({ __zoom: transform, getBoundingClientRect: () => ({ left: 0, right: 1200, top: 0, bottom: 700 }) }),
                call: (_fn: any, next: any) => { transform = next } }
            graph.g = {}; graph.zoom = { transform() {} }; graph.cancelScheduledZoomFit = () => undefined
            graph.viewSize = () => ({ width: 1200, height: 700 }); graph.topologyLayoutCardWidth = () => 480; graph.topologyLayoutCardHeight = () => 440
            graph.zoomFitAfterRender = () => assert.fail('a visible Infrastructure host must not trigger whole-scene Fit')
            graph.resetCacheAndRenderTree = graph.renderTree = () => { graph.infrastructureGeometry = { waiting: true } }
            const screenPoint = (host: any) => { const node = graph.d3nodes.get(host.id); return { x: transform.x + node.x * scale, y: transform.y + node.y * scale } }
            const commit = (host: any, before: any) => {
                assert(graph.branchViewportAnchor, 'retain the clicked host while the worker still presents the old scene')
                graph.d3nodes.forEach((node: any) => { node.x += 15000; node.y += 8000 })
                graph.restoreGroupViewport(); graph.infrastructureGeometry.waiting = false
                const after = screenPoint(host)
                assert(Math.abs(before.x - after.x) < 1e-8); assert(Math.abs(before.y - after.y) < 1e-8); assert.equal(transform.k, scale)
            }
            for (const host of hosts) {
                const node = graph.d3nodes.get(host.id)
                transform = { x: 600 - node.x * scale, y: 300 - node.y * scale, k: scale }
                const before = screenPoint(host); graph.expand(host); commit(host, before)
                assert.equal(host.state.expanded, true)
            }
            const host = hosts[1], before = screenPoint(host)
            graph.expand(host); commit(host, before); assert.equal(host.state.expanded, false)
            // A delayed panel resize also uses the async anchor, not the old
            // synchronous correction against the still-presented positions.
            host.state.selected = true; graph.relayoutInfrastructureVMs(); commit(host, before)
        }
    })
    it('keeps the original screen point through large row repacking at the existing zoom', () => {
        for (const scale of [.1, .2, .35, .55]) {
            const anchor = { x: 600, y: 300 }, point = { x: 18000, y: 24000 }
            const position = groupViewportTranslation(anchor, point, scale, { left: 130, right: 1200, height: 700 }, { width: 480, height: 440 })
            assert.equal(position.x + point.x * scale, anchor.x)
            assert.equal(position.y + point.y * scale, anchor.y)
        }
    })
    it('keeps the anchor inside the remaining canvas when a detail panel opens', () => {
        const position = groupViewportTranslation({ x: 800, y: 300 }, { x: 12000, y: 18000 }, .2,
            { left: 130, right: 700, height: 600 }, { width: 480, height: 440 })
        assert.equal(position.x + 12000 * .2, 640)
        assert.equal(position.y + 18000 * .2, 300)
    })
    it('retains a captured group through pending work, restores only after commit, and suppresses competing Fit', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const component = ast.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
        const methods = component.members.filter(n => n.name && ['usesObjectFieldLayout', 'captureGroupViewport', 'restoreGroupViewport', 'fitAfterBranchChange'].includes(n.name.getText(ast))).map(n => n.getText(ast)).join('\n')
        const identity = { translate(x: number, y: number) { return { x, y, scale(k: number) { return { x, y, k } } } } }
        const context: any = { groupViewportTranslation, zoomIdentity: identity, topologyLevelLabelSafeInset: 130,
            document: { querySelectorAll: () => [], getElementById: () => ({ querySelector: () => ({ getBoundingClientRect: () => ({ left: 625, top: 319, width: 100, height: 92 }) }) }) } }
        vm.createContext(context); vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe=Probe`, { target: ts.ScriptTarget.ES2018 }), context)
        const graph = new context.Probe(), transforms: any[] = []
        graph.nodeTagActive = '인프라스트럭처'; graph.d3nodes = new Map([['group', { x: 2000, y: 3000 }]])
        let origin = { left: 75, right: 1275, top: 65, bottom: 765 }
        graph.svg = { interrupt() {}, node: () => ({ __zoom: { x: 200, y: -300, k: .2 }, getBoundingClientRect: () => origin }), call: (_fn: any, value: any) => transforms.push(value) }
        graph.zoom = { transform() {} }; graph.cancelScheduledZoomFit = () => undefined
        graph.viewSize = () => ({ width: 1200, height: 700 }); graph.topologyLayoutCardWidth = () => 480; graph.topologyLayoutCardHeight = () => 440
        graph.zoomFitAfterRender = () => assert.fail('group expansion must not replace the retained camera with whole-scene Fit')
        graph.captureGroupViewport('group'); graph.fitAfterBranchChange()
        assert.equal(transforms.length, 0); assert(graph.branchViewportAnchor)
        origin = { left: 83, right: 1283, top: 73, bottom: 773 }
        graph.d3nodes.set('group', { x: 9000, y: 11000 }); graph.restoreGroupViewport()
        assert.equal(transforms[0].k, .2); assert.equal(transforms[0].x + 9000 * .2 + origin.left, 675); assert.equal(transforms[0].y + 11000 * .2 + origin.top, 365)
        graph.restoreGroupViewport(); assert.equal(transforms.length, 1)
    })
})
