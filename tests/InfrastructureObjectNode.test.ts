import { topologyTokens } from '../src/design-system/TopologyTokens'
import { isKubernetesTopologyData } from '../src/KubernetesInfrastructureEvidence'
import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { topologyCardDimensions, topologyNodePresentation } from '../src/TopologyNodePresentation'
import { topologyCardEdge } from '../src/TopologyEdgePresentation'
import { topologyObjectDensity, topologyObjectIconGeometry } from '../src/TopologyObjectField'
import { topologyStructureLayoutKey } from '../src/TopologyStructureCompare'

const source = fs.readFileSync(path.resolve(__dirname, '../src/InfrastructureObjectNode.tsx'), 'utf8')
const ast = ts.createSourceFile('Object.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const declarations = ast.statements.filter(ts.isVariableStatement).filter(statement =>
    statement.declarationList.declarations.some(d => ['pilotTypes', 'INFRASTRUCTURE_OBJECT_SIZE', 'INFRASTRUCTURE_OBJECT_GROUP_SIZE', 'INFRASTRUCTURE_OBJECT_GROUP_LAYOUT_SIZE', 'infrastructureObjectLayoutSize', 'infrastructureObjectNodeSize', 'infrastructureObjectNodeEnabled', 'infrastructureObjectNodeStatus'].includes(d.name.getText(ast))))
    .map(s => s.getText(ast).replace(/^export /, '')).join('\n')
const topology = ts.createSourceFile('Topology.tsx', fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const component = topology.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'Topology') as ts.ClassDeclaration
const names = ['usesInfrastructureObjectNode', 'usesCompactObjectNode', 'usesObjectFieldLayout', 'isObjectFieldContainer', 'objectFieldDensity', 'objectFieldStandalone', 'objectFieldIconGeometry', 'objectFieldStandaloneNameLines', 'topologyLayoutCardWidth', 'topologyLayoutCardHeight', 'topologyRenderedCardHeight', 'topologyEdgeBounds', 'topologyRouteFitsRenderedCards', 'componentDidUpdate', 'expandAllNodes', 'collapsedAggregationEnds', 'linkOriginalSourceID', 'linkOriginalTargetID']
const methods = component.members.filter(m => m.name && names.includes(m.name.getText(topology))).map(m => m.getText(topology)).join('\n')
function graph() {
    const context: any = { topologyTokens, topologyObjectDensity, topologyObjectIconGeometry, topologyStructureLayoutKey, isKubernetesTopologyData, topologyCardDimensions, WrapperType: { Group: 3, Hidden: 2 } }
    vm.createContext(context)
    vm.runInContext(ts.transpile(`${declarations}\nclass Graph { ${methods} }; this.Graph = Graph; this.status = infrastructureObjectNodeStatus`, { target: ts.ScriptTarget.ES2018 }), context)
    const result = new context.Graph()
    result.status = context.status
    Object.assign(result, { props: { infrastructureNodeView: 'objects-pilot' }, nodeTagActive: 'infrastructure',
        cardWidthCache: new WeakMap(), cardHeightCache: new WeakMap(), layerCardLayouts: new Map(), nodeGroup: new Map(), d3nodes: new Map(),
        topologyNodeDisplayName: (n: any) => n.data.id, topologyCardNetworkSummary: () => undefined })
    return result
}
const node = (type: string, extra: any = {}, group = false): any => ({ data: { id: type, type: group ? 3 : 1,
    wrapped: { id: type, data: { Type: type, Name: type, ...extra }, children: [], state: { expanded: false, selected: false } } } })

