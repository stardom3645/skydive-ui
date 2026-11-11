/** Frozen screenshot-shaped geometry: renders the real cards and production
 * traffic router without changing or depending on the placement engine. */
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ConfigProvider, Space } from 'antd'
import { createMuiTheme } from '@material-ui/core/styles'
import { styles } from '../../src/AppStyles'
import { Node } from '../../src/Topology'
import Config from '../../src/Config'
import { topologyNodePresentation } from '../../src/TopologyNodePresentation'
import { TopologyNodeCard } from '../../src/TopologyNodeCard'
import { routeInfrastructureTraffic } from '../../src/InfrastructureTrafficRouting'
import { routeCardHits } from '../../src/InfrastructureCompactRouting'
const reportedBridgeCorridor = (_count: number) => ({
    cards: [
        { id: 'bridge0', type: 'bridge', x: 400, y: 0, width: 340, height: 136 },
        { id: 'brenol2399-193', type: 'bridge', x: 0, y: 500, width: 480, height: 300 },
        { id: 'brenol2399-195', type: 'bridge', x: 544, y: 500, width: 480, height: 300 },
        { id: 'enp0s20', type: 'device', x: 270, y: 1100, width: 340, height: 136 }
    ],
    edges: [{ id: 'bridge-port', sourceID: 'bridge0', targetID: 'enp0s20' }]
})
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config()
const tokens = Object.entries(styles(createMuiTheme()).app).reduce((all, [key, value]) => key.startsWith('--') ? { ...all, [key]: value } : all, {})
const names = { bridges: '가상 브릿지 그룹', vlans: 'VLAN 그룹', routers: '가상 라우터 그룹', 'vm-group': 'VM 그룹' }
function Preview() {
    const [count, setCount] = React.useState(30)
    const scene = React.useMemo(() => {
        const { cards, edges } = reportedBridgeCorridor(count), started = performance.now()
        const routes = routeInfrastructureTraffic(cards, edges)
        const ms = performance.now() - started
        const report = { objects: cards.length, edges: edges.length, routes: routes.size,
            horizontalDepartures: Array.from(routes.values()).filter(route => /^M[^CQL]+ L/.test(route.path)).length,
            cardHits: edges.reduce((total, edge) => total + routeCardHits(edge, routes.get(edge.id)!.points, cards), 0), routingMs: +ms.toFixed(1) }
        return { cards, edges, routes, report }
    }, [count])
    return <ConfigProvider><main className="netdive-ant-theme" style={tokens}>
        <Space style={{ padding: 12 }}><strong>노드 사이 통로 중앙 정렬 · 실제 카드와 라우팅</strong>
            
            <span>카드 좌표 고정 · 실제 라우팅 함수</span>
        </Space>
        <pre aria-label="중앙 정렬 검증" style={{ margin: 0, padding: '0 12px' }}>{JSON.stringify(scene.report)}</pre>
        <svg width="960" height="780" viewBox="-400 -200 1700 1450" style={{ background: '#fafcff' }}>
            {[975, 1578, 2106, ...scene.cards.filter(card => card.id.startsWith('vm-') && !('group' in card && card.group)).map(card => card.y)]
                .filter((y, i, all) => all.indexOf(y) === i).map(y => <line key={y} x1={-1400} x2={3000} y1={y - 300} y2={y - 300} stroke="#dbe3ed" strokeWidth={3} />)}
            {scene.edges.map(edge => <path key={edge.id} data-edge-id={edge.id} d={scene.routes.get(edge.id)!.path}
                fill="none" stroke="var(--topology-object-group-border, #9aaec9)" strokeWidth={7} />)}
            {scene.cards.map(card => {
                const name = names[card.id] || card.id
                const node = new Node(card.id, ['infrastructure'], { Name: name, Type: card.type, State: 'UP', CPUPercent: 2.3, MemoryPercent: 53.7 }, undefined,
                    card.type === 'libvirt' ? 7080 : 7040)
                const model = { ...topologyNodePresentation(node, { name, group: !!('group' in card && card.group), children: [], cardLayout: { height: card.height } }),
                    width: card.width, height: card.height }
                const attrs = config.nodeAttrs(node)
                return <g key={card.id} data-card-id={card.id} transform={`translate(${card.x},${card.y})`}>
                    <rect x={-card.width / 2} y={-card.height / 2} width={card.width} height={card.height} rx={14}
                        fill="white" stroke={card.id === 'bridge0' ? '#1677ff' : '#dbe3ed'} strokeWidth={card.id === 'bridge0' ? 6 : 3} />
                    <TopologyNodeCard model={model} icon={attrs.icon} iconClass={attrs.iconClass} showStatusBadges={false} />
                </g>
            })}
        </svg>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
