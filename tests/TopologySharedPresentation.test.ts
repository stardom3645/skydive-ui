import * as assert from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { topologyGroupRegions, topologyHostLanePath, TopologyGroupRegion, TopologyRegionBand } from '../src/TopologyGroupRegions'
import { topologyLaneBounds, topologyLaneSeparators } from '../src/TopologyLaneSpacing'
import { topologyNodePresentation } from '../src/TopologyNodePresentation'

describe('Namespace summary badge rendering', () => {
    it('renders the existing child badge rail for real namespaces while leaving virtual group cards alone', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/TopologyNodeCard.tsx'), 'utf8')
        const ast = ts.createSourceFile('TopologyNodeCard.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const declarations: ts.VariableDeclaration[] = []
        ast.statements.filter(ts.isVariableStatement).forEach(statement => declarations.push(...Array.from(statement.declarationList.declarations)))
        const declaration = declarations.find(declaration => declaration.name.getText(ast) === 'TopologyNodeCard')!
        const context: any = {
            React: { memo: (component: any) => component, Fragment: 'fragment', createElement: (type: any, props: any, ...children: any[]) => ({ type, props, children }) },
            ConfigProvider: 'config', TopologyTypeIcon: 'icon', TopologyVMIcons: 'vm-icons', OverflowTooltip: 'overflow-tooltip', TopologyCardTooltip: 'tooltip', TopologyObjectStatusBadge: 'status',
            TopologyGroupHeaderSummary: 'summary', TopologyResourceGroupSummary: 'resource-summary', TopologyMetricChip: 'metric', TopologyStatusBadgeRail: 'badges', TOPOLOGY_STATUS_BADGE_RADIUS: 27
        }
        vm.createContext(context)
        vm.runInContext(ts.transpile(`this.Card = ${declaration.initializer!.getText(ast)}`, { target: ts.ScriptTarget.ES2018, jsx: ts.JsxEmit.React }), context)
        const namespace: any = { id: 'namespace', data: { Type: 'namespace', Name: 'kube-system', Manager: 'k8s', K8s: { Extra: { Status: { Phase: 'Active' } } } }, state: {}, children: [] }
        namespace.children.push({ id: 'workload', data: { Type: 'deployment', Manager: 'k8s', K8s: { Extra: { Spec: { Replicas: 1 }, Status: { ReadyReplicas: 1, AvailableReplicas: 1 } } } }, state: {}, children: [], parent: namespace })
        const model = topologyNodePresentation(namespace, { name: 'kube-system' })
        const rail = context.Card({ model, icon: '' }).children[1]
        assert.equal(model.group, true)
        assert.equal(rail.type, 'badges')
        assert.strictEqual(rail.props.badges, model.badges)
        assert.equal(rail.props.badges.reduce((sum: number, badge: any) => sum + badge.count, 0), 1)
        assert.equal(context.Card({ model: { ...model, namespaceSummary: false }, icon: '' }).children[1], false)
    })
})

