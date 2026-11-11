import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ConfigProvider } from 'antd'
import { createMuiTheme } from '@material-ui/core/styles'
import { styles } from '../../src/AppStyles'
import { Topology, LinkTagState } from '../../src/Topology'
import { TopologyMessageQueue } from '../../src/TopologyMessageQueue'
import Config from '../../src/Config'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config(), noop = () => undefined
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
function Preview() {
    const graph = React.useRef<Topology>(null), queue = React.useRef<TopologyMessageQueue>(), [report, setReport] = React.useState<any>({})
    const tasks = React.useRef<number[]>([]), frames = React.useRef<number[]>([]), phases = React.useRef<string[]>([])
    const install = () => {
        const g = graph.current as any; g.resetTree(true, true)
        for (const hostID of ['a', 'b']) {
            const host = g.addNode(`host-${hostID}`, ['infrastructure'], { Name: `host-${hostID}`, Type: 'host', State: 'UP' }, 5020)
            g.setParent(host, g.root)
            const bridge = g.addNode(`bridge-${hostID}`, ['infrastructure'], { Name: `bridge-${hostID}`, Type: 'bridge', State: 'UP' }, 7040)
            g.setParent(bridge, host)
            for (let i = 0; i < 30; i++) {
                const vm = g.addNode(`${hostID}-vm-${i}`, ['infrastructure'], { Name: `${hostID}-vm-${i}`, Type: 'libvirt', State: 'UP', CPUPercent: 23, MemoryPercent: 46 }, 7080)
                g.setParent(vm, host); g.addLink(`${hostID}-edge-${i}`, bridge, vm, ['layer2'], { RelationType: 'layer2' })
            }
        }
        g.activeNodeTag('infrastructure'); g.expandAllNodes(); g.zoomFitAfterRender(); g.completeTopologySync()
    }
    React.useEffect(() => {
        queue.current = new TopologyMessageQueue(install)
        const observer = new MutationObserver(() => {
            const host = document.querySelector('.startup-topology')!, phase = host.getAttribute('data-topology-startup')!
            if (phases.current[phases.current.length - 1] !== phase) phases.current.push(phase)
            if (phase === 'ready') setReport({ phases: phases.current.slice(), nodes: host.querySelectorAll('g.node').length,
                cards: host.querySelectorAll('.topology-object-card').length, links: host.querySelectorAll('path.link').length,
                longTasks: tasks.current.slice(), maxFrameMs: Math.max(...frames.current) })
        })
        observer.observe(document.querySelector('.startup-topology')!, { attributes: true, attributeFilter: ['data-topology-startup'] })
        const performanceObserver = new PerformanceObserver(list => tasks.current.push(...list.getEntries().map(entry => entry.duration)))
        performanceObserver.observe({ entryTypes: ['longtask'] })
        let previous = performance.now(), frame = 0
        const tick = () => { const now = performance.now(); frames.current.push(now - previous); previous = now; frame = requestAnimationFrame(tick) }
        frame = requestAnimationFrame(tick)
        const timer = setTimeout(() => queue.current?.push('snapshot'), 1200)
        return () => { clearTimeout(timer); cancelAnimationFrame(frame); observer.disconnect(); performanceObserver.disconnect(); queue.current?.dispose() }
    }, [])
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <nav style={{ padding: 12, borderBottom: '1px solid #eee' }}><strong>Netdive · 초기 진입 검증</strong>{' '}
            <Button onClick={() => { phases.current = []; tasks.current = []; frames.current = []; setReport({}); graph.current?.beginTopologyLoad(); queue.current?.beforeNextPaint(); setTimeout(() => queue.current?.push('snapshot'), 1200) }}>재진입 검증</Button>
            <Button onClick={() => graph.current?.zoomFit()}>화면 맞춤</Button></nav>
        <div style={{ display: 'flex' }}><aside style={{ width: 140, padding: 16 }}>Infrastructure<br />Kubernetes</aside>
            <Topology ref={graph} className="startup-topology" infrastructureVMLayout="compact" resourceDataEnabled={false}
                sortNodesFnc={(a, b) => a.id.localeCompare(b.id)} onNodeDblClicked={noop}
                groupSize={6} defaultNodeTag={() => 'infrastructure'} defaultLinkTagMode={() => LinkTagState.Visible}
                nodeAttrs={node => config.nodeAttrs(node)} linkAttrs={link => config.linkAttrs(link)} onClick={noop}
                onNodeSelected={noop} onLinkSelected={noop} onLinkTagChange={noop} onNodeClicked={node => graph.current?.selectNode(node.id)} />
        </div><pre aria-label="초기 진입 결과">{JSON.stringify(report)}</pre>
        <style>{`.startup-topology{height:600px;flex:1;min-width:0}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
