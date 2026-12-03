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
const render = (changes: any, props = {}) => renderToStaticMarkup(React.createElement(context.exports.TopologyHoverPreviewContent,
    { icon: '', ...props, model: { kind: '네트워크 인터페이스', name: 'NIC 그룹', subtitle: '', infrastructure: true,
        group: true, status: { tone: 'normal', label: '이상 없음', description: '' }, metrics: [],
        children: { total: 15, normal: 15, warning: 0, critical: 0, inactive: 0 }, ...changes } }))

describe('Compact hover content semantics', () => {
    it('limits infrastructure identification to identity and measured status', () => {
        const model = { name: 'VM 그룹', kind: '사용자 가상머신', group: true, groupResourceCount: 76,
            children: { total: 38, normal: 36, warning: 0, critical: 0, inactive: 2 },
            networkSummary: 'private network', metrics: [{ key: 'cpu', label: 'CPU', value: '12%' }],
            status: { tone: 'normal', label: '이상 없음' } }
        const view = (changes = {}) => renderToStaticMarkup(React.createElement(context.exports.TopologyIdentityPreviewContent,
            { model: { ...model, ...changes } }))
        const group = view()
        assert.match(group, /VM 그룹.*사용자 가상머신 · 전체 76개/)
        assert.match(group, /비활성 2개 · 직접 객체 기준/)
        assert.doesNotMatch(group, /CPU|private network|연결 대상|정상 36|button/)
        const node = view({ name: 'ccvm', kind: '시스템 가상머신', group: false, groupResourceCount: undefined })
        assert.match(node, /ccvm.*시스템 가상머신.*이상 없음/)
        assert.doesNotMatch(node, /CPU|private network|button/)
    })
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
    it('shows measured group aggregates and gives the object name its own detail action', () => {
        const props = { onInspectName: () => undefined, groupRelations: { targetCount: 15, viaCount: 39 } }
        const html = render({ name: 'VM 그룹', kind: '사용자 가상머신', groupResourceCount: 76,
            children: { total: 38, normal: 36, warning: 0, critical: 0, inactive: 2 } }, props)
        assert.match(html, /<button[^>]*aria-label="VM 그룹 상세 정보 열기"/)
        assert.match(html, /사용자 가상머신 · 전체 76개/)
        assert.match(html, /직접 객체<\/dt><dd>38/)
        assert.match(html, /연결 대상<\/dt><dd>15/)
        assert.match(html, /공유 객체<\/dt><dd>39/)
        assert.match(html, /직접 객체 상태/)
        assert.match(html, /정상 <strong>36/); assert.match(html, /비활성 <strong>2/)
        assert.doesNotMatch(render({}, { onInspectName: props.onInspectName }), /연결 대상|공유 객체/)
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
    it('uses measured VM network counts and preserves system roles and their available metrics', () => {
        const html = render({ name: 'a-long-system-vm-name', kind: '시스템 가상머신', group: false, children: undefined,
            networkCount: 1, networkSummary: 'a verbose private network',
            metrics: [{ key: 'cpu', label: 'CPU', value: '1.2%' }],
            systemVMInformation: { role: '콘솔 프록시 VM', purpose: 'VM 콘솔 연결 중계',
                state: { key: 'state', label: '실행 상태', value: '실행 중' },
                agent: { key: 'agent', label: '에이전트 연결', value: '연결됨' }, sessions: 0 }
        }, { onInspectName: () => undefined, vmQuickView: true })
        assert.match(html, /<span>a-long-system-vm-name<\/span><svg/)
        assert.match(html, /시스템 가상머신 · 콘솔 프록시 VM · 네트워크 1개/)
        assert.match(html, /1\.2%.*실행 중.*연결됨.*활성 콘솔 세션 0개/)
        assert.doesNotMatch(html, /a verbose private network|메모리|루트 디스크/)
    })
})