describe('Kubernetes virtual group presentation', () => {
    it('limits the new presentation to virtual Kubernetes groups and keeps inactive counts separate from the three principal states', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/TopologyNodeCard.tsx'), 'utf8')
        const ast = ts.createSourceFile('TopologyNodeCard.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const declarations: ts.VariableDeclaration[] = []
        ast.statements.filter(ts.isVariableStatement).forEach(statement => declarations.push(...Array.from(statement.declarationList.declarations)))
        const context: any = {
            React: { memo: (component: any) => component, Fragment: 'fragment', createElement: (type: any, props: any, ...children: any[]) => ({ type, props, children }) },
            ConfigProvider: 'config', TopologyTypeIcon: 'icon', TopologyVMIcons: 'vm-icons', OverflowTooltip: 'overflow-tooltip', TopologyCardTooltip: 'tooltip', TopologyObjectStatusBadge: 'status',
            TopologyMetricChip: 'metric', TopologyStatusBadgeRail: 'badges', TOPOLOGY_STATUS_BADGE_RADIUS: 27
        }
        vm.createContext(context)
        for (const name of ['TopologyGroupHeaderSummary', 'TopologyLinkStateSummary', 'TopologyResourceGroupSummary', 'TopologyNodeCard']) {
            const declaration = declarations.find(declaration => declaration.name.getText(ast) === name)!
            vm.runInContext(ts.transpile(`this.${name} = ${declaration.initializer!.getText(ast)}`, { target: ts.ScriptTarget.ES2018, jsx: ts.JsxEmit.React }), context)
        }
        const counts = Object.freeze({ total: 10, normal: 3, warning: 4, critical: 1, inactive: 2 })
        const base: any = { width: 580, height: 478, size: 'large', name: '클러스터 그룹', kind: '클러스터', group: true, namespaceSummary: false,
            infrastructure: false, children: counts, metrics: [], badges: [], status: { tone: 'normal' } }
        const article = (model: any) => context.TopologyNodeCard({ model, icon: '' }).children[0].children[0].children[0]
        assert.ok(article(base).props.className.includes('is-kubernetes-resource-group'))
        assert.ok(!article({ ...base, infrastructure: true }).props.className.includes('is-kubernetes-resource-group'))
        assert.ok(!article({ ...base, namespaceSummary: true }).props.className.includes('is-kubernetes-resource-group'))
        assert.ok(!article({ ...base, group: false }).props.className.includes('is-kubernetes-resource-group'))
        const summary = context.TopologyResourceGroupSummary({ model: base })
        const distribution = summary.children[1].children[1]
        assert.equal(distribution.props.separateInactive, true)
        assert.equal(summary.children[2], false)
        const states = context.TopologyGroupHeaderSummary(distribution.props)
        const principal = states.children[1].children[0]
        assert.deepEqual(Array.from(principal, (state: any) => state.children[0].children[2].children[0]), [3, 4, 1])
        assert.equal(states.children[2].children[0].children[1].children[0], 2)
        const infrastructure = { ...base, infrastructure: true, height: 416, linkStates: { up: 4, down: 6, unknown: 2 } }
        assert.ok(article(infrastructure).props.className.includes('is-infrastructure-resource-group'))
        assert.ok(!article(base).props.className.includes('is-infrastructure-resource-group'))
        assert.ok(!article({ ...infrastructure, group: false }).props.className.includes('is-infrastructure-resource-group'))
        const infrastructureSummary = context.TopologyResourceGroupSummary({ model: infrastructure })
        assert.equal(infrastructureSummary.children[1].children[1].props.separateInactive, true)
        assert.equal(infrastructureSummary.children[1].children[1].props.normalLabel, '이상 없음')
        assert.strictEqual(infrastructureSummary.children[2].props.states, infrastructure.linkStates)
        assert.equal(infrastructureSummary.children[1].children[2], false, 'operation counts occupy their own footer')
        const infraStates = context.TopologyGroupHeaderSummary(infrastructureSummary.children[1].children[1].props)
        assert.equal(infraStates.children[1].children[0].length, 3, 'inactive resources do not create a fourth principal column')
        assert.equal(infraStates.children[2].children[0].children[1].children[0], 2)
    })
})

