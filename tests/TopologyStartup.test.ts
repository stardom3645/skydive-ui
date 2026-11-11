import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as ts from 'typescript'
import * as vm from 'vm'
import * as path from 'path'
import { TopologyMessageQueue } from '../src/TopologyMessageQueue'

describe('Topology startup presentation', () => {
    function probe() {
        const frames = new Map<number, () => void>(), timers = new Map<number, () => void>(); let id = 0, ready = 0
        const attributes: any = {}, context: any = { React: { PureComponent: class {
            state: any; constructor(public props: any) {}
            setState(patch: any, callback?: () => void) { Object.assign(this.state, patch); callback?.() }
        }, createRef: () => ({ current: { parentElement: { setAttribute: (key: string, value: string) => attributes[key] = value } } }) }, window: {
            requestAnimationFrame: (fn: () => void) => { frames.set(++id, fn); return id }, cancelAnimationFrame: (key: number) => frames.delete(key),
            setTimeout: (fn: () => void) => { timers.set(++id, fn); return id }, clearTimeout: (key: number) => timers.delete(key)
        } }
        const source = fs.readFileSync(path.resolve(__dirname, '../src/TopologyStartup.tsx'), 'utf8')
        const ast = ts.createSourceFile('Startup.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const declaration = ast.statements.find(ts.isClassDeclaration)!
        vm.createContext(context); vm.runInContext(ts.transpile(declaration.getText(ast).replace('export ', '') + ';this.Startup=TopologyStartup',
            { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2018 }), context)
        const startup = new context.Startup({ onReady: () => ready++ })
        const flush = (queue: Map<number, () => void>) => { const current = Array.from(queue.values()); queue.clear(); current.forEach(fn => fn()) }
        return { startup, frames, timers, attributes, flush, ready: () => ready }
    }
    it('waits for card commits and stable Fit, then reveals the complete scene once', async () => {
        const p = probe(); p.startup.componentDidMount()
        let stable = false, commit: () => void = () => undefined
        const committed = new Promise<void>(resolve => commit = resolve)
        p.startup.settle(() => committed, () => stable); p.flush(p.timers)
        assert.equal(p.attributes['data-topology-startup'], 'loading'); assert.equal(p.frames.size, 0)
        commit(); await Promise.resolve(); await Promise.resolve()
        assert.equal(p.frames.size, 0)
        stable = true; p.flush(p.timers); await Promise.resolve(); await Promise.resolve()
        p.flush(p.frames); assert.equal(p.ready(), 0); p.flush(p.frames)
        assert.equal(p.ready(), 1); assert.equal(p.attributes['data-topology-startup'], 'revealing')
        p.flush(p.timers); assert.equal(p.attributes['data-topology-startup'], 'ready')
    })
    it('rejects an obsolete async completion after re-entry or unmount', async () => {
        const p = probe(); let commit: () => void = () => undefined
        const committed = new Promise<void>(resolve => commit = resolve)
        p.startup.settle(() => committed, () => true); p.flush(p.timers); p.startup.begin()
        commit(); await Promise.resolve(); await Promise.resolve(); p.flush(p.frames)
        assert.equal(p.ready(), 0); assert(p.startup.loading)
        p.startup.settle(() => Promise.resolve(), () => true); p.startup.componentWillUnmount(); p.flush(p.timers)
        assert.equal(p.frames.size, 0)
    })
    it('paints the shell before consuming a snapshot, preserving subsequent event order and cancelling teardown', () => {
        const previous = (global as any).window, frames: Array<() => void> = [], timers: Array<() => void> = [], consumed: string[] = []
        ;(global as any).window = { requestAnimationFrame: (fn: () => void) => frames.push(fn), setTimeout: (fn: () => void) => timers.push(fn), clearTimeout() {}, cancelAnimationFrame() {} }
        try {
            const queue = new TopologyMessageQueue(msg => consumed.push(msg))
            queue.push('SyncReply'); queue.push('NodeUpdated')
            assert.deepEqual(consumed, []); frames.shift()!(); assert.deepEqual(consumed, [])
            frames.shift()!(); timers.shift()!(); assert.deepEqual(consumed, ['SyncReply', 'NodeUpdated'])
            queue.push('late'); queue.dispose(); timers.splice(0).forEach(fn => fn())
            assert.equal(consumed.length, 2)
        } finally { (global as any).window = previous }
    })
})
