import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { TOPOLOGY_HOVER_PREVIEW_WIDTH, TOPOLOGY_HOVER_PREVIEW_DELAY, topologyHoverPreviewViewport, topologyHoverPreviewEnabled as enabled, topologyHoverPreviewPosition as position, topologyIdentityPreviewPosition } from '../src/TopologyHoverPreviewLayout'

function previewProbe() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/TopologyHoverPreview.tsx'), 'utf8')
    const ast = ts.createSourceFile('Preview.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const declaration = ast.statements.filter(ts.isClassDeclaration).find(c => c.name?.text === 'TopologyHoverPreview')!
    const timers = new Map<number, () => void>(), inspected: string[] = [], events: string[] = [], delays: number[] = []
    let timerID = 0, scale = .2, connected = true, hovered = true, updates = 0
    const context: any = { React: { PureComponent: class { state: any; constructor(public props: any) {} setState(next: any) { updates++; this.state = { ...this.state, ...next } } }, createRef: () => ({ current: null }),
            Fragment: 'fragment', createElement: (type: any, props: any, ...children: any[]) => ({ type, props, children }) },
        createPortal: (tree: any) => tree, TopologyHoverPreviewContent: 'preview-content', TOPOLOGY_HOVER_PREVIEW_WIDTH, topologyHoverPreviewPosition: position,
        topologyHoverPreviewEnabled: enabled, TOPOLOGY_HOVER_PREVIEW_DELAY, topologyHoverPreviewViewport, TOPOLOGY_TOOLTIP_DISMISS_EVENT: 'dismiss', Event: class { constructor(public type: string) {} },
        document: { querySelectorAll: () => [] },
        getComputedStyle: (element: any) => ({ length: 1, 0: '--topology-object-text', getPropertyValue: () => '#25334b', borderTopLeftRadius: element.radius }),
        window: { innerWidth: 1000, innerHeight: 700, setTimeout: (fn: () => void, delay: number) => { delays.push(delay); timers.set(++timerID, fn); return timerID }, clearTimeout: (id: number) => timers.delete(id),
            dispatchEvent: (event: any) => events.push(event.type) } }
    vm.createContext(context)
    vm.runInContext(ts.transpile(declaration.getText(ast).replace('export ', '') + '; this.Preview = TopologyHoverPreview',
        { target: ts.ScriptTarget.ES2018, jsx: ts.JsxEmit.React }), context)
    const preview = new context.Preview({ getZoom: () => scale, onInspect: (id: string) => inspected.push(id) })
    const attrs = new Map<string, string>(), paint = new Map<string, string>()
    const anchor = { get isConnected() { return connected }, matches: () => hovered,
        querySelector: (selector: string) => {
            if (selector === '.topology-object-node__type' || selector === '.topology-object-node__type[role="button"]'
                || selector.startsWith('[aria-describedby=')) return null
            assert.equal(selector, ':scope > .node-card-bg')
            return { getBoundingClientRect: () => ({ left: 100, right: 100 + 440 * scale, top: 100, bottom: 100 + 384 * scale, width: 440 * scale, height: 384 * scale }) }
        },
        setAttribute: (key: string, value: string) => attrs.set(key, value), removeAttribute: (key: string) => attrs.delete(key),
        style: { setProperty: (key: string, value: string) => paint.set(key, value), removeProperty: (key: string) => paint.delete(key) },
        getBoundingClientRect: () => ({ left: 100, right: 140, top: 100, bottom: 140, width: 40, height: 40 }) }
    const card = (id: string): any => ({ id, model: Object.freeze({ name: id, width: 440, height: 384, status: { label: '확인 필요' }, metrics: [{ key: 'cpu', value: '23%' }] }), icon: '' })
    const flush = () => { const pending = Array.from(timers.values()); timers.clear(); pending.forEach(fn => fn()) }
    return { preview, anchor, attrs, paint, card, flush, timers, inspected, events, delays, updates: () => updates,
        zoom: (value: number) => { scale = value }, connected: (value: boolean) => { connected = value }, hovered: (value: boolean) => { hovered = value } }
}

