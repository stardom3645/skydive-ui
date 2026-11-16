/** Offline A/B benchmark of the production graph, renderer and geometry worker.
 * Same bundle/data/viewport; no collector or backend relation changes. */
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Button, ConfigProvider, Space, Switch } from 'antd'
import { zoomIdentity } from 'd3-zoom'
import { createMuiTheme } from '@material-ui/core/styles'
import { Topology, LinkTagState, Node } from '../../src/Topology'
import { InfrastructureNodeView } from '../../src/InfrastructureObjectNode'
import { styles } from '../../src/AppStyles'
import Config from '../../src/Config'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config(), noop = () => undefined
const kubernetes = new URLSearchParams(location.search).get('domain') === 'kubernetes'
const objectView: InfrastructureNodeView = new URLSearchParams(location.search).get('nodes') === 'all' ? 'objects' : 'objects-pilot'
const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
const hash = (value: any) => {
    const text = JSON.stringify(value); let h = 2166136261
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
    return (h >>> 0).toString(16)
}
let active: any
for (const name of ['renderTree', 'renderNodeContents']) {
    const original = (Topology.prototype as any)[name]
    ;(Topology.prototype as any)[name] = function (...args: any[]) {
        const start = performance.now(), sample = active
        try { return original.apply(this, args) } finally {
            if (sample) { sample[name + 'Calls']++; sample[name + 'Ms'] += performance.now() - start }
        }
    }
}

function populateKubernetes(graph: any, count: number) {
    const add = (id: string, type: string, parent?: Node, fields: any = {}) => {
        const node = graph.addNode(id, ['kubernetes'], { Name: id, Manager: 'k8s', Type: type, ClusterName: 'fixture-cluster',
            K8s: { UID: id + '-uid', Namespace: ['cluster', 'node', 'persistentvolume', 'storageclass'].includes(type) ? '' : 'app', ...fields } },
            (node: Node) => config.nodeAttrs(node).weight)
        graph.setParent(node, parent || graph.root)
        if (parent) graph.recordConnectionRelation(`member-${id}`, parent, node, { RelationType: 'ownership' })
        return node as Node
    }
    const cluster = add('fixture-cluster', 'cluster', undefined, { CollectionStatus: 'active' })
    const nodes = [add('node-0', 'node', cluster, { Extra: { Status: { Conditions: [{ Type: 'Ready', Status: 'True' }] } } }),
        add('node-1', 'node', cluster, { Extra: { Status: { Conditions: [{ Type: 'Ready', Status: 'True' }] } } })]
    const ns = add('app', 'namespace', cluster, { Status: 'Active' })
    const deployment = add('api', 'deployment', ns, { Extra: { Spec: { Replicas: Math.ceil(count / 3) }, Status: { ReadyReplicas: Math.ceil(count / 3), AvailableReplicas: Math.ceil(count / 3) } } })
    const rs = add('api-rs', 'replicaset', ns, { OwnerReferences: [{ kind: 'Deployment', uid: deployment.data.K8s.UID, controller: true }] })
    graph.recordConnectionRelation('deployment-rs', deployment, rs, { RelationType: 'deployment' })
    const daemon = add('agent', 'daemonset', ns, { Extra: { Status: { DesiredNumberScheduled: Math.ceil(count / 3), NumberReady: Math.ceil(count / 3) } } })
    const stateful = add('database', 'statefulset', ns, { Extra: { Spec: { Replicas: Math.floor(count / 3) }, Status: { ReadyReplicas: Math.floor(count / 3) } } })
    const pvc = add('data', 'persistentvolumeclaim', ns, { Status: 'Bound', VolumeName: 'volume' })
    const pv = add('volume', 'persistentvolume', pvc, { Status: 'Bound', Extra: { Spec: { ClaimRef: { Name: 'data', Namespace: 'app', UID: pvc.data.K8s.UID } } } })
    graph.forgetConnectionRelation('member-volume')
    graph.recordConnectionRelation('member-volume', cluster, pv, { RelationType: 'ownership' })
    graph.recordConnectionRelation('binding', pvc, pv, { RelationType: 'persistentvolumeclaim' })
    const service = add('service', 'service', ns, { Extra: { Spec: { Selector: { app: 'api' } } } })
    for (let i = 0; i < count; i++) {
        const index = i % 3, controller = [deployment, daemon, stateful][index], owner = index === 0 ? rs : controller
        const pod = add(`pod-${i}`, 'pod', controller, { Status: 'Running', Node: nodes[i % 2].data.Name, Labels: { app: index === 0 ? 'api' : 'other' },
            OwnerReferences: [{ kind: owner.data.Type, uid: owner.data.K8s.UID, controller: true }],
            Extra: { Spec: { NodeName: nodes[i % 2].data.Name, Containers: [{ Name: 'app' }], Volumes: [{ PersistentVolumeClaim: { ClaimName: 'data' } }] },
                Status: { Phase: 'Running', ContainerStatuses: [{ Name: 'app', Ready: true, State: { Running: {} } }] } } })
        graph.forgetConnectionRelation(`member-${pod.id}`)
        graph.recordConnectionRelation(`namespace-${pod.id}`, ns, pod, { RelationType: 'ownership' })
        graph.recordConnectionRelation(`owner-${pod.id}`, owner, pod, { RelationType: owner.data.Type })
        graph.recordConnectionRelation(`schedule-${pod.id}`, nodes[i % 2], pod, { RelationType: 'node' })
        graph.recordConnectionRelation(`claim-${pod.id}`, pod, pvc, { RelationType: 'pod' })
        if (index === 0) graph.recordConnectionRelation(`select-${pod.id}`, service, pod, { RelationType: 'service' })
    }
    graph.activeNodeTag('kubernetes'); graph.completeTopologySync(); graph.expandAllNodes(); graph.invalidated = true; graph.renderTree()
}