// Exercise the production rendering entry point, including layer decisions;
// testing only the geometry helper would miss a Kubernetes-only render gate.
function rendererProbe() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
    const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const component = ast.statements.find(n => ts.isClassDeclaration(n) && n.name!.text === 'Topology') as ts.ClassDeclaration
    const method = component.members.find(n => n.name?.getText(ast) === 'renderTopologyGroupRegions')!
    const context: any = { topologyGroupRegions, topologyHostLanePath, WrapperType: { Normal: 1, Hidden: 2, Group: 3 },
        topologyGroupStackOffset: 28, topologyGroupFullyExpanded: () => false }
    vm.createContext(context)
    vm.runInContext(ts.transpile(`class Probe { ${method.getText(ast)} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
    const probe = new context.Probe()
    let rendered: TopologyGroupRegion[] = []
    let railPaths: string[] = []
    let railBounds: TopologyRegionBand[] = []
    const rails: any = {
        data: (getBounds: (region: TopologyGroupRegion) => TopologyRegionBand[]) => {
            railBounds = ([] as TopologyRegionBand[]).concat(...railRegions.map(getBounds))
            return rails
        },
        enter: () => rails, insert: () => rails, merge: () => rails,
        attr: (name: string, value: (bounds: TopologyRegionBand) => string) => {
            if (name === 'd') railPaths = railBounds.map(value)
            return rails
        }
    }
    let railRegions: TopologyGroupRegion[] = []
    const join: any = {
        data: (regions: TopologyGroupRegion[]) => { rendered = regions; return join },
        filter: (predicate: (region: TopologyGroupRegion) => boolean) => { railRegions = rendered.filter(predicate); return join },
        selectAll: () => rails,
        select: () => join, exit: () => join, remove: () => join, enter: () => join,
        append: () => join, merge: () => join, attr: () => join, classed: () => join, style: () => join, text: () => join,
        transition: () => join, duration: () => join
    }
    probe.g = { classed: () => probe.g }
    probe.gGroupRegions = { selectAll: () => join }
    probe.root = {}
    probe.topologyNodeDisplayName = (node: any) => node.data.id
    probe.updateTopologyHostCaptions = () => {}
    probe.renderKubernetesNamespaceRegions = () => {}
    probe.topologyLaneItem = () => ({ above: 41, below: 0 })
    probe.motionDuration = () => 0
    const branch = (id: string, type: string, x = 0) => {
        const root = { data: { id, type: 1, wrapped: { data: { Type: type }, state: { expanded: true } } }, x, y: 0 }
        const child = { data: { id: id + '-child', type: 1, wrapped: { state: { expanded: true } } }, parent: root, x, y: 200 }
        return [root, child]
    }
    const render = (tag: string, nodes: any[]) => {
        probe.nodeTagActive = tag
        probe.d3nodes = new Map(nodes.map(node => [node.data.id, node]))
        probe.renderTopologyGroupRegions(() => 360, () => 92)
        return rendered
    }
    return { branch, render, railPaths: () => railPaths }
}

describe('Shared topology presentation', () => {
    it('keeps the same packed bounds while refining only Infrastructure host frames and retaining switch surfaces', () => {
        const { branch, render, railPaths } = rendererProbe()
        const nodes = [...branch('a', 'host'), ...branch('b', 'switch', 1000)]
        const before = JSON.stringify(nodes)
        const expected = render('infrastructure', nodes)
        assert.strictEqual(expected.length, 2)
        assert.equal((expected[0].path.match(/ C /g) || []).length, 4)
        assert.strictEqual(expected[0].clipPath, undefined)
        assert.deepStrictEqual(railPaths(), [topologyHostLanePath(expected[0].bounds!)])
        const clusters = [...branch('a', 'cluster'), ...branch('b', 'switch', 1000)]
        const kube = render('kubernetes', clusters)
        assert.deepStrictEqual(railPaths(), [])
        assert.deepStrictEqual(kube.map(r => [r.id, r.bounds, r.nodeIDs]), expected.map(r => [r.id, r.bounds, r.nodeIDs]))
        assert.notEqual(kube[0].path, expected[0].path)
        assert.equal(kube[1].path, expected[1].path)
        assert.deepStrictEqual(render('인프라스트럭처', nodes), expected)
        assert.strictEqual(JSON.stringify(nodes), before)
    })

    it('replaces the previous layer surfaces and clears them when its visible roots collapse', () => {
        const { branch, render, railPaths } = rendererProbe()
        assert.deepStrictEqual(render('kubernetes', branch('cluster', 'cluster')).map(region => region.id), ['cluster'])
        const host = branch('host', 'host')
        host[1].data.type = 3
        host[1].data.wrapped.state.expanded = false
        assert.deepStrictEqual(render('인프라스트럭처', host).map(region => region.id), ['host'])
        assert.equal(railPaths().length, 1)
        host[0].data.wrapped.state.expanded = false
        assert.deepStrictEqual(render('인프라스트럭처', [host[0]]), [])
        assert.deepStrictEqual(railPaths(), [])
        assert.deepStrictEqual(render('kubernetes', []), [])
    })
})

describe('Search layer-switch animation lifecycle', () => {
    it('ignores an old transition callback after its level label was removed', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const component = ast.statements.find(n => ts.isClassDeclaration(n) && n.name!.text === 'Topology') as ts.ClassDeclaration
        const method = component.members.find(n => n.name?.getText(ast) === 'showLevelLabel')!
        const context: any = {}; vm.createContext(context)
        vm.runInContext(ts.transpile(`class Probe { ${method.getText(ast)} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
        const probe = new context.Probe()
        const selection: any = { filter: () => selection, empty: () => true }
        probe.gLevelLabels = { selectAll: () => selection }
        assert.doesNotThrow(() => probe.showLevelLabel({ weight: 7080, bb: { height: 400, y: 100 } }))
    })
})