describe('Infrastructure object pilot boundaries and geometry', () => {
    it('only gives collapsed groups an aggregation endpoint for verified projections of real relations', () => {
        const g = graph()
        const leaf = node('nic').data.wrapped, peer = node('bridge').data.wrapped
        const group = node('nics', { IsTopologyGroup: true }, true).data.wrapped
        const original = { id: 'real', source: leaf, target: peer }
        g.collectedRelations = new Map([[original.id, original]])
        assert.deepEqual(Array.from(g.collapsedAggregationEnds(original)), [false, false])
        const projected = { ...original, source: group, data: { __sourceNodeID: leaf.id } }
        assert.deepEqual(Array.from(g.collapsedAggregationEnds(projected)), [true, false])
        assert.deepEqual(Array.from(g.collapsedAggregationEnds({ ...projected, id: 'unknown' })), [false, false])
        const summary = { ...projected, data: { __relationSummary: true, __summaryOriginalIDs: ['real'], __summaryMemberIDs: ['real'] } }
        assert.deepEqual(Array.from(g.collapsedAggregationEnds(summary)), [true, false])
        summary.data.__summaryMemberIDs.push('unverified')
        assert.deepEqual(Array.from(g.collapsedAggregationEnds(summary)), [false, false])
        group.state.expanded = true
        assert.deepEqual(Array.from(g.collapsedAggregationEnds(projected)), [false, false])
    })
    it('emphasizes actual standalone resources, never logical groups, nested members or Kubernetes', () => {
        const g = graph(); g.props.infrastructureNodeView = 'objects'
        const host = node('host'), bridge = node('bridge'), vm = node('libvirt'), nic = node('device'), group = node('vms', {}, true)
        ;[host, bridge, vm, nic, group].forEach(n => g.d3nodes.set(n.data.id, n))
        bridge.parent = host; bridge.data.wrapped.parent = host.data.wrapped
        nic.parent = vm; nic.data.wrapped.parent = vm.data.wrapped
        group.data.wrapped.state.expanded = true
        g.nodeGroup.set(vm.data.id, group.data)
        assert.equal(g.objectFieldStandalone(host), true)
        assert.equal(g.objectFieldStandalone(bridge), true, 'Host Region is not a member group')
        assert.equal(g.objectFieldStandalone(group), false)
        assert.equal(g.objectFieldStandalone(vm), false)
        assert.equal(g.objectFieldStandalone(nic), false, 'a grouped member subtree keeps compact geometry')
        assert.equal(g.objectFieldIconGeometry(bridge).diameter, 88)
        group.data.wrapped.state.expanded = false
        assert.equal(g.objectFieldStandalone(vm), true)
        g.nodeTagActive = 'kubernetes'
        assert.equal(g.objectFieldStandalone(host), false)
    })
    it('uses a single standalone name line when the next row/frame needs the space', () => {
        const g = graph(); g.props.infrastructureNodeView = 'objects'
        const bridge = node('bridge'), next = node('vlan')
        Object.assign(bridge, { x: 200, y: 100 }); Object.assign(next, { x: 200, y: 244 })
        g.d3nodes.set('bridge', bridge); g.d3nodes.set('vlan', next)
        assert.equal(g.objectFieldStandaloneNameLines(bridge, 344), 1)
        next.y = 420
        assert.equal(g.objectFieldStandaloneNameLines(bridge, 344), 2)
    })
    it('uses the occupied header, not an entire enclosure, as a relationship obstacle', () => {
        const g = graph(), group = node('device', {}, true)
        g.props.infrastructureNodeView = 'objects'; group.data.wrapped.state.expanded = true
        g.objectFieldPlan = { regions: new Map([['device', { left: 100, right: 2500, top: 200, bottom: 900 }]]) }
        const bounds = g.topologyEdgeBounds(group)
        assert.equal(bounds.width, 420)
        assert.equal(bounds.x - bounds.width / 2, 100)
        assert.equal(bounds.height, topologyTokens.fieldGroup.headerHeight)
    })
    it('uses dense sizes inside expanded groups, not for all children of a busy host', () => {
        const g = graph(), host = node('host'), bridge = node('bridge'), vm = node('libvirt'), group = node('vm-group', {}, true)
        g.props.infrastructureNodeView = 'objects'
        host.data.wrapped.children = Array(100).fill(bridge.data.wrapped)
        bridge.data.wrapped.parent = host.data.wrapped
        group.data.wrapped.children = Array(37).fill(vm.data.wrapped)
        group.data.wrapped.state.expanded = true
        g.d3nodes = new Map([['host', host]])
        g.nodeGroup = new Map([['libvirt', { wrapped: group.data.wrapped }]])
        assert.equal(g.objectFieldDensity(bridge), 'regular')
        assert.equal(g.objectFieldDensity(vm), 'dense')
        group.data.wrapped.state.expanded = false
        assert.equal(g.objectFieldDensity(vm), 'regular')
        const workload = node('deployment', { Manager: 'k8s' }), pod = node('pod', { Manager: 'k8s' })
        workload.data.wrapped.children = Array(100).fill(pod.data.wrapped)
        workload.data.wrapped.state.expanded = true
        pod.data.wrapped.parent = workload.data.wrapped
        g.nodeTagActive = 'kubernetes'; g.props.kubernetesNodeView = 'objects'
        g.d3nodes.set('deployment', workload)
        assert.equal(g.objectFieldDensity(pod), 'cells')
    })
    it('shares the compact renderer footprint with Kubernetes only in its explicit mode', () => {
        const g = graph(); g.nodeTagActive = 'kubernetes'; g.props.kubernetesNodeView = 'objects'
        for (const type of ['cluster', 'node', 'namespace', 'deployment', 'replicaset', 'pod', 'service', 'endpointslice', 'persistentvolumeclaim', 'persistentvolume']) {
            for (const group of [false, true]) {
                const n = node(type, { Manager: 'k8s' }, group)
                assert.equal(g.usesCompactObjectNode(n), true)
                assert.equal(g.topologyLayoutCardWidth(n), group ? 160 : 360)
                assert.equal(g.topologyLayoutCardHeight(n), group ? 144 : 112)
                assert.equal(g.topologyRenderedCardHeight(n), 136)
                n.data.wrapped.state.selected = true
                assert.equal(g.topologyLayoutCardWidth(n), group ? 160 : 360)
            }
        }
        g.props.kubernetesNodeView = 'cards'
        assert.equal(g.usesCompactObjectNode(node('pod', { Manager: 'k8s' })), false)
        g.relationshipExplorer = {}; assert.equal(g.usesCompactObjectNode(node('pod', { Manager: 'k8s' })), true)
    })
    it('uses a narrow closed group and restores its header footprint without zoom-dependent layout', () => {
        const g = graph(); g.props.infrastructureNodeView = 'objects'
        const n = node('vlan', {}, true)
        for (const scale of [.33, .55, 1]) {
            g.currentZoom = () => scale
            assert.equal(g.topologyLayoutCardWidth(n), 160)
            n.data.wrapped.state.expanded = true
            assert.equal(g.topologyLayoutCardWidth(n), 360)
            n.data.wrapped.state.expanded = false
        }
    })
    it('distinguishes real Kubernetes containers from empty resources and ordinary pods', () => {
        const g = graph(); g.nodeTagActive = 'kubernetes'; g.props.kubernetesNodeView = 'objects'
        const ns = node('namespace', { Manager: 'k8s' })
        assert.equal(g.topologyLayoutCardWidth(ns), 360)
        ns.data.wrapped.children.push(node('deployment').data.wrapped)
        assert.equal(g.topologyLayoutCardWidth(ns), 160)
        ns.data.wrapped.state.expanded = true
        assert.equal(g.topologyLayoutCardWidth(ns), 360)
        assert.equal(g.topologyLayoutCardWidth(node('pod', { Manager: 'k8s' })), 360)
    })
    it('anchors whole-scene object expansion to the selected resource without changing cards or Kubernetes', () => {
        const g = graph(), host = node('host'), selected = node('libvirt')
        selected.data.wrapped.state.selected = true
        host.x = 400; selected.x = 5000
        const captured: string[] = []
        Object.assign(g, { d3nodes: new Map([['host', host], ['libvirt', selected]]),
            root: { state: {}, children: [host.data.wrapped, selected.data.wrapped] }, groupStates: new Map(),
            svg: { node: () => ({ __zoom: { x: 0, y: 0, k: .55 } }) }, viewSize: () => ({ width: 1200, height: 700 }),
            isHostSubtreeRoot: (n: any) => n === host,
            captureGroupViewport: (id: string) => captured.push(id), normalizeTree() {}, resetCacheAndRenderTree() {}, fitAfterBranchChange() {} })
        g.props.infrastructureNodeView = 'objects'; g.expandAllNodes()
        assert.deepEqual(captured, ['libvirt'])
        assert.equal(host.data.wrapped.state.expanded, true)
        g.props.infrastructureNodeView = 'cards'; g.expandAllNodes()
        g.props.infrastructureNodeView = 'objects'; g.nodeTagActive = 'kubernetes'; g.expandAllNodes()
        assert.deepEqual(captured, ['libvirt'])
    })
    it('labels a vNIC by its resource type even when it inherits its VM layout weight', () => {
        for (const weight of [7060, 7070, 7080]) {
            const nic = node('tuntap').data.wrapped
            nic.parent = node('libvirt').data.wrapped; nic.getWeight = () => weight
            assert.equal(topologyNodePresentation(nic, { name: 'vnet0' }).kind, '가상 NIC')
        }
    })
    it('unifies every infrastructure type and group while excluding Kubernetes, hidden wrappers and the root', () => {
        const g = graph(); g.props.infrastructureNodeView = 'objects'
        for (const type of ['switch', 'switchport', 'host', 'libvirt', 'device', 'bond', 'vlan', 'bridge', 'ovsbridge',
            'tun', 'tuntap', 'ovsport', 'internal', 'dummy', 'future-resource']) {
            for (const group of [false, true]) {
                const n = node(type, {}, group), before = JSON.stringify(n)
                assert.equal(g.usesInfrastructureObjectNode(n), true)
                assert.equal(g.topologyLayoutCardWidth(n), group ? 160 : 360)
                assert.equal(g.topologyLayoutCardHeight(n), group ? 144 : 112)
                n.data.wrapped.state.expanded = true; n.data.wrapped.state.groupFullSize = true
                assert.equal(g.topologyLayoutCardHeight(n), group ? 144 : 112)
                n.data.wrapped.state.expanded = false; delete n.data.wrapped.state.groupFullSize
                assert.equal(JSON.stringify(n), before)
                for (const manager of ['k8s', 'K8S', 'kubernetes']) assert.equal(g.usesInfrastructureObjectNode(node(type, { Manager: manager }, group)), false)
            }
        }
        const hidden = node('host'); hidden.data.type = 2
        assert.equal(g.usesInfrastructureObjectNode(hidden), false)
        const root = node('host'); g.root = root.data.wrapped
        assert.equal(g.usesInfrastructureObjectNode(root), false)
        g.nodeTagActive = 'kubernetes'
        assert.equal(g.usesInfrastructureObjectNode(node('host')), false)
    })
    it('keeps group findings separate from actual object health and LLDP discovery', () => {
        const g = graph(), status = { tone: 'normal', label: '이상 없음', description: 'collected' }
        assert.strictEqual(g.status({ status }), status)
        const group = { group: true, status, children: { total: 8, critical: 0, warning: 0, normal: 6, inactive: 2 } }
        assert.equal(g.status(group).tone, 'unknown')
        assert.equal(g.status(group).label, '하위 이상 0')
        assert.equal(g.status({ ...group, children: { ...group.children, critical: 2, warning: 1 } }).label, '하위 이상 3')
        assert.equal(g.status({ ...group, children: { ...group.children, critical: 2 } }).tone, 'critical')
        assert.equal(g.status({ ...group, lldpDiscoveryCount: 8 }).label, 'LLDP 발견')
        assert.equal(g.status({ ...group, lldpDiscoveryCount: 8 }).tone, 'unknown')
    })
    it('relayouts once on view changes and retains the existing selection and group state', () => {
        const g = graph(), selected = node('host'), groups = new Map([['group', { expanded: true }]])
        selected.data.wrapped.state.selected = true
        let layouts = 0, dismissed = 0
        Object.assign(g, { groups, nodes: new Map([['host', selected.data.wrapped]]),
            infrastructureCompactPlan: { rows: ['large-card-row'] }, infrastructureCompactKey: 'cards',
            infrastructureCompactVMKey: 'cards-vms', infrastructureSceneLayout: { width: 1000 },
            relayoutInfrastructureVMs: () => layouts++, hoverPreview: { hide: () => dismissed++ } })
        g.componentDidUpdate({ ...g.props, infrastructureNodeView: 'cards' })
        assert.equal(layouts, 1); assert.equal(dismissed, 1)
        assert.strictEqual(g.groups, groups); assert.equal(g.nodes.get('host').state.selected, true)
        assert.equal(g.infrastructureCompactPlan, undefined); assert.equal(g.infrastructureCompactKey, '')
        assert.equal(g.infrastructureCompactVMKey, ''); assert.equal(g.infrastructureSceneLayout, undefined)
        assert.equal(g.infrastructurePresentationChangePending, true, 'carry instant geometry commit through the worker resume')
        g.componentDidUpdate({ ...g.props })
        assert.equal(layouts, 1); assert.equal(dismissed, 1)
    })
    it('requires explicit opt-in and limits the pilot to concrete infrastructure objects', () => {
        const g = graph()
        for (const type of ['host', 'libvirt', 'device', 'bond', 'bridge', 'ovsbridge', 'vlan', 'tun', 'tuntap']) {
            const n = node(type), original = JSON.stringify(n)
            assert.equal(g.usesInfrastructureObjectNode(n), true)
            assert.equal(g.topologyLayoutCardWidth(n), 360)
            assert.equal(g.topologyLayoutCardHeight(n), 112)
            assert.equal(JSON.stringify(n), original, 'presentation must not change resources, parents or selection')
            assert.equal(g.usesInfrastructureObjectNode(node(type, {}, true)), false)
            assert.equal(g.usesInfrastructureObjectNode(node(type, { IsTopologyGroup: true })), false)
            assert.equal(g.usesInfrastructureObjectNode(node(type, { Manager: 'K8S' })), false)
        }
        for (const type of ['switch', 'switchport', 'unknown', 'pod', 'namespace']) assert.equal(g.usesInfrastructureObjectNode(node(type)), false)
        g.props.infrastructureNodeView = undefined
        assert.equal(g.usesInfrastructureObjectNode(node('host')), false)
        g.props.infrastructureNodeView = 'objects-pilot'; g.nodeTagActive = 'kubernetes'
        assert.equal(g.usesInfrastructureObjectNode(node('host')), false)
    })
    it('keeps dimensions stable across zoom, state and selection and restores the exact legacy geometry', () => {
        const g = graph(), n = node('host')
        for (const scale of [.1, .2, .55, 1, 2]) for (const selected of [false, true]) {
            g.currentZoom = () => scale; n.data.wrapped.state.selected = selected; n.data.wrapped.data.State = selected ? 'ERROR' : 'UP'
            assert.equal(g.topologyLayoutCardWidth(n), 360); assert.equal(g.topologyLayoutCardHeight(n), 112)
        }
        g.props.infrastructureNodeView = 'cards'
        const legacy = topologyCardDimensions(n.data.wrapped)
        assert.equal(g.topologyLayoutCardWidth(n), legacy.width)
        assert.equal(g.topologyLayoutCardHeight(n), legacy.height)
        g.props.infrastructureNodeView = 'objects-pilot'
        assert.equal(g.topologyLayoutCardWidth(n), 360); assert.equal(g.topologyLayoutCardHeight(n), 112)
    })
    it('reserves established layout slots while using the larger optical box for route avoidance', () => {
        const g = graph(), host = node('host'), group = node('libvirt', {}, true)
        g.props.infrastructureNodeView = 'objects'
        g.d3nodes = new Map([['host', host], ['group', group]])
        const before = JSON.stringify([host, group])
        assert.equal(g.topologyLayoutCardHeight(group), 144)
        assert.equal(g.topologyRenderedCardHeight(group), 136)
        assert.equal(g.topologyEdgeBounds(group).height, 136)
        assert.equal(g.topologyRouteFitsRenderedCards('host', 'group'), false)
        assert.equal(g.topologyRouteFitsRenderedCards('host', 'host'), false)
        assert.equal(JSON.stringify([host, group]), before)
    })
    it('clips mixed card/object links to each visible border in both directions', () => {
        const g = graph(), host = node('host'), group = node('libvirt', {}, true)
        const a = { x: 20, y: 50, width: g.topologyLayoutCardWidth(host), height: g.topologyRenderedCardHeight(host) }
        const b = { x: 100, y: 1000, width: g.topologyLayoutCardWidth(group), height: g.topologyRenderedCardHeight(group) }
        for (const [start, end] of [[a, b], [b, a]]) {
            const route = topologyCardEdge(start, end)
            const nums = route.match(/-?[\d.]+/g)!.map(Number), direction = end.y > start.y ? 1 : -1
            assert.equal(nums[0], start.x); assert.equal(nums[1], start.y + start.height / 2 * direction)
            assert.equal(nums[nums.length - 2], end.x); assert.equal(nums[nums.length - 1], end.y - end.height / 2 * direction)
        }
    })
})
