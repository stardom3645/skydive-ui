import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Render the real content component without loading browser-only CSS/tooltips.
const source = fs.readFileSync(path.resolve(__dirname, '../src/TopologyHoverPreviewContent.tsx'), 'utf8')
const context: any = { exports: {}, require: (name: string) => name === 'react' ? React
    : name === './TopologyNodeCard' ? { TopologyTypeIcon: () => React.createElement('i'), TopologyVMIcons: () => React.createElement('i') }
        : { TopologyNodeStatusIndicator: ({ status }: any) => React.createElement('span', { 'aria-label': status.label }) } }
vm.createContext(context)
vm.runInContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText, context)
const render = (changes: any) => renderToStaticMarkup(React.createElement(context.exports.TopologyHoverPreviewContent,
    { icon: '', model: { kind: '네트워크 인터페이스', name: 'NIC 그룹', subtitle: '', infrastructure: true,
        group: true, status: { tone: 'normal', label: '이상 없음', description: '' }, metrics: [],
        children: { total: 15, normal: 15, warning: 0, critical: 0, inactive: 0 }, ...changes } }))

describe('Compact hover content semantics', () => {
    it('deduplicates equal counts and hides zero findings without calling Down an incident', () => {
        const html = render({ groupResourceCount: 15, linkStates: { up: 7, down: 6, unknown: 2 } })
        assert.equal((html.match(/>15</g) || []).length, 2) // one count + one health count
        assert.doesNotMatch(html, /전체 15|하위 이상<|자체 이상</)
        assert.match(html, /Down <strong>6/); assert.match(html, /미확인 <strong>2/)
        assert.match(html, /이상 없음 <strong>15/)
    })
    it('retains different recursive/direct totals and inactive resources', () => {
        const html = render({ kind: '사용자 가상머신', name: 'VM 그룹', groupResourceCount: 76,
            children: { total: 39, normal: 37, warning: 0, critical: 0, inactive: 2 } })
        assert.match(html, /전체 76개/); assert.match(html, /직접 39/)
        assert.match(html, /이상 없음 <strong>37/); assert.match(html, /비활성 <strong>2/)
    })
    it('never upgrades LLDP discovery to collected health or link operation', () => {
        const html = render({ lldpDiscoveryCount: 15, linkStates: { up: 7, down: 6, unknown: 2 } })
        assert.match(html, /LLDP 발견/); assert.match(html, /운영 상태 미수집/)
        assert.doesNotMatch(html, /이상 없음|Down/)
    })
    it('preserves full general-object names, all metrics, sources and network information', () => {
        const name = 'autoScaleVm-AS-PROD-31-AS04-CONCURRENCY-1-rvajox'
        const html = render({ name, group: false, children: undefined, networkSummary: 'ADMIN-L2-Network', metrics: [
            { key: 'cpu', label: 'CPU', value: '2.3%', description: '할당 자원 8Core' },
            { key: 'memory', label: '메모리', value: '47.7%' },
            { key: 'root-disk', label: '루트 디스크', value: '249.74GiB / 382.35GiB' }] })
        for (const text of [name, 'ADMIN-L2-Network', '2.3%', '47.7%', '249.74GiB / 382.35GiB', '할당 자원 8Core']) assert.ok(html.includes(text), text)
    })
    it('preserves service-VM agent state and a real zero console-session count', () => {
        const html = render({ group: false, children: undefined, systemVMInformation: { role: '콘솔 프록시 VM',
            purpose: '브라우저와 VM 콘솔 연결 중계', state: { key: 'state', label: '실행 상태', value: '실행 중' },
            agent: { key: 'agent', label: '에이전트 연결', value: '연결됨' }, sessions: 0 } })
        assert.match(html, /실행 중/); assert.match(html, /연결됨/); assert.match(html, /활성 콘솔 세션 0개/)
    })
})