function populate(graph: any, count: number) {
    if (kubernetes) return populateKubernetes(graph, count)
    const add = (id: string, type: string, weight: number, parent?: Node) => {
        const node = graph.addNode(id, ['infrastructure'], { Name: id, Type: type, State: 'UP', CPUPercent: 23, MemoryPercent: 46 }, weight)
        graph.setParent(node, parent || graph.root)
        if (parent) graph.recordConnectionRelation(`owner-${id}`, parent, node, { RelationType: 'ownership' })
        return node as Node
    }
    const sw = add('switch-core', 'switch', 5015)
    delete sw.data.State; sw.data.Probe = 'lldp'
    const ports = Array.from({ length: 8 }, (_, i) => {
        const port = add(`switch-port-${i}`, 'switchport', 5018, sw)
        delete port.data.State; port.data.Probe = 'lldp'; port.data.LLDP = { PortID: String(i) }
        return port
    })
    for (let h = 0; h < 2; h++) {
        const host = add(`host-${h}`, 'host', 5020)
        const nic = add(`eth-${h}`, 'device', 5030, host)
        const bridge = add(`br-${h}`, 'ovsbridge', 7040, host)
        graph.addLink(`physical-${h}`, ports[h], nic, ['layer2'], { RelationType: 'layer2' })
        const system = add(h ? 'scvm' : 'ccvm', 'libvirt', 7060, host)
        const systemNic = add(`system-nic-${h}`, 'tuntap', 7060, system)
        const router = add(`r-${h}-VM`, 'libvirt', 7070, host)
        const routerNic = add(`router-nic-${h}`, 'tuntap', 7070, router)
        graph.addLink(`system-traffic-${h}`, bridge, systemNic, ['layer2'], { RelationType: 'layer2' })
        graph.addLink(`router-traffic-${h}`, bridge, routerNic, ['layer2'], { RelationType: 'layer2' })
        for (let i = 0; i < 8; i++) add(`vlan-${h}-${i}`, 'vlan', 5040, host)
        graph.addLink(`uplink-${h}`, nic, bridge, ['layer2'], { RelationType: 'layer2' })
        for (let v = h; v < count; v += 2) {
            const vm = add(`vm-${String(v).padStart(3, '0')}`, 'libvirt', 7080, host)
            if (v % 15 === 0) vm.data.State = 'ERROR'
            const tap = add(`tap-${v}`, 'tuntap', 7090, vm)
            tap.data.LastUpdateMetric = { Start: 1000, Last: 2000, RxBytes: 1024 * (v + 1), TxBytes: 512 }
            graph.addLink(`traffic-${v}`, bridge, tap, ['layer2'], { RelationType: 'layer2' })
        }
    }
    graph.activeNodeTag('infrastructure'); graph.completeTopologySync(); graph.expandAllNodes()
    graph.nodes.forEach((node: Node) => { if (node.data.Type === 'libvirt') node.state.expanded = true })
    graph.invalidated = true; graph.renderTree()
}