describe('Topology Hover Preview', () => {
    it('places passive Hover clear of Quick View or omits it when all sides are blocked', () => {
        const anchor = { left: 270, right: 306, top: 112, bottom: 148 }
        const size = { width: 224, height: 72 }
        const viewport = { width: 600, height: 350, top: 64 }
        assert.deepEqual(topologyIdentityPreviewPosition(anchor, size, viewport,
            { left: 270, right: 580, top: 158, bottom: 320 }), { left: 34, top: 112 })
        assert.equal(topologyIdentityPreviewPosition(anchor, size, viewport,
            { left: 8, right: 590, top: 72, bottom: 342 }), undefined)
    })
    it('shows a selected object immediately and keeps it available through another click on that object', () => {
        const p = previewProbe(), card = { ...p.card('NIC group'), compact: true }
        const box = p.anchor.querySelector(':scope > .node-card-bg')
        const target = {}
        p.anchor.querySelector = (selector: string) => selector === ':scope > .node-card-bg' ? box : null
        Object.assign(p.anchor, { contains: (node: object) => node === target })
        p.hovered(false)
        p.preview.show(card, p.anchor, 'selection')
        assert.strictEqual(p.preview.state.card, card)
        assert.equal(p.timers.size, 0)
        p.preview.onOutsideMove({ type: 'mousedown', target })
        p.preview.leave()
        p.preview.dismissTransient()
        p.preview.show(p.card('neighbor'), p.anchor)
        assert.strictEqual(p.preview.state.card, card)
        p.preview.onOutsideMove({ type: 'mousedown', target: {} })
        assert.equal(p.preview.state.card, undefined)
    })
    it('lists the first three VM targets and opens the original relationship scope with all evidence', () => {
        const p = previewProbe(), card = p.card('vm')
        card.model = { ...card.model, infrastructure: true, resourceType: 'libvirt', kind: '사용자 가상머신' }
        Object.assign(p.anchor, { closest: () => null })
        let inspected = 0
        const overview = { targetCount: 5, viaCount: 6, relationCount: 8, drawnCount: 1, group: false,
            kinds: [{ label: '가상 네트워크', count: 8 }], onInspect: () => { inspected++ },
            targets: [1, 2, 3, 4].map(n => ({ id: String(n), name: `bridge-${n}`, relationCount: n,
                viaCount: 1, via: ['private IP and network'] })) }
        p.preview.show(card, p.anchor, 'selection', overview)
        const elements = (tree: any): any[] => Array.isArray(tree) ? tree.reduce((all, child) => all.concat(elements(child)), [])
            : tree?.type ? [tree, ...elements(tree.children)] : []
        const content = (tree: any): string => Array.isArray(tree) ? tree.map(content).join('')
            : tree?.type ? content(tree.children) : typeof tree === 'string' || typeof tree === 'number' ? String(tree) : ''
        const rendered = p.preview.render()
        const renderedElements = elements(rendered)
        assert.deepEqual(renderedElements.filter(element => element.type === 'li').map(content),
            ['bridge-11건', 'bridge-22건', 'bridge-33건'])
        assert.match(content(rendered), /대상 5개 · 공유 객체 6개.*추가 2개.*원본 관계 8개 보기/)
        assert.doesNotMatch(content(rendered), /private IP and network|캔버스에 경유 관계/)
        const original = renderedElements.find(element => element.type === 'button')
        original.props.onClick({ stopPropagation() {} })
        assert.equal(inspected, 1)
        assert.equal(overview.targets.length, 4)
    })
    it('matches the projected group corners at 33%, 55% and 100%, including expanded headers', () => {
        for (const scale of [.33, .55, 1]) for (const [size, radius] of [[72, 12], [40, 7]]) {
            const p = previewProbe()
            const rect = { left: 100, top: 100, right: 100 + size * scale, bottom: 100 + size * scale, width: size * scale, height: size * scale }
            p.anchor.querySelector = (selector: string): any => selector === '.topology-object-node__type'
                ? { closest: () => ({}), offsetWidth: size, radius: `${radius}px`, getBoundingClientRect: () => rect } : null
            p.preview.show({ ...p.card('NIC group'), compact: true }, p.anchor); p.flush()
            const halo = p.preview.render().children[0]
            assert.ok(Math.abs(halo.props.style.borderRadius - (radius * scale + 1)) < 1e-6)
            assert.equal(halo.props.style.width, rect.width + 2)
        }
    })
    it('anchors an Icon Field preview and circular halo to the rendered icon instead of its invisible hit slot', () => {
        const p = previewProbe(), rect = { left: 300, right: 331, top: 250, bottom: 281, width: 31, height: 31 }
        p.anchor.querySelector = (selector: string): any => selector === '.topology-object-node__type'
            ? { getBoundingClientRect: () => rect } : null
        const card = { ...p.card('bridge0'), compact: true }
        p.preview.show(card, p.anchor); p.flush()
        assert.equal(p.preview.state.anchor.width, 31)
        assert.equal(p.preview.state.source.width, 31)
        const halo = p.preview.render().children[0]
        assert.equal(halo.props.style.width, 33)
        assert.equal(halo.props.style.borderRadius, '50%')
        assert.strictEqual(p.preview.state.card.model, card.model)
    })
    it('positions using measured, wrapping screen content instead of legacy SVG aspect ratio', () => {
        const p = previewProbe(); p.preview.show(p.card('long-name'), p.anchor); p.flush()
        p.preview.element.current = { querySelector: () => ({ getBoundingClientRect: () => ({ height: 250 }) }) }
        p.preview.measurePreview()
        assert.equal(p.preview.state.previewHeight, 252)
        const overlay = p.preview.render().children[1]
        assert.equal(overlay.props.style.width, 280)
        assert.equal(overlay.props.style.top, 152)
        p.preview.hide(); assert.equal(p.preview.state.previewHeight, undefined)
    })
    it('previews compact identities at every valid graph scale using the complete legacy model', () => {
        for (const scale of [.1, .55, 1, 2]) {
            const p = previewProbe(), card = { ...p.card('host'), compact: true }
            p.zoom(scale); p.preview.show(card, p.anchor); p.flush()
            assert.strictEqual(p.preview.state.card.model, card.model)
            assert.equal(p.preview.state.card.model.metrics[0].value, '23%')
            p.preview.suspend(); assert.equal(p.preview.state.card, undefined)
        }
    })
    it('uses the actual inclusive 20% boundary, independent of the rounded readout', () => {
        assert.equal(TOPOLOGY_HOVER_PREVIEW_WIDTH, 280)
        for (const scale of [.1, .19, .1999, .2]) assert.equal(enabled(scale), true)
        for (const scale of [.200001, .2049, .21, .55, 1, 0, -1, NaN, Infinity]) assert.equal(enabled(scale), false)
    })
    it('flips left at the right edge and clamps both vertical edges and small viewports', () => {
        assert.deepEqual(position({ left: 100, right: 140, top: 100, bottom: 140 }, { width: 360, height: 320 }, { width: 1000, height: 700 }), { left: 100, top: 152 })
        assert.deepEqual(position({ left: 940, right: 980, top: 660, bottom: 690 }, { width: 360, height: 320 }, { width: 1000, height: 700 }), { left: 632, top: 328 })
        assert.deepEqual(position({ left: -10, right: 10, top: -10, bottom: 10 }, { width: 224, height: 120 }, { width: 240, height: 136 }), { left: 8, top: 8 })
    })

    it('places a taller relationship preview below the canvas toolbar', () => {
        assert.deepEqual(position({ left: 860, right: 890, top: 420, bottom: 450 }, { width: 280, height: 370 },
            { width: 1704, height: 858, top: 64 }), { left: 860, top: 462 })
        assert.deepEqual(position({ left: 860, right: 890, top: 420, bottom: 450 }, { width: 280, height: 370 },
            { width: 1704, height: 858, top: 64 }, 'left'), { left: 568, top: 420 })
    })
    it('does no rendering for drive-by movement or hover above 20%', () => {
        const p = previewProbe()
        for (let i = 0; i < 100; i++) { p.hovered(true); p.preview.show(p.card(String(i)), p.anchor); p.hovered(false); p.preview.leave() }
        p.flush(); assert.equal(p.updates(), 0); assert.equal(p.timers.size, 0)
        p.zoom(.200001); p.preview.show(p.card('host'), p.anchor); p.flush()
        assert.equal(p.updates(), 0); assert.equal(p.events.length, 0)
    })
    it('reuses the canonical model and only mounts the final hovered object', () => {
        const p = previewProbe(), first = p.card('vm'), last = p.card('group')
        p.preview.show(first, p.anchor); p.preview.show(last, p.anchor)
        assert.equal(p.timers.size, 1); p.flush()
        assert.strictEqual(p.preview.state.card, last)
        assert.equal(p.updates(), 1); assert.deepEqual(p.events, ['dismiss'])
        p.preview.show(last, p.anchor); assert.equal(p.updates(), 1); assert.equal(p.timers.size, 0)
    })
    it('allows crossing onto the preview and inspects the same real object once', () => {
        const p = previewProbe(); p.preview.show(p.card('nic'), p.anchor); p.flush()
        p.hovered(false); p.preview.leave(); p.preview.keepOpen(); p.flush()
        assert.equal(p.preview.state.card.id, 'nic')
        p.preview.inspect(); assert.deepEqual(p.inspected, ['nic']); assert.equal(p.preview.state.card, undefined)
    })
    it('dismisses on leaving both surfaces, movement, or Escape, with no stale reopen', () => {
        const p = previewProbe(); p.preview.show(p.card('host'), p.anchor); p.flush()
        p.hovered(false); p.preview.leave(); p.flush(); assert.equal(p.preview.state.card, undefined)
        p.hovered(true)
        p.preview.show(p.card('vlan'), p.anchor); p.preview.hide(); p.flush(); assert.equal(p.preview.state.card, undefined)
        p.preview.show(p.card('bridge'), p.anchor); p.flush()
        p.preview.onKeyDown({ key: 'Escape' }); assert.equal(p.preview.state.card, undefined)
        p.preview.show(p.card('vm'), p.anchor); p.zoom(.21); p.flush(); assert.equal(p.preview.state.card, undefined)
    })
    it('rejects anchors removed or left during the open delay', () => {
        for (const change of ['connected', 'hovered'] as const) {
            const p = previewProbe(); p.preview.show(p.card('host'), p.anchor); p[change](false); p.flush()
            assert.equal(p.updates(), 0)
        }
    })
    it('coalesces repeated zoom dismissal into a single overlay update', () => {
        const p = previewProbe(); p.preview.show(p.card('host'), p.anchor); p.flush()
        for (let i = 0; i < 100; i++) p.preview.hide()
        assert.equal(p.updates(), 2)
        assert.equal(p.preview.state.card, undefined)
        assert.equal(p.timers.size, 0)
    })
    it('leaves the next card unobscured and retains the current preview during the next dwell', () => {
        const anchor = { left: 100, right: 196, top: 100, bottom: 186 }
        const nextCard = { left: 208, right: 304 }
        const point = position(anchor, { width: 180, height: 150 }, { width: 1200, height: 700 })
        assert.ok(point.top >= anchor.bottom || point.top + 150 <= anchor.top || point.left > nextCard.right)
        const p = previewProbe(), first = p.card('vm-a'), next = p.card('vm-b')
        p.preview.show(first, p.anchor); p.flush()
        p.preview.show(next, p.anchor)
        assert.strictEqual(p.preview.state.card, first, 'retain the current preview until its replacement is ready')
        assert.deepEqual(p.delays, [300, 0])
        p.flush(); assert.strictEqual(p.preview.state.card, next)
    })
    it('cancels a pending neighbour switch when the pointer returns to the original card', () => {
        const p = previewProbe(), first = p.card('vm-a')
        p.preview.show(first, p.anchor); p.flush()
        p.preview.show(p.card('vm-b'), p.anchor); p.preview.show(first, p.anchor); p.flush()
        const updated = p.card('vm-a'); p.preview.updateCard(updated, p.anchor)
        assert.strictEqual(p.preview.state.card, updated)
    })
    it('does not restart dwell or switch early when a pending neighbour receives live metrics', () => {
        const p = previewProbe(), first = p.card('vm-a'), updated = p.card('vm-b')
        p.preview.show(first, p.anchor); p.flush()
        p.preview.show(p.card('vm-b'), p.anchor)
        for (let i = 0; i < 20; i++) {
            p.preview.show(updated, p.anchor)
            p.preview.updateCard(updated, p.anchor)
            assert.strictEqual(p.preview.state.card, first)
        }
        assert.deepEqual(p.delays, [300, 0])
        p.flush(); assert.strictEqual(p.preview.state.card, updated)
    })
    it('keeps a stationary hover open through repeated live card and group updates', () => {
        for (const id of ['host', 'vm', 'nic', 'vlan', 'bridge', 'group']) {
            const p = previewProbe(); p.preview.show(p.card(id), p.anchor); p.flush()
            for (let tick = 0; tick < 20; tick++) {
                const next = p.card(id)
                p.preview.updateCard(next, p.anchor)
                p.preview.validate((visible: string) => visible === id)
                p.preview.leave() // A DOM refresh may emit leave although the pointer still covers the card.
                p.flush()
                assert.strictEqual(p.preview.state.card, next)
            }
            assert.equal(p.timers.size, 0, 'no keep-alive polling or expiry timer')
        }
    })
    it('uses the newest model when data changes during the initial delay', () => {
        const p = previewProbe(), next = p.card('group')
        p.preview.show(p.card('group'), p.anchor); p.preview.updateCard(next, p.anchor); p.flush()
        assert.strictEqual(p.preview.state.card, next)
        p.preview.validate(() => false)
        assert.equal(p.preview.state.card, undefined, 'a removed object closes its preview')
    })
    it('does not dismiss on routine layout passes and binds all merged object cards', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const component = ast.statements.filter(ts.isClassDeclaration).find(c => c.name?.text === 'Topology')!
        const method = (name: string) => component.members.find(m => m.name?.getText(ast) === name)!.getText(ast)
        for (const name of ['renderTree', 'initTree', 'onResize']) assert.ok(!method(name).includes('hoverPreview?.hide()'))
        assert.ok(method('renderNodes').indexOf("node.on('mouseenter'") > method('renderNodes').indexOf('entered.merge(node)'))
        assert.ok(method('renderTree').includes('hoverPreview?.validate'))
    })
    it('avoids a visible right panel while ignoring collapsed or off-screen panels', () => {
        const viewport = { width: 1200, height: 800 }
        const free = topologyHoverPreviewViewport(viewport, [{ left: 850, right: 1190, top: 64, bottom: 800 }])
        assert.equal(free.width, 842)
        const point = position({ left: 780, right: 820, top: 400, bottom: 450 }, { width: 180, height: 150 }, free)
        assert.ok(point.left + 180 < 850)
        assert.deepEqual(topologyHoverPreviewViewport(viewport, [{ left: 1200, right: 1200, top: 64, bottom: 800 },
            { left: 850, right: 1190, top: 900, bottom: 1000 }]), viewport)
    })
    it('portals one screen-space halo outside the actual card at 10/15/20%, leaving SVG states and styles untouched', () => {
        for (const scale of [.1, .15, .2]) {
            const p = previewProbe(); p.zoom(scale)
            p.attrs.set('class', 'node node-selected topology-focus-hit infra-focus-hit')
            p.paint.set('stroke', 'red')
            p.preview.show(p.card('vm'), p.anchor); p.flush()
            const halo = p.preview.render().children[0]
            assert.equal(halo.props.className, 'topology-hover-source-halo')
            assert.equal(halo.props['aria-hidden'], 'true')
            assert.equal(halo.props['data-source-id'], 'vm')
            assert.equal(halo.props.style.left, 99)
            assert.equal(halo.props.style.width, 440 * scale + 2)
            assert.equal(halo.props.style.height, 384 * scale + 2)
            assert.equal(halo.props.style.borderRadius, 14 * (440 * scale) / p.card('vm').model.width + 1)
            assert.equal(p.attrs.size, 1); assert.equal(p.paint.size, 1)
            assert.equal(p.attrs.get('class'), 'node node-selected topology-focus-hit infra-focus-hit')
            assert.equal(p.paint.get('stroke'), 'red')
            p.preview.hide()
            assert.equal(p.preview.render(), null)
            assert.equal(p.preview.state.source, undefined)
        }
    })
    it('keeps the halo tied to the visible preview throughout delayed candidate replacement', () => {
        const p = previewProbe()
        p.preview.show(p.card('vm-a'), p.anchor); p.flush()
        p.preview.show(p.card('vm-b'), p.anchor)
        assert.equal(p.preview.render().children[0].props['data-source-id'], 'vm-a')
        p.flush()
        assert.equal(p.preview.render().children[0].props['data-source-id'], 'vm-b')
        p.preview.suspend()
        assert.equal(p.preview.render(), null)
    })
    it('suppresses pending and new previews throughout a pan or zoom gesture', () => {
        const p = previewProbe(); p.preview.show(p.card('vm'), p.anchor); p.preview.suspend(); p.flush()
        p.preview.show(p.card('group'), p.anchor); p.flush(); assert.equal(p.preview.state.card, undefined)
        p.preview.resume(); p.preview.show(p.card('group'), p.anchor); p.flush()
        assert.equal(p.preview.state.card.id, 'group')
    })
})