describe('Topology layer guide and spotlight geometry', () => {
    it('uses the current visual rows even when a nested port appears above lower-numbered layers', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const component = ast.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
        const names = ['renderLevels', 'updateLevelRects', 'levelRect']
        const methods = component.members.filter(member => names.includes(member.name?.getText(ast) ?? ''))
            .map(member => member.getText(ast)).join('\n')
        const context: any = { topologyLaneBounds, topologyLaneSeparators, virtualRouterIconPath: '' }
        vm.createContext(context)
        vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
        const graph = new context.Probe()
        const selection: Record<string, () => unknown> = {}
        for (const method of ['selectAll', 'select', 'remove', 'style', 'data', 'enter', 'exit', 'append',
            'attr', 'text', 'merge', 'classed', 'each', 'interrupt', 'transition', 'duration', 'on']) {
            selection[method] = () => selection
        }
        const systemVM = { weight: 7060, y: 680, height: 100, above: 0, below: 0 }
        const labelRows: number[] = [], spotlightRows: number[] = []
        const labelSelection = { ...selection, data: (rows: Array<{ weight: number; bb: { y: number } }>) => {
            labelRows.push(rows.find(row => row.weight === 7060)!.bb.y)
            return selection
        } }
        Object.assign(graph, {
            invalidated: true,
            svgDiv: { clientWidth: 1000 }, gLevels: selection,
            gLevelLabels: { ...selection, selectAll: () => labelSelection },
            sceneSizeX: () => [0, 200],
            levelNodes: () => [{ weight: 5040, nodes: [{ ...systemVM, weight: 5040, y: 200 }] },
                { weight: 7060, nodes: [systemVM] },
                { weight: 7080, nodes: [{ ...systemVM, weight: 7080, y: 1460 }] },
                { weight: 7090, nodes: [{ ...systemVM, weight: 7090, y: 440 }] }],
            topologyLaneItem: (item: typeof systemVM) => item,
            usesLevelSpotlight: () => true, usesSeamlessLayerGuide: () => false,
            renderLayerSpotlight: () => spotlightRows.push(graph.levelRects.find((row: { weight: number }) => row.weight === 7060).bb.y),
            updateLevelLabelBackdrop: () => undefined, updateLevelLabelActiveClass: () => undefined,
            motionDuration: () => 0
        })

        graph.renderLevels()
        graph.invalidated = false
        systemVM.y += 520
        graph.renderLevels()
        assert.deepStrictEqual(labelRows, [606, 1126])
        assert.deepStrictEqual(spotlightRows, labelRows)
        const userVMRow = graph.levelRects.find((row: { weight: number }) => row.weight === 7080)
        assert.equal(userVMRow.bb.height, 148)
    })
})
