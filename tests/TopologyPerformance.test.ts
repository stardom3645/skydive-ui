import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { topologyResourceMetrics, createTopologyResourceMetricsIndex } from '../src/TopologyResourceMetrics'
import { topologyHierarchyEdgeIDs } from '../src/TopologyEdgePresentation'

const node = (id: string, type: string, parent?: any): any => {
    const value: any = { id, parent: parent || null, children: [], state: {}, data: { Name: id, Type: type, Manager: 'k8s',
        K8s: { Namespace: 'app', Extra: { ObjectMeta: { UID: id }, Status: { Phase: 'Running' } } } } }
    if (parent) { parent.children.push(value)
        value.data.K8s.Extra.ObjectMeta.OwnerReferences = [{ UID: parent.id, Name: parent.id, Kind: parent.data.Type, Controller: true }] }
    return value
}
function probe(names: string[], context: any = {}) {
    const file = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
    const ast = ts.createSourceFile('Topology.tsx', file, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const component = ast.statements.filter(ts.isClassDeclaration).find(value => value.name?.text === 'Topology')!
    const source = component.members.filter(member => member.name && names.includes(member.name.getText(ast)))
        .map(member => member.getText(ast)).join('\n')
    vm.createContext(context)
    vm.runInContext(ts.transpile(`class Probe { ${source} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
    return new context.Probe()
}

describe('Viewport actions during asynchronous placement', () => {
    it('moves lane labels without rewriting their text, icons or accessibility attributes, but refreshes a changed layout', () => {
        const graph = probe(['showLevelLabel'], { topologyLevelLabelSafeInset: 130, layerGuideIconPixels: 24,
            layerGuideCompactHeight: 40 }), writes: any[] = [], element = {}
        const label: any = { empty: () => false, node: () => element, filter: () => label,
            select: () => label, interrupt: () => label }
        for (const name of ['attr', 'style', 'classed', 'text']) label[name] = (...args: any[]) => { writes.push([name, ...args]); return label }
        graph.gLevelLabels = { selectAll: () => label }
        const layout = { visible: true, compact: false, expandedHeight: 70, members: [7080] }
        graph.levelGuideLayout = new Map([[7080, layout]]); graph.levelGuidePaintKeys = new WeakMap()
        graph.weightTitles = new Map([[7080, 'VM']]); graph.absTransformX = 0; graph.levelLabelScale = () => 5
        graph.prepareLevelLabel = () => ({ key: 'VM', titleY: 0, titleHeight: 20, iconY: 0, iconHeight: 24 })
        graph.showLevelLabel({ weight: 7080, bb: { y: 100, height: 400 } })
        writes.length = 0; graph.absTransformX = 20
        graph.showLevelLabel({ weight: 7080, bb: { y: 100, height: 400 } })
        assert.equal(writes.length, 1); assert.equal(writes[0][1], 'transform')
        layout.visible = false
        graph.showLevelLabel({ weight: 7080, bb: { y: 100, height: 400 } })
        assert(writes.some(write => write[1] === 'aria-hidden' && write[2] === 'true'))
    })
    it('paints only the latest pan once per frame, skips scale-only work, and flushes the final pointer position', () => {
        const frames = new Map<number, () => void>(); let id = 0, labels = 0, captions = 0, terminals = 0
        const transforms: string[] = []
        const graph = probe(['scheduleViewportPaint', 'flushViewportPaint'], { window: {
            requestAnimationFrame: (callback: () => void) => { frames.set(++id, callback); return id },
            cancelAnimationFrame: (key: number) => frames.delete(key)
        } })
        graph.g = { attr: (_key: string, value: string) => transforms.push(value), classed: () => undefined, style: () => undefined }
        graph.showAllLevelLabels = () => labels++
        graph.updateTopologyEdgeMarkers = () => terminals++
        graph.viewportCaptionScale = .2
        graph.updateTopologyHostCaptions = () => { captions++; graph.viewportCaptionScale = .15 }
        const point = (x: number, k = .2) => ({ x, y: 0, k, toString: () => `${x}:${k}` })
        for (let x = 0; x < 60; x++) graph.scheduleViewportPaint(point(x))
        assert.equal(frames.size, 1); assert.equal(transforms.length, 0)
        const callback = frames.values().next().value!; frames.clear(); callback()
        assert.deepEqual(transforms, ['59:0.2']); assert.equal(labels, 1); assert.equal(captions, 0)
        graph.scheduleViewportPaint(point(100, .15)); graph.flushViewportPaint()
        assert.equal(frames.size, 0); assert.equal(captions, 1); assert.equal(terminals, 1)
        assert.deepEqual(transforms, ['59:0.2', '100:0.15'])
        graph.flushViewportPaint(); assert.equal(labels, 2)
    })
    it('does not erase cached Infrastructure paths when switching to Kubernetes', () => {
        const graph = probe(['updateInfrastructureTrafficRoutes'])
        const cached = new Map([['relation:actual', { path: 'M0,0L0,100' }]])
        Object.assign(graph, { nodeTagActive: 'kubernetes', infrastructureTrafficRoutes: cached })
        graph.updateInfrastructureTrafficRoutes([])
        assert.equal(graph.infrastructureTrafficRoutes.size, 0)
        assert.equal(cached.size, 1)
        assert.notEqual(graph.infrastructureTrafficRoutes, cached)
    })
    it('defers explicit Fit until the new scene can be measured, while manual viewport cancellation clears it', () => {
        const graph = probe(['zoomFit', 'cancelScheduledZoomFit'], { window: {
            clearTimeout: () => undefined, cancelAnimationFrame: () => undefined
        } })
        let fits = 0
        graph.infrastructureGeometry = { waiting: true }
        graph.applyZoomFit = () => fits++
        graph.zoomFit()
        assert.equal(fits, 0); assert.equal(graph.infrastructureDeferredFit, true)
        graph.cancelScheduledZoomFit()
        assert.equal(graph.infrastructureDeferredFit, false)
        graph.infrastructureGeometry.waiting = false; graph.zoomFit()
        assert.equal(fits, 1)
    })
})

describe('Hover over two expanded 30-VM hosts', () => {
    it('coalesces enter/leave, avoids VM DOM reordering and only writes changed relationship classes', () => {
        const frames: Array<() => void> = []
        let writes = 0, raised = 0
        const element = () => {
            const classes = new Set<string>()
            return { classList: { contains: (name: string) => classes.has(name), toggle: (name: string, active: boolean) => {
                writes++; if (active) classes.add(name); else classes.delete(name)
            } } }
        }
        const rendered = Array.from({ length: 62 }, (_, i) => ({ data: { id: String(i), type: 1, wrapped: { state: { selected: false } } } }))
        const selection = (data: any[]) => {
            const elements = data.map(element)
            const value: any = { selectAll: () => value, each: (callback: any) => { data.forEach((d, i) => callback.call(elements[i], d)); return value } }
            return value
        }
        const edges = rendered.slice(2).map((target, i) => ({ source: rendered[i < 30 ? 0 : 1], target }))
        const graph = probe(['overNode', 'syncTopologyRelationEmphasis'], {
            window: { requestAnimationFrame: (fn: () => void) => { frames.push(fn); return frames.length } },
            select: () => ({ style: () => undefined, raise: () => raised++ }), WrapperType: { Group: 3, Hidden: 2 }, topologyHierarchyEdgeIDs
        })
        const scene = element()
        Object.assign(graph, { d3nodes: new Map(rendered.map(n => [n.data.id, n])),
            g: { node: () => scene }, linkDisplayOpacity: () => 0, isLinkNodeSelected: () => false, gNodes: selection(rendered), gHieraLinks: selection(edges),
            gLinks: selection(edges.map(e => ({ source: { id: e.source.data.id }, target: { id: e.target.data.id } }))) })
        graph.overNode('2', true); graph.overNode('2', false); graph.overNode('3', true)
        assert.equal(frames.length, 1); assert.equal(writes, 0)
        frames.shift()!()
        assert.equal(raised, 0)
        const initial = writes
        graph.overNode('3', true); frames.shift()!()
        assert.equal(writes, initial, 'unchanged classes must not generate SVG mutations')
        graph.overNode('3', false); graph.overNode('4', true); frames.shift()!()
        assert.ok(writes - initial <= 6, 'moving between VMs only changes their adjacent relations')
        const panningWrites = writes
        graph.viewportGestureActive = true; graph.overNode('5', true)
        assert.equal(frames.length, 0); assert.equal(writes, panningWrites)
    })
})

describe('Topology performance invariants', () => {
    it('does not traverse graph resources for unavailable measurements or a single Pod', () => {
        const graph: any = { filter: () => { throw new Error('unnecessary graph scan') } }
        const pod = node('api', 'pod')
        assert.deepEqual(topologyResourceMetrics(pod, {}, graph).map(item => item.value), ['미수집', '미수집'])
        assert.deepEqual(topologyResourceMetrics(node('app', 'namespace'), {}, graph), [])
        const summary = { resources: { podUsage: [{ namespace: 'app', name: 'api', usageCpuCores: .5, usageMemoryBytes: 1048576 }] } }
        assert.deepEqual(topologyResourceMetrics(pod, { summary }, graph).map(item => item.value), ['500m', '1MiB'])
    })

    it('preserves collected metrics, cluster boundaries, incomplete totals and duplicate-record precedence', () => {
        const a = node('a', 'cluster'), b = node('b', 'cluster')
        const ns = node('app', 'namespace', a), other = node('app', 'namespace', b)
        const workloads = ['deployment', 'daemonset', 'statefulset', 'job', 'cronjob'].map(type => node(type, type, ns))
        const pods = workloads.map(workload => node(`pod-${workload.id}`, 'pod', workload))
        const duplicate = node(pods[0].id, 'pod', node('another', 'deployment', other))
        const all = [a, b, ns, other, ...workloads, ...pods, duplicate.parent, duplicate]
        const records = pods.map(pod => ({ namespace: 'app', name: pod.id, usageCpuCores: .25, usageMemoryBytes: 1048576 }))
        records.push({ ...records[0], usageCpuCores: 99 })
        for (const usage of [records, records.slice(1), []]) {
            const snapshot = { summary: { resources: { podUsage: usage } } }
            const index = createTopologyResourceMetricsIndex(all)
            for (const resource of [...workloads, ...pods, ns, other, duplicate])
                assert.deepEqual(topologyResourceMetrics(resource, snapshot, all, index), topologyResourceMetrics(resource, snapshot, all))
        }
        const record = records[0]
        record.usageCpuCores = .75
        pods[1].data.K8s.Extra.Status.Phase = 'Succeeded'
        const snapshot = { summary: { resources: { podUsage: records } } }
        const next = createTopologyResourceMetricsIndex(all)
        for (const resource of [...workloads, ...pods, ns])
            assert.deepEqual(topologyResourceMetrics(resource, snapshot, all, next), topologyResourceMetrics(resource, snapshot, all))
    })

    it('measures card dimensions once per rendered node, invalidating on a new layout', () => {
        let measures = 0
        const graph = probe(['topologyLayoutCardWidth', 'topologyLayoutCardHeight'], {
            WrapperType: { Group: 3 }, topologyCardDimensions: () => { measures++; return { width: 440, height: 340 } }
        })
        Object.assign(graph, { cardWidthCache: new WeakMap(), cardHeightCache: new WeakMap(), layerCardLayouts: new Map(),
            topologyNodeDisplayName: () => 'name', topologyCardNetworkSummary: () => '' })
        const rendered = { data: { id: 'a', type: 1, wrapped: node('a', 'pod') } }
        for (let i = 0; i < 1000; i++) {
            assert.equal(graph.topologyLayoutCardWidth(rendered), 440)
            assert.equal(graph.topologyLayoutCardHeight(rendered), 340)
        }
        assert.equal(measures, 2)
        graph.cardWidthCache = new WeakMap(); graph.cardHeightCache = new WeakMap()
        graph.topologyLayoutCardWidth(rendered); graph.topologyLayoutCardHeight(rendered)
        assert.equal(measures, 4)
    })

    it('coalesces card updates without a layout, region, line or redundant API-plan pass', () => {
        const queued: (() => void)[] = [], renders: any[] = []
        const graph = probe(['refreshResourceCards', 'deferProblemViewportRender'], { window: { setTimeout: (fn: () => void) => { queued.push(fn); return queued.length } } })
        let plans = 0
        Object.assign(graph, { d3nodes: new Map([['root', {}]]), gNodes: {},
            syncResourceData: () => plans++, renderNodes: (...args: any[]) => renders.push(args),
            refreshTopologyNodeFocus: () => undefined, applyTopologyNodeFocus: () => undefined, syncTopologyRelationEmphasis: () => undefined })
        for (let i = 0; i < 100; i++) graph.refreshResourceCards()
        assert.equal(queued.length, 1)
        queued[0]()
        assert.equal(plans, 0, 'request dependencies are replanned by the response owner before painting')
        assert.equal(renders.length, 1)
        assert.equal(renders[0][1], true)
    })

    it('holds live card paints through an ordinary pan and commits the latest scene once on release', () => {
        const timers: (() => void)[] = [], frames: (() => void)[] = []
        const graph = probe(['refreshResourceCards', 'deferProblemViewportRender', 'finishProblemViewportMove', 'refreshLiveTopology'], {
            window: { setTimeout: (fn: () => void) => { timers.push(fn); return timers.length },
                requestAnimationFrame: (fn: () => void) => { frames.push(fn); return frames.length } } })
        let paints = 0, commits = 0
        Object.assign(graph, { viewportGestureActive: true, problemViewportMoving: false,
            d3nodes: new Map([['root', {}]]), gNodes: {}, renderNodes: () => paints++, renderTree: () => commits++ })
        for (let i = 0; i < 100; i++) { graph.refreshResourceCards(); timers.shift()!() }
        assert.equal(paints, 0); assert.equal(commits, 0); assert.equal(graph.problemViewportRenderPending, true)
        graph.viewportGestureActive = false
        graph.finishProblemViewportMove(); graph.finishProblemViewportMove()
        assert.equal(frames.length, 1); frames.shift()!()
        assert.equal(commits, 1); assert.equal(graph.problemViewportRenderPending, false)
    })
})

    describe('Kubernetes metric capability relayout', () => {
        it('relayouts once per capability change, while value refreshes keep the fast content-only path', () => {
            const queued: (() => void)[] = []
            const graph = probe(['refreshResourceCards', 'deferProblemViewportRender'], { window: { setTimeout: (fn: () => void) => { queued.push(fn); return queued.length } } })
            let signature = 'pod:0', layouts = 0, paints = 0
            Object.assign(graph, { nodeTagActive: 'kubernetes', kubernetesMetricLayoutKey: signature,
                d3nodes: new Map([['root', {}]]), gNodes: {}, createResourceMetricsIndex: () => ({}),
                kubernetesMetricsLayoutSignature: () => signature,
                renderTree: () => { layouts++; graph.kubernetesMetricLayoutKey = signature },
                renderNodes: () => paints++, refreshTopologyNodeFocus: () => undefined,
                applyTopologyNodeFocus: () => undefined, syncTopologyRelationEmphasis: () => undefined,
                zoomFitAfterRender: () => { throw new Error('metric relayout must not reset the viewport') } })
            const refresh = () => { for (let i = 0; i < 100; i++) graph.refreshResourceCards(); queued.shift()!() }
            refresh()
            assert.deepEqual([layouts, paints], [0, 1])
            signature = 'pod:1'
            refresh()
            assert.deepEqual([layouts, paints], [1, 1])
            refresh()
            assert.deepEqual([layouts, paints], [1, 2], 'new usage values must not recalculate layout')
            signature = 'pod:0'
            refresh()
            assert.deepEqual([layouts, paints], [2, 2], 'loss of capability also shrinks layout once')
        })
    })