function Preview() {
    const ref = React.useRef<Topology>(null)
    const [view, setView] = React.useState<InfrastructureNodeView>(new URLSearchParams(location.search).get('nodes') === 'all' ? 'objects' : 'cards'), [epoch, setEpoch] = React.useState(0)
    const [status, setStatus] = React.useState('준비'), [busy, setBusy] = React.useState(false)
    const [selected, setSelected] = React.useState(''), [results, setResults] = React.useState<any[]>([])
    const settle = async () => {
        const started = performance.now()
        while (true) {
            await pause(30)
            const g = ref.current as any
            if (!g.infrastructureGeometry?.waiting && !g.startup?.loading && !g.zoomFitPending && !g.infrastructureResizeTimer) {
                await g.reactRoots.whenIdle(); await frame(); await frame()
                if (!g.infrastructureGeometry?.waiting && !g.startup?.loading) break
            }
            if (performance.now() - started > 60000) throw new Error('Graph did not settle')
        }
    }
    const dataHash = () => {
        const g = ref.current as any
        return hash({ nodes: Array.from(g.nodes.values()).map((n: any) => [n.id, n.parent?.id, n.data]),
            links: Array.from(g.links.values()).map((l: any) => [l.id, l.source.id, l.target.id, l.data]) })
    }
    const audit = () => {
        const g = ref.current as any
        const elements = Array.from(document.querySelectorAll<SVGGElement>('.object-pilot-topology g.node:not(.topology-node-exiting)'))
        const nodes = elements.map(el => (el as any).__data__)
        let overlaps = 0, detached = 0, contentMismatch = 0
        for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
            const a = g.topologyEdgeBounds(nodes[i]), b = g.topologyEdgeBounds(nodes[j])
            if (Math.abs(a.x - b.x) < (a.width + b.width) / 2 - .1 && Math.abs(a.y - b.y) < (a.height + b.height) / 2 - .1) overlaps++
        }
        elements.forEach(el => {
            const rect = el.querySelector('.node-card-bg')!, content = el.querySelector('foreignObject')!
            if (['x', 'y', 'width', 'height'].some(a => rect.getAttribute(a) !== content?.getAttribute(a))) contentMismatch++
        })
        const onEdge = (id: string, point: DOMPoint) => {
            const node = g.d3nodes.get(id); if (!node) return false
            const b = g.topologyEdgeBounds(node), dx = Math.abs(point.x - b.x), dy = Math.abs(point.y - b.y)
            return Math.abs(dx - b.width / 2) < 1 && dy <= b.height / 2 + 1 || Math.abs(dy - b.height / 2) < 1 && dx <= b.width / 2 + 1
        }
        document.querySelectorAll<SVGPathElement>('path.link').forEach(path => {
            const link = (path as any).__data__
            if (!path.getAttribute('d') || !onEdge(link.source.id, path.getPointAtLength(0))
                || !onEdge(link.target.id, path.getPointAtLength(path.getTotalLength()))) detached++
        })
        return { rendered: nodes.length, compact: document.querySelectorAll('.infrastructure-object-node, .kubernetes-object-node').length,
            domElements: document.querySelectorAll('.object-pilot-topology *').length, overlaps, detached, contentMismatch,
            dataHash: dataHash(), dimensions: hash(nodes.map(n => [n.data.id, g.topologyLayoutCardWidth(n), g.topologyLayoutCardHeight(n)]).sort()) }
    }
    const mount = async (mode: InfrastructureNodeView, count: number) => {
        flushSync(() => { setView(mode); setEpoch(old => old + 1); setSelected('') })
        populate(ref.current, count); await settle()
    }
    const measure = async (mode: InfrastructureNodeView, count: number, round: number, operation: string, action: () => Promise<void>) => {
        setStatus(`${count} VM · ${mode} · ${round} · ${operation}`); await frame()
        const sample: any = { mode, count, round, operation, frames: [], renderTreeCalls: 0, renderTreeMs: 0, renderNodeContentsCalls: 0, renderNodeContentsMs: 0 }
        let running = true, previous = performance.now()
        const tick = (now: number) => { if (!running) return; sample.frames.push(now - previous); previous = now; requestAnimationFrame(tick) }
        const tasks: number[] = []
        const observer = new PerformanceObserver(list => list.getEntries().forEach(e => tasks.push(e.duration)))
        observer.observe({ entryTypes: ['longtask'] }); requestAnimationFrame(tick)
        const start = performance.now(); active = sample
        await action(); await frame(); await frame()
        sample.elapsedMs = performance.now() - start
        active = undefined; running = false; observer.disconnect()
        const frames = sample.frames.slice().sort((a: number, b: number) => a - b)
        delete sample.frames
        Object.assign(sample, { frameP95Ms: frames[Math.floor(frames.length * .95)] || 0, maxFrameMs: Math.max(0, ...frames),
            longTasks: tasks.length, longTaskMs: tasks.reduce((a, b) => a + b, 0), audit: audit() })
        setResults(old => [...old, sample]); return sample
    }
    const run = async (counts = [30, 60, 100], rounds = 3) => {
        setBusy(true); setResults([])
        try {
            // Warm both renderers/workers and browser resource/font caches.
            for (const mode of ['cards', objectView] as InfrastructureNodeView[]) await mount(mode, 8)
            for (const count of counts) for (let round = 0; round < rounds; round++) {
                const modes: InfrastructureNodeView[] = round % 2 ? [objectView, 'cards'] : ['cards', objectView]
                for (const mode of modes) {
                    await measure(mode, count, round, 'load', () => mount(mode, count))
                    const g = ref.current as any
                    g.setZoomLevel(.55, false); await frame(); await frame()
                    await measure(mode, count, round, 'zoom', async () => {
                        for (const scale of [.45, .34, .25, .2, .15, .1, .2, .3, .55]) {
                            g.setZoomLevel(scale, false); await frame(); await frame()
                        }
                    })
                    await measure(mode, count, round, 'pan', async () => {
                        const origin = g.svg.node().__zoom
                        for (let step = 1; step <= 36; step++) {
                            const x = Math.sin(step / 36 * Math.PI * 2) * 120
                            g.svg.call(g.zoom.transform, zoomIdentity.translate(origin.x + x, origin.y + x / 2).scale(origin.k)); await frame()
                        }
                    })
                    await measure(mode, count, round, 'render', async () => {
                        for (let i = 0; i < 3; i++) {
                            g.nodes.get(kubernetes ? 'pod-0' : 'vm-000').data.CPUPercent = 24 + i
                            g.refreshResourceCards(); await pause(40); await g.reactRoots.whenIdle(); await frame()
                        }
                    })
                }
            }
            setStatus('완료')
        } catch (error) { setStatus(String(error)); throw error } finally { setBusy(false) }
    }
    React.useEffect(() => {
        populate(ref.current, 8)
        ;(window as any).objectPilot = { run, mount, settle, audit, graph: () => ref.current,
            switchView: async (mode: InfrastructureNodeView) => { flushSync(() => setView(mode)); await settle(); return audit() } }
    }, [])
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <Space style={{ padding: 12 }}><strong>합성 fixture · production renderer / 실제 관계 아님</strong>
            <Button disabled={busy} onClick={() => run()}>성능 비교 실행</Button>
            <Switch checked={view !== 'cards'} disabled={busy} checkedChildren="객체형" unCheckedChildren="카드형"
                onChange={checked => setView(checked ? objectView : 'cards')} />
            <Button disabled={busy} onClick={() => ref.current?.zoomFit()}>화면 맞춤</Button>
            <Button onClick={() => ref.current?.setZoomLevel(.55, false)}>55%</Button><Button onClick={() => ref.current?.setZoomLevel(.33, false)}>33%</Button><span role="status">{status}</span><span data-selection={selected}>선택: {selected || '없음'}</span></Space>
        <Topology key={epoch} ref={ref} className="object-pilot-topology" resourceDataEnabled={false}
            infrastructureVMLayout="compact" infrastructureNodeView={view} kubernetesNodeView={view === 'cards' ? 'cards' : 'objects'}
            nodeVisible={node => !kubernetes || !['replicaset', 'service'].includes(String(node.data.Type))} groupSize={6}
            sortNodesFnc={(a, b) => a.id.localeCompare(b.id)} onClick={noop}
            nodeAttrs={node => config.nodeAttrs(node)} linkAttrs={link => config.linkAttrs(link)}
            defaultNodeTag={() => 'infrastructure'} defaultLinkTagMode={() => new URLSearchParams(location.search).get('connections') === 'event-based' ? LinkTagState.EventBased : LinkTagState.Visible}
            onNodeSelected={(node, active) => { if (active) setSelected(node.id) }}
            onNodeClicked={node => ref.current?.selectNode(node.id)} onNodeDblClicked={node => ref.current?.expand(node)}
            onLinkSelected={noop} onLinkTagChange={noop} />
        <pre id="object-pilot-results">{JSON.stringify(results, null, 2)}</pre>
        <style>{`.object-pilot-topology{width:100%;height:720px}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
