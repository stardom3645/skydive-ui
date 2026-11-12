import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'

describe('Relationship Explorer initial camera', () => {
    it('reserves the final visible detail width throughout its opening transition', () => {
        const ast = ts.createSourceFile('Topology.tsx', fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const cls = ast.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'Topology') as ts.ClassDeclaration
        const method = cls.members.find(member => member.name?.getText(ast) === 'applyZoomFit')!.getText(ast)
        let width = 0, hidden = false, transform: any
        const paper = {}, panel = { firstElementChild: paper, getBoundingClientRect: () => ({ left: 1585 - width, right: 1585, width }) }
        const context: any = { topologyLevelLabelSafeInset: 130, animDuration: 0,
            zoomIdentity: { translate: (x: number, y: number) => ({ scale: (k: number) => ({ x, y, k }) }) },
            getComputedStyle: (e: any) => e === paper ? { visibility: hidden ? 'hidden' : 'visible', marginRight: '12px' }
                : { getPropertyValue: () => '500px' }, document: { querySelectorAll: () => [panel] } }
        vm.runInNewContext(ts.transpile(`class Probe { ${method} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
        const graph = new context.Probe()
        graph.relationshipExplorer = {}; graph.props = {}; graph.nodeTagActive = 'infrastructure'
        graph.gNodes = { node: () => ({}) }; graph.d3nodes = new Map()
        graph.renderedNodeBounds = () => ({ x: -180, y: 184, width: 360, height: 664 })
        graph.viewSize = () => ({ width: 1489, height: 836 })
        graph.svgDiv = { querySelector: () => ({ getBoundingClientRect: () => ({ right: 570 }) }) }
        const transition = { duration: () => transition, call: (_fn: any, value: any) => { transform = value } }
        graph.svg = { node: () => ({ getBoundingClientRect: () => ({ left: 96 }) }), transition: () => transition }
        graph.zoom = { transform() {} }
        const values: number[] = []
        for (width of [0, 128, 512]) { graph.applyZoomFit(undefined, .8, .28); values.push(transform.x); assert.ok(96 + transform.x + 180 * transform.k < 1073 - 16) }
        assert.deepEqual(values, [725.5, 725.5, 725.5])
        hidden = true; graph.applyZoomFit(undefined, .8, .28); assert.ok(transform.x > values[0])
    })
})
