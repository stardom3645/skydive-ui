/** Offline, identical-data cold/warm group expansion benchmark. */
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ConfigProvider, Space } from 'antd'
import { Topology, LinkTagState, Node } from '../../src/Topology'
import Config from '../../src/Config'
import { createMuiTheme } from '@material-ui/core/styles'
import { styles } from '../../src/AppStyles'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config(), noop = () => undefined
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
type Sample = { count: number; round: number; syncMs: number; firstCardMs: number; allCardsMs: number; maxFrameMs: number;
    cards: number; commits: number; trees: number; visibleVMs: number; stages: Record<string, number> }
let active: Sample | undefined, started = 0
for (const name of ['renderTree', 'normalizeTree', 'updateLayerCardLayouts', 'applyInfrastructureCompactLayout', 'renderNodes', 'renderNodeContents', 'renderTopologyGroupRegions',
    'renderInfrastructureVMBundles', 'renderLinks', 'updateInfrastructureTrafficRoutes', 'renderLevels', 'renderGroups', 'syncTopologyRelationEmphasis', 'syncResourceData']) {
    const original = (Topology.prototype as any)[name]
    ;(Topology.prototype as any)[name] = function (...args: any[]) {
        const sample = active, start = performance.now()
        if (sample && name === 'renderTree') sample.trees++
        try { return original.apply(this, args) } finally {
            if (sample) sample.stages[name] = (sample.stages[name] || 0) + performance.now() - start
        }
    }
}
function Preview() {
    const ref = React.useRef<Topology>(null)
    const [busy, setBusy] = React.useState(false), [rows, setRows] = React.useState<Sample[]>([]), [status, setStatus] = React.useState('준비')
    const populate = (count: number) => {
        const graph = ref.current as any
        graph.resetTree(true, true)
        const add = (id: string, type: string, weight: number, parent?: Node) => {
            const node = graph.addNode(id, ['infrastructure'], { Name: id, Type: type, State: 'UP', CPUPercent: 23, MemoryPercent: 46 }, weight)
            graph.setParent(node, parent || graph.root); return node
        }
        const host = add('host-01', 'host', 5020); host.state.expanded = true
        const bridge = add('br0', 'ovsbridge', 7040, host)
        for (let i = 0; i < count; i++) {
            const vm = add(`vm-${String(i).padStart(3, '0')}`, 'libvirt', 7080, host)
            if (i === 1) vm.data.State = 'ERROR'
            graph.addLink(`traffic-${i}`, bridge, vm, ['layer2'], { RelationType: 'layer2', Metric: { RxBytes: 2000, TxBytes: 1000 } })
        }
        graph.activeNodeTag('infrastructure'); graph.completeTopologySync(); graph.renderTree()
        graph.setZoomLevel(.3, false)
        graph.zoomFit()
    }
    React.useEffect(() => {
        const graph = ref.current as any, render = graph.reactRoots.render.bind(graph.reactRoots)
        graph.reactRoots.render = (content: any, element: Element, onRendered?: () => void) => {
            const sample = active
            if (sample) sample.cards++
            render(content, element, () => {
                if (sample) { sample.commits++; sample.allCardsMs = performance.now() - started
                    if (sample.commits === 1) sample.firstCardMs = sample.allCardsMs }
                onRendered?.()
            })
        }
        populate(30)
    }, [])
    const measure = async (count: number) => {
        setBusy(true); setRows([]); populate(count); await pause(1000)
        const graph = ref.current as any, results: Sample[] = []
        for (let round = 0; round < 3; round++) {
            const sample: Sample = { count, round, syncMs: 0, firstCardMs: 0, allCardsMs: 0, maxFrameMs: 0,
                cards: 0, commits: 0, trees: 0, visibleVMs: 0, stages: {} }
            setStatus(`${count} VM 펼침 ${round + 1}/3`)
            await new Promise(requestAnimationFrame)
            let last = performance.now(), frame = 0
            const tick = () => { const now = performance.now(); sample.maxFrameMs = Math.max(sample.maxFrameMs, now - last); last = now; frame = requestAnimationFrame(tick) }
            frame = requestAnimationFrame(tick)
            active = sample; started = performance.now()
            graph.expand(graph.groups.get('host-01_libvirt_7080').wrapped)
            sample.syncMs = performance.now() - started
            await pause(1200)
            active = undefined; cancelAnimationFrame(frame)
            sample.visibleVMs = document.querySelectorAll('g.node.libvirt:not(.node-group-card)').length
            results.push(sample); setRows([...results])
            graph.expand(graph.groups.get('host-01_libvirt_7080').wrapped)
            await pause(700)
        }
        setBusy(false); setStatus('완료')
    }
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <Space style={{ padding: 12 }}><strong>VM 그룹 펼침 · 합성 데이터</strong>
            {[30, 50].map(count => <Button key={count} disabled={busy} onClick={() => measure(count)}>{count} VM 측정</Button>)}
            <Button disabled={busy} onClick={() => { const graph = ref.current as any; graph.expand(graph.groups.get('host-01_libvirt_7080').wrapped) }}>그룹 펼침·접힘</Button>
            <Button disabled={busy} onClick={() => ref.current?.zoomFit()}>화면 맞춤</Button>
            <span role="status">{status}</span>
        </Space>
        <Topology ref={ref} className="group-expansion-topology" resourceDataEnabled={false} infrastructureVMLayout="compact"
            onClick={noop} sortNodesFnc={(a, b) => a.id.localeCompare(b.id)} groupSize={6}
            defaultNodeTag={() => 'infrastructure'} defaultLinkTagMode={() => LinkTagState.Visible}
            nodeAttrs={n => config.nodeAttrs(n)} linkAttrs={l => config.linkAttrs(l)} onNodeSelected={noop}
            onLinkSelected={noop} onLinkTagChange={noop} onNodeDblClicked={node => ref.current?.expand(node)}
            onNodeClicked={node => ref.current?.selectNode(node.id)} />
        <pre aria-label="그룹 펼침 성능">{JSON.stringify(rows, null, 2)}</pre>
        <style>{`.group-expansion-topology{width:100%;height:530px}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
