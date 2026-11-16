/** Uses production components and tokens. Examples are visual specimens, not live health or invented topology relations. */
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ConfigProvider, Segmented, Space } from 'antd'
import { Node } from '../../src/Topology'
import Config from '../../src/Config'
import { topologyNodePresentation } from '../../src/TopologyNodePresentation'
import { TopologyObjectNode } from '../../src/InfrastructureObjectNode'
import { topologyTokens, topologyComponentVariables, topologyLightVariables, TopologyCanvasPattern } from '../../src/design-system/TopologyTokens'
import '@fortawesome/fontawesome-free/css/all.css'
import '../../src/index.css'
import '../../src/antd-netdive.css'

const config = new Config()
const types = {
    infrastructure: ['switch', 'switchport', 'host', 'device', 'bond', 'bridge', 'ovsbridge', 'vlan', 'ovsport', 'internal', 'dummy', 'tuntap', 'libvirt'],
    kubernetes: ['cluster', 'node', 'namespace', 'deployment', 'statefulset', 'daemonset', 'job', 'cronjob', 'pod', 'persistentvolumeclaim', 'persistentvolume', 'storageclass']
}
const make = (domain: string, type: string, name = `example-${type}`) => {
    const node = new Node(`preview-${domain}-${type}-${name}`, [domain], { Type: type, Name: name,
        ...(domain === 'kubernetes' ? { Manager: 'k8s', ClusterName: 'preview', K8s: { Namespace: 'example' } } : {}) })
    const attrs = config.nodeAttrs(node), model = { ...topologyNodePresentation(node, { name, group: false }), group: false }
    return { model, attrs, domain: domain as 'infrastructure' | 'kubernetes' }
}
function Preview() {
    const [scale, setScale] = React.useState(.55)
    const [pattern, setPattern] = React.useState<TopologyCanvasPattern>('plain')
    const [selected, setSelected] = React.useState('selected')
    const samples = ([] as Array<ReturnType<typeof make> & { label: string }>).concat(...Object.entries(types).map(([domain, values]) => values.map(type => ({ ...make(domain, type), label: `${domain} / ${type}` }))))
    const vm = make('infrastructure', 'libvirt', 'k8s-lifecycle31-v13412-gfs2-r12-control-1a110d2d317')
    for (const tone of ['normal', 'warning', 'critical', 'unknown', 'inactive'] as const)
        samples.push({ ...vm, model: { ...vm.model, status: { tone, label: tone, description: `표현 검증용 ${tone} 샘플` } }, label: tone })
    samples.push({ ...vm, label: 'selected' })
    samples.push({ ...make('infrastructure', 'libvirt', 'autoScaleVm-AS-PROD-31-AS04-CONCURRENCY-1-rvajox'), label: 'long VM' })
    for (const domain of ['infrastructure', 'kubernetes']) {
        const sample = make(domain, domain === 'kubernetes' ? 'cluster' : 'libvirt', domain === 'kubernetes' ? '클러스터 그룹' : '가상머신 그룹')
        samples.push({ ...sample, model: { ...sample.model, group: true, children: { total: 39, normal: 30, warning: 2, critical: 1, inactive: 6 } }, label: `${domain} / group` })
    }
    return <ConfigProvider><main style={{ ...topologyComponentVariables, ...topologyLightVariables, padding: 24, minHeight: '100vh', color: topologyTokens.color.text, background: topologyTokens.color.canvas }}>
        <h1>Netdive 디자인 시스템 미리보기</h1>
        <p>실제 제품 컴포넌트 · 표시용 샘플이며 현재 자원 상태나 연결 관계를 뜻하지 않습니다.</p>
        <Space wrap style={{ marginBottom: 24 }}>
            <Segmented aria-label="미리보기 확대율" value={scale} onChange={value => setScale(Number(value))}
                options={[{ label: '55%', value: .55 }, { label: '33%', value: .33 }]} />
            <Segmented aria-label="미리보기 배경" value={pattern} onChange={value => setPattern(value as TopologyCanvasPattern)}
                options={[{ label: '순백색', value: 'plain' }, { label: '도트', value: 'dots' }]} />
            <a href="topology.html?nodes=all&connections=event-based">Infrastructure fixture</a>
            <a href="topology.html?domain=kubernetes&nodes=all&connections=event-based">Kubernetes fixture</a>
        </Space>
        <p>{scale === .33 ? `33%는 구조 탐색용입니다. 이름 ${(topologyTokens.node.nameSize * scale).toFixed(2)}px / 유형 ${(topologyTokens.node.typeSize * scale).toFixed(2)}px로 전체 이름 판독에는 확대·Hover Preview가 필요합니다.`
            : `55%: 198 × 61.6px / 이름 ${(topologyTokens.node.nameSize * scale).toFixed(1)}px / 유형 ${(topologyTokens.node.typeSize * scale).toFixed(1)}px. 클릭하면 선택 상태를 확인할 수 있습니다.`}</p>
        <section className="netdive-topology-canvas" data-canvas-pattern={pattern} data-topology-theme="light"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 28, padding: 24, border: '1px solid var(--topology-object-border)' }}>
            {samples.map(({ model, attrs, domain, label }) => <div key={label}>
                <p style={{ fontSize: 12, color: 'var(--topology-object-muted)', margin: '0 0 10px' }}>{label}</p>
                <svg width={topologyTokens.node.width * scale} height={topologyTokens.node.height * scale}
                    viewBox={`0 0 ${topologyTokens.node.width} ${topologyTokens.node.height}`} style={{ overflow: 'visible', display: 'block' }}>
                    <g className="topology-scene"><g transform={`translate(${topologyTokens.node.width / 2},${topologyTokens.node.height / 2})`}
                        className={`node node-infrastructure-object ${model.group ? 'node-group-card' : ''} ${selected === label ? 'node-selected' : ''}`}
                        onClick={() => setSelected(label)}>
                        <rect className="node-card-bg" x={-topologyTokens.node.width / 2} y={-topologyTokens.node.height / 2}
                            width={topologyTokens.node.width} height={topologyTokens.node.height} rx={topologyTokens.node.radius} />
                        <TopologyObjectNode model={model} domain={domain} icon={attrs.icon} iconClass={attrs.iconClass} href={attrs.href} />
                    </g></g>
                </svg>
            </div>)}
        </section>
    </main></ConfigProvider>
}
createRoot(document.getElementById('root')!).render(<Preview />)
