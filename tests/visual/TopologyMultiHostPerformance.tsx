import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ConfigProvider } from 'antd'
import { Topology, LinkTagState, Node } from '../../src/Topology'
import Config from '../../src/Config'
import { createMuiTheme } from '@material-ui/core/styles'
import { styles } from '../../src/AppStyles'
import { zoomIdentity } from 'd3-zoom'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'
const config = new Config(), noop = () => undefined
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const frame = () => new Promise(requestAnimationFrame)
function Preview() {
    const ref = React.useRef<Topology>(null), [busy, setBusy] = React.useState(false), [report, setReport] = React.useState<any>({})
    const [panel, setPanel] = React.useState(false)
    const populate = (count = 30) => {
        const graph = ref.current as any; graph.resetTree(true, true)
        const add = (id: string, type: string, weight: number, parent?: Node) => {
            const n = graph.addNode(id, ['infrastructure'], { Name: id, Type: type, State: 'UP', CPUPercent: 23, MemoryPercent: 46 }, weight)
            graph.setParent(n, parent || graph.root); return n
        }
        for (const id of ['a', 'b']) {
            const host = add(`host-${id}`, 'host', 5020); host.state.expanded = true
            const bridge = add(`br-${id}`, 'ovsbridge', 7040, host)
            for (let i = 0; i < count; i++) {
                const vm = add(`${id}-vm-${i}`, 'libvirt', 7080, host), nic = add(`${id}-nic-${i}`, 'tun', 7090, vm)
                nic.data.Driver = 'tun'; nic.data.LastUpdateMetric = { Start: 1000, Last: 11000, RxBytes: 200000, TxBytes: 10000 }
                graph.addLink(`${id}-edge-${i}`, bridge, nic, ['layer2'], { RelationType: 'layer2' })
            }
        }
        graph.activeNodeTag('infrastructure'); graph.completeTopologySync(); graph.setZoomLevel(.2, false)
    }
    React.useEffect(() => populate(), [])
    const run = async (count: number) => {
        setBusy(true); setReport({}); populate(count); await pause(700)
        const graph = ref.current as any, result: any = { VMs: count * 2, expansionMs: [], sceneReadyMs: [], maxFrameMs: [], longTasks: [], stages: [] }
        for (const id of ['a', 'b']) {
            const stages: any = {}, saved: any = {}
            const longTasks: number[] = []
            const tasks = new PerformanceObserver(list => list.getEntries().forEach(entry => longTasks.push(entry.duration)))
            tasks.observe({ entryTypes: ['longtask'] })
            for (const name of ['applyInfrastructureCompactLayout', 'renderNodeContents', 'renderLinks', 'updateInfrastructureTrafficRoutes', 'renderLevels']) {
                saved[name] = graph[name]
                graph[name] = function (...args: any[]) { const start = performance.now(); try { return saved[name].apply(this, args) } finally { stages[name] = (stages[name] || 0) + performance.now() - start } }
            }
            await frame(); const start = performance.now()
            graph.expand(graph.groups.get(`host-${id}_libvirt_7080`).wrapped)
            result.expansionMs.push(performance.now() - start)
            let last = start, worstFrame = 0, settled = 0
            while (performance.now() - start < 10000) {
                await frame(); const now = performance.now(); worstFrame = Math.max(worstFrame, now - last); last = now
                const expected = id === 'a' ? count : count * 2
                const mounted = document.querySelectorAll('g.node[id*="-vm-"] .topology-object-card').length
                if (!graph.infrastructureGeometry?.waiting && mounted >= expected) settled++
                else settled = 0
                if (settled >= 3) break
            }
            result.sceneReadyMs.push(performance.now() - start); result.maxFrameMs.push(worstFrame)
            await pause(100); tasks.disconnect(); result.longTasks.push(longTasks); result.stages.push(stages)
            Object.keys(saved).forEach(name => { graph[name] = saved[name] }); await pause(700)
        }
        let writes = 0, trees = 0, cards = 0
        const render = graph.renderTree.bind(graph), content = graph.renderNodeContents.bind(graph)
        graph.renderTree = (...args: any[]) => { trees++; return render(...args) }
        graph.renderNodeContents = (...args: any[]) => { cards++; return content(...args) }
        const observer = new MutationObserver(records => { writes += records.length })
        const svg = document.querySelector('.multi-host-topology svg')!
        observer.observe(svg, { subtree: true, attributes: true, childList: true })
        let worst = 0, total = 0, last = '', maxFrame = 0
        const nodes = Array.from(graph.d3nodes.values()).filter((n: any) => n.data.id.includes('-vm-')) as any[]
        for (const node of nodes) {
            await frame(); const start = performance.now()
            if (last) graph.overNode(last, false)
            graph.overNode(node.data.id, true); last = node.data.id
            const elapsed = performance.now() - start; worst = Math.max(worst, elapsed); total += elapsed
            writes += observer.takeRecords().length
            await frame(); maxFrame = Math.max(maxFrame, performance.now() - start)
        }
        graph.overNode(last, false); observer.disconnect()
        graph.renderTree = render; graph.renderNodeContents = content
        result.hover = { samples: nodes.length, averageMs: total / nodes.length, worstMs: worst, maxFrameMs: maxFrame, writes, trees, cards }
        setReport(result); setBusy(false)
    }
    const pan = async () => {
        const graph = ref.current as any, svg = document.querySelector('.multi-host-topology svg')!
        const rect = svg.getBoundingClientRect(), x = rect.right - 60, y = rect.top + 120
        const counts: any = { labels: 0, captions: 0, trees: 0, cards: 0, writes: 0, frames: [], handlersMs: 0 }
        const originals: any = {}
        for (const [method, key] of [['showAllLevelLabels', 'labels'], ['updateTopologyHostCaptions', 'captions'], ['renderTree', 'trees'], ['renderNodeContents', 'cards']]) {
            originals[method] = graph[method]
            graph[method] = function (...args: any[]) { counts[key]++; return originals[method].apply(this, args) }
        }
        const observer = new MutationObserver(records => counts.writes += records.length)
        observer.observe(svg, { subtree: true, attributes: true, childList: true })
        setBusy(true)
        const dispatch = (target: EventTarget, type: string, dx: number, dy: number) => target.dispatchEvent(new MouseEvent(type,
            { bubbles: true, view: window, button: 0, buttons: type === 'mouseup' ? 0 : 1, clientX: x + dx, clientY: y + dy }))
        dispatch(svg, 'mousedown', 0, 0)
        let previous = performance.now()
        for (let i = 0; i < 120; i++) {
            await frame(); const now = performance.now(); counts.frames.push(now - previous); previous = now
            const start = performance.now()
            for (let j = 0; j < 3; j++) dispatch(window, 'mousemove', Math.sin((i * 3 + j) / 30) * 100, Math.cos((i * 3 + j) / 30) * 20)
            counts.handlersMs += performance.now() - start
        }
        dispatch(window, 'mouseup', 0, 0); await frame(); observer.disconnect()
        Object.keys(originals).forEach(method => graph[method] = originals[method])
        counts.maxFrameMs = Math.max(...counts.frames); counts.averageFrameMs = counts.frames.reduce((a: number, b: number) => a + b, 0) / counts.frames.length
        delete counts.frames
        setReport({ pan: counts }); setBusy(false)
    }
    const verifyAnchors = async () => {
        setBusy(true); setPanel(false); populate(); await pause(700)
        const graph = ref.current as any, results: any[] = []
        const settled = async (expected: number) => {
            const start = performance.now()
            do { await frame() } while (performance.now() - start < 10000 && (graph.infrastructureGeometry.waiting || graph.startup.loading
                || document.querySelectorAll('g.node[id*="-vm-"]').length !== expected))
            await pause(200)
        }
        const center = (id: string) => { const node = graph.d3nodes.get(id), size = graph.viewSize()
            graph.svg.call(graph.zoom.transform, zoomIdentity.translate(size.width / 2 - node.x * .2, size.height / 2 - node.y * .2).scale(.2)) }
        const point = (id: string) => { const rect = document.getElementById(`node-${id}`)!.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } }
        for (const host of ['a', 'b']) {
            const id = `host-${host}_libvirt_7080`
            graph.selectNode(id); await pause(500); await settled(host === 'a' ? 0 : 30)
            center(id); const before = point(id)
            graph.expand(graph.groups.get(id).wrapped); await settled(host === 'a' ? 30 : 60)
            const after = point(id); results.push({ operation: `expand-${host}`, before, after, drift: Math.hypot(before.x - after.x, before.y - after.y), zoom: graph.currentZoom() })
        }
        const id = 'host-b_libvirt_7080'
        for (const visible of [false, true]) {
            const before = point(id)
            graph.setGroupChildrenDisplay(graph.groups.get(id).wrapped.children, visible); await settled(visible ? 60 : 30)
            const after = point(id); results.push({ operation: visible ? 'panel-reopen-b' : 'panel-collapse-b', before, after,
                drift: Math.hypot(before.x - after.x, before.y - after.y), zoom: graph.currentZoom() })
        }
        setReport({ anchors: results, vms: document.querySelectorAll('g.node[id*="-vm-"]').length }); setBusy(false)
    }
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        {[30, 50].map(count => <Button key={count} onClick={() => run(count)} disabled={busy}>두 호스트 {count * 2} VM 측정</Button>)}<span role="status">{busy ? '측정 중' : '준비'}</span>
        <Button disabled={busy} onClick={() => ref.current?.zoomFit()}>화면 맞춤</Button>
        <Button onClick={() => { setPanel(false); populate() }}>그룹 접힌 상태로 초기화</Button>
        {['a', 'b'].map(id => <Button key={`group-${id}`} onClick={() => {
            const graph = ref.current as any, node = graph.d3nodes.get(`host-${id}_libvirt_7080`), size = graph.viewSize()
            if (node) graph.svg.call(graph.zoom.transform, zoomIdentity.translate(size.width / 2 - node.x * .2, size.height / 2 - node.y * .2).scale(.2))
        }}>{id} 그룹 위치</Button>)}
        <Button onClick={() => { const graph = ref.current as any; setReport({ hosts: ['a', 'b'].map(id => ({ id,
            state: graph.groupStates.get(`host-${id}_libvirt_7080`), visible: document.querySelectorAll(`g.node[id^="node-${id}-vm-"]`).length })),
            worker: { running: graph.infrastructureGeometry?.running?.job.kind, waiting: graph.infrastructureGeometry?.waiting } }) }}>펼침 상태 확인</Button>
        <Button disabled={busy} onClick={pan}>드래그 측정</Button>
        <Button disabled={busy} onClick={verifyAnchors}>그룹 중앙 유지 검증</Button>
        <Button disabled={busy} onClick={async () => {
            const graph = ref.current as any
            for (let i = 0; i < 7; i++) {
                graph.expand(graph.groups.get('host-b_libvirt_7080').wrapped)
                await frame()
            }
        }}>b 그룹 빠른 전환</Button>
        {['a', 'b'].map(id => <Button key={id} onClick={() => { const graph = ref.current as any, node = graph.d3nodes.get(`${id}-vm-0`), size = graph.viewSize(); if (node) graph.svg.call(graph.zoom.transform, zoomIdentity.translate(size.width / 2 - node.x * .2, size.height / 2 - node.y * .2).scale(.2)) }}>{id} VM 확인</Button>)}
        <details><summary>성능 측정 결과</summary><pre aria-label="60 VM 성능">{JSON.stringify(report, null, 2)}</pre></details>
        <Topology ref={ref} className="multi-host-topology" resourceDataEnabled={false} infrastructureVMLayout="compact" groupSize={6}
            defaultNodeTag={() => 'infrastructure'} defaultLinkTagMode={() => LinkTagState.EventBased} sortNodesFnc={(a, b) => a.id.localeCompare(b.id)}
            nodeAttrs={n => config.nodeAttrs(n)} linkAttrs={l => config.linkAttrs(l)} onClick={noop} onNodeSelected={(_n, active) => { if (active) setPanel(true) }}
            onLinkSelected={noop} onLinkTagChange={noop} onNodeClicked={n => {
                ref.current?.selectNode(n.id)
                // Native click positions the pointer for drivers without hover.
                // Re-enter through the real handler after click dismissal.
                setTimeout(() => { const el = document.getElementById(`node-${n.id}`); if (el?.matches(':hover')) el.dispatchEvent(new MouseEvent('mouseenter')) }, 0)
            }} onNodeDblClicked={n => ref.current?.expand(n)} />
        {panel && <aside style={{ position: 'absolute', top: 100, right: 0, width: 320, bottom: 0, background: 'white' }}><Button onClick={() => setPanel(false)}>상세 닫기</Button></aside>}
        <style>{`body{overflow-y:scroll}.multi-host-topology{height:600px;width:${panel ? 'calc(100% - 320px)' : '100%'}}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
