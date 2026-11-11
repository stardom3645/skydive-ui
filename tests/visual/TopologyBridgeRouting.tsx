/** Collected-link fixture: hidden NICs, collapsed groups and multi-row VMs. */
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
function Preview() {
    const ref = React.useRef<Topology>(null), timing = React.useRef(0)
    const [count, setCount] = React.useState(30), [report, setReport] = React.useState<any>({})
    const populate = (count: number) => {
        setCount(count); setReport({})
        const graph = ref.current as any
        graph.resetTree(true, true)
        const add = (id: string, type: string, weight: number, parent?: Node) => {
            const node = graph.addNode(id, ['infrastructure'], { Name: id, Type: type, State: 'UP', CPUPercent: 23, MemoryPercent: 46 }, weight)
            graph.setParent(node, parent || graph.root); return node
        }
        const host = add('host-01', 'host', 5020); host.state.expanded = true
        const bridge = add('br-int', 'ovsbridge', 7040, host), other = add('cloud0', 'ovsbridge', 7040, host)
        for (let i = 0; i < 12; i++) add(`vlan-${i}`, 'vlan', 7041, host)
        for (let i = 0; i < 12; i++) add(`bridge-${i}`, 'bridge', 7042, host)
        const connect = (owner: Node, id: string, weight: number, measured = true, remote = bridge) => {
            const nic = add(id, 'tun', weight, owner)
            nic.data.Driver = 'tun'
            if (measured) nic.data.LastUpdateMetric = { Start: 1000, Last: 11000, RxBytes: 200000 + graph.links.size * 10000, TxBytes: 10000 }
            graph.addLink(`edge-${id}`, remote, nic, ['layer2'], { RelationType: 'layer2' })
        }
        for (let i = 0; i < 8; i++) connect(host, `host-nic-${i}`, 7050)
        const system = add('ccvm', 'libvirt', 7060, host)
        connect(system, 'ccvm-nic', 7061)
        const router = add('r-1-VM', 'libvirt', 7070, host)
        connect(router, 'router-nic', 7071)
        for (let i = 0; i < count; i++) {
            const vm = add(`vm-${String(i).padStart(3, '0')}`, 'libvirt', 7080, host)
            connect(vm, `vm-nic-${i}`, 7090, i !== 5)
            if (i === 0) connect(vm, 'vm-nic-extra', 7090)
            if (i < 4) connect(vm, `cloud-nic-${i}`, 7090, true, other)
        }
        graph.activeNodeTag('infrastructure'); graph.completeTopologySync()
        const group = graph.groups.get('host-01_libvirt_7080')
        group.wrapped.state.expanded = group.wrapped.state.groupFullSize = true
        graph.setFullGroupDisplay(group.wrapped, true)
        timing.current = 0; graph.renderTree(); graph.zoomFit()
    }
    const inspect = () => {
        const graph = ref.current as any
        const expected = Array.from(graph.links.values()).filter((link: any) => link.source.id === 'br-int') as any[]
        const shown = expected.filter(link => {
            const el = document.getElementById(`link-${link.id}`)
            return el?.getAttribute('d') && Number(getComputedStyle(el).opacity) > 0
        })
        setReport({ VMs: count, collected: expected.length, shown: shown.length, missing: expected.filter(link => !shown.includes(link)).map(link => link.id),
            routingMs: +timing.current.toFixed(2), unmeasuredLabel: document.querySelector('#link-label-edge-vm-nic-5')?.textContent || '',
            labels: document.querySelectorAll('g.link-label').length })
    }
    React.useEffect(() => {
        const graph = ref.current as any, route = graph.updateInfrastructureTrafficRoutes.bind(graph)
        graph.updateInfrastructureTrafficRoutes = (...args: any[]) => { const started = performance.now(); const result = route(...args); timing.current += performance.now() - started; return result }
        populate(30)
    }, [])
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <Space wrap style={{ padding: 10 }}><strong>브릿지 연결선 · 합성 수집 데이터</strong>
            {[30, 50].map(n => <Button key={n} onClick={() => populate(n)}>{n} VM</Button>)}
            <Button onClick={() => ref.current?.selectNode('br-int')}>br-int 선택</Button>
            <Button onClick={() => (ref.current as any)?.unselectAllNodes()}>선택 해제</Button>
            <Button onClick={() => ref.current?.focusNodeConnections('br-int')}>직접 연결 탐색</Button>
            <Button onClick={() => { const graph = ref.current as any; graph.expand(graph.groups.get('host-01_tun_7050').wrapped) }}>NIC 그룹 펼침·접힘</Button>
            <Button onClick={() => ref.current?.zoomFit()}>화면 맞춤</Button>
            <Button onClick={inspect}>연결 검증</Button>
        </Space>
        <Topology ref={ref} className="bridge-routing-topology" resourceDataEnabled={false} infrastructureVMLayout="compact"
            onClick={noop} sortNodesFnc={(a, b) => a.id.localeCompare(b.id)} groupSize={6}
            defaultNodeTag={() => 'infrastructure'} defaultLinkTagMode={() => LinkTagState.EventBased}
            nodeAttrs={n => config.nodeAttrs(n)} linkAttrs={l => config.linkAttrs(l)} onNodeSelected={noop}
            onLinkSelected={noop} onLinkTagChange={noop} onNodeDblClicked={node => ref.current?.expand(node)}
            onNodeClicked={node => ref.current?.selectNode(node.id)} />
        <pre aria-label="브릿지 연결 검증">{JSON.stringify(report, null, 2)}</pre>
        <style>{`body{overflow-y:scroll}.bridge-routing-topology{width:100%;height:850px}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
