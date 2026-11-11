/** Offline interaction fixture. Click-reenter drives the real D3 enter handler
 * after a native pointer click, for browser drivers without a hover command. */
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ConfigProvider, Space } from 'antd'
import { zoomIdentity } from 'd3-zoom'
import { Topology, LinkTagState, Node } from '../../src/Topology'
import Config from '../../src/Config'
import { createMuiTheme } from '@material-ui/core/styles'
import { styles } from '../../src/AppStyles'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config(), noop = () => undefined
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
const calls = { tree: 0, cards: 0 }
for (const [name, key] of [['renderTree', 'tree'], ['renderNodeContents', 'cards']]) {
    const original = (Topology.prototype as any)[name]
    ;(Topology.prototype as any)[name] = function (...args: any[]) { calls[key]++; return original.apply(this, args) }
}
function geometry() {
    const values = Array.from(document.querySelectorAll('.hover-preview-topology g.node')).map(n => [n.id, n.getAttribute('transform'),
        n.querySelector('.node-card-bg')?.getAttribute('width'), n.querySelector('.node-card-bg')?.getAttribute('height')])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    return JSON.stringify(values) + Array.from(document.querySelectorAll('.hover-preview-topology path.link')).map(n => [n.id, n.getAttribute('d')]).sort().join('|')
}
function Preview() {
    const ref = React.useRef<Topology>(null), reenter = React.useRef(true), baseline = React.useRef('')
    const [detail, setDetail] = React.useState('없음'), [zoom, setZoom] = React.useState(.2), [report, setReport] = React.useState<any>({})
    const [live, setLive] = React.useState(false), [ticks, setTicks] = React.useState(0)
    const [layer, setLayer] = React.useState('infrastructure'), [panel, setPanel] = React.useState(false)
    const populate = (count = 30, target = 'infrastructure') => {
        setLayer(target)
        const g = ref.current as any; g.resetTree(true, true)
        const add = (id: string, type: string, weight: number, parent?: Node) => {
            const n = g.addNode(id, [target], { Name: id, Type: type, State: 'UP', CPUPercent: 23, MemoryPercent: 46,
                ...(target === 'kubernetes' ? { Manager: 'k8s', ClusterName: 'preview-cluster', Namespace: 'application',
                    K8s: { Extra: { ObjectMeta: { UID: id, Name: id, Namespace: 'application' },
                        Status: { Phase: 'Running', ReadyReplicas: 3 }, Spec: { Replicas: 3 } } } } : {}) }, weight)
            g.setParent(n, parent || g.root); return n
        }
        if (target === 'kubernetes') {
            const cluster = add('preview-cluster', 'cluster', 3010)
            add('worker-01', 'node', 3020, cluster)
            const namespace = add('application', 'namespace', 3030, cluster)
            for (let i = 0; i < 10; i++) {
                const workload = add(`deployment-${i}`, 'deployment', 3035, namespace)
                for (let p = 0; p < 3; p++) {
                    const pod = add(`pod-${i}-${p}`, 'pod', 3040, workload)
                    pod.data.K8s.Extra.ObjectMeta.OwnerReferences = [{ UID: workload.id, Name: workload.id, Kind: 'Deployment', Controller: true }]
                    g.addLink(`owner-${pod.id}`, workload, pod, ['ownership'], { KubernetesPodOwnershipGuide: true })
                }
            }
        } else {
        const host = add('host-01', 'host', 5020)
        for (let i = 0; i < 8; i++) add(`nic-${i}`, 'device', 5030, host)
        add('vlan134', 'vlan', 5040, host)
        const bridge = add('br0', 'ovsbridge', 7040, host)
        add('ccvm', 'libvirt', 7060, host)
        for (let i = 0; i < count; i++) {
            const node = add(`vm-${String(i).padStart(3, '0')}`, 'libvirt', 7080, host)
            if (i === 1) node.data.State = 'ERROR'
            g.addLink(`traffic-${i}`, bridge, node, ['layer2'], { RelationType: 'layer2' })
        }
        }
        g.activeNodeTag(target); g.completeTopologySync(); g.expandAllNodes()
        g.setZoomLevel(.2, false)
    }
    const focus = (id: string, edge = false) => {
        const g = ref.current as any, n = g.d3nodes.get(id), scale = g.currentZoom(), size = g.viewSize()
        if (!n) return
        g.svg.call(g.zoom.transform, zoomIdentity.translate((edge ? size.width - 50 : size.width * .4) - n.x * scale,
            (edge ? size.height - 60 : size.height * .45) - n.y * scale).scale(scale))
    }
    React.useEffect(() => { populate(); const timer = setTimeout(() => focus('vm-000'), 700); return () => clearTimeout(timer) }, [])
    React.useEffect(() => {
        if (!live) return undefined
        const timer = setInterval(() => { ref.current?.renderTree(); setTicks(value => value + 1) }, 750)
        return () => clearInterval(timer)
    }, [live])
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <Space wrap style={{ padding: 10 }}><strong>Hover Preview · 합성 데이터</strong>
            {[.1, .15, .19, .2, .21, .35].map(k => <Button key={k} onClick={() => ref.current?.setZoomLevel(k, false)}>{+(k * 100).toFixed(1)}%</Button>)}
            <Button onClick={() => populate(100)}>100 VM</Button>
            <Button onClick={() => populate(30, 'kubernetes')}>Kubernetes</Button>
            {[['호스트', 'host-01'], ['VM', 'vm-000'], ['문제 VM', 'vm-001'], ['NIC', 'nic-0'], ['VLAN', 'vlan134'], ['브릿지', 'br0'], ['시스템 VM', 'ccvm'], ['그룹', 'host-01_libvirt_7080']].map(([label, id]) =>
                <Button key={id} onClick={() => focus(id)}>{label}</Button>)}
            {[['클러스터', 'preview-cluster'], ['파드', 'pod-0-0'], ['K8s 그룹', 'application_deployment_3035']].map(([label, id]) => <Button key={id} onClick={() => focus(id)}>{label}</Button>)}
            <Button onClick={() => focus('vm-000', true)}>오른쪽 하단</Button>
            <Button onClick={() => setPanel(value => !value)}>상세 패널</Button>
            <Button onClick={() => setTimeout(() => setPanel(true), 2000)}>2초 후 패널</Button>
            <Button onClick={() => { baseline.current = geometry(); calls.tree = calls.cards = 0; setReport({ ...calls, sameGeometry: true }) }}>기준 저장</Button>
            <Button onClick={() => setReport({ ...calls, sameGeometry: geometry() === baseline.current })}>성능 확인</Button>
            <label><input type="checkbox" defaultChecked onChange={e => { reenter.current = e.target.checked }} />클릭 후 Hover 재진입 검사</label>
            <label><input type="checkbox" checked={live} onChange={e => setLive(e.target.checked)} />실시간 갱신 검사</label>
        </Space>
        <div role="status">배율 {zoom * 100}% · 상세 이동: {detail} · 갱신 {ticks}회</div>
        <Topology ref={ref} className="hover-preview-topology" resourceDataEnabled={false} infrastructureVMLayout="compact"
            onClick={noop} sortNodesFnc={(a, b) => a.id.localeCompare(b.id)} groupSize={6}
            defaultNodeTag={() => layer} defaultLinkTagMode={() => LinkTagState.Visible}
            nodeAttrs={n => config.nodeAttrs(n)} linkAttrs={l => config.linkAttrs(l)} onNodeSelected={noop}
            onLinkSelected={noop} onLinkTagChange={noop} onZoomChange={setZoom}
            onNodeDblClicked={noop} onNodeClicked={node => {
                ref.current?.selectNode(node.id)
                setDetail(node.id)
                if (reenter.current) setTimeout(() => {
                    const anchor = document.getElementById(`node-${node.id}`)
                    if (anchor?.matches(':hover')) anchor.dispatchEvent(new MouseEvent('mouseenter'))
                }, 0)
            }} />
        <pre aria-label="Hover 성능 결과">{JSON.stringify(report)}</pre>
        <aside data-netdive-object-panel="true" style={{ position: 'fixed', right: 0, top: 100, bottom: 0, width: panel ? 320 : 0,
            visibility: panel ? 'visible' : 'hidden', background: '#fff', borderLeft: '1px solid #ddd', zIndex: 1000 }}>기존 상세 패널 영역 · {detail}</aside>
        <style>{`.hover-preview-topology{width:100%;height:600px}`}</style>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
