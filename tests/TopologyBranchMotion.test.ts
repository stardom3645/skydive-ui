import { strict as assert } from 'assert'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { runInNewContext } from 'vm'
import * as ts from 'typescript'
import { animateBranchPaint, branchPathTween, captureBranchPaint } from '../src/TopologyBranchMotion'

describe('Topology branch motion', () => {
    it('keeps both endpoints on their respective positions throughout a route transition', () => {
        const path = 'M 10,20 C 20,25 25,30 40,35 L 50,40'
        const tween = branchPathTween(path, { x: -10, y: 15 }, { x: 30, y: -5 })
        assert.equal(tween(1), 'M 0,35 C 20,35 35,35 60,35 L 80,35')
        assert.equal(tween(.5), 'M 5,27.5 C 20,30 30,32.5 50,35 L 65,37.5')
        assert.equal(tween(0), path)
    })

    it('keeps unsupported commands intact for specialized routing', () => {
        const path = 'M0,0 A10,10 0 0,0 20,0'
        assert.equal(branchPathTween(path, { x: 20, y: 0 }, { x: 0, y: 0 })(.5), path)
    })

    it('waits for new cards and advances through intermediate frames after a long paint gap', async () => {
        const callbacks = new Map<number, FrameRequestCallback>()
        let frameID = 0
        const frame = (now: number) => {
            const pending = [...callbacks.values()]
            callbacks.clear()
            pending.forEach(callback => callback(now))
        }
        const original = { document: global.document, requestAnimationFrame: global.requestAnimationFrame,
            cancelAnimationFrame: global.cancelAnimationFrame }
        Object.assign(global, {
            document: { createElementNS: () => ({ setAttribute() {}, remove() {} }) },
            requestAnimationFrame: (callback: FrameRequestCallback) => { callbacks.set(++frameID, callback); return frameID },
            cancelAnimationFrame: (id: number) => callbacks.delete(id)
        })
        try {
            const paintNode = (id: string, x: number) => ({ id: `node-${id}`, style: { opacity: '1' },
                classList: { contains: () => false }, position: '',
                transform: { baseVal: { numberOfItems: 1, getItem: () => ({ matrix: { e: x, f: 0 } }) } },
                setAttribute(_name: string, value: string) { this.position = value } })
            const nodeForID = { parent: paintNode('parent', 20), child: paintNode('child', 100) }
            let nodes = [nodeForID.parent]
            const scene = { querySelectorAll: (selector: string) => selector === 'g.nodes > g.node' ? nodes : [],
                querySelector: () => null, classList: { contains: () => false }, insertBefore() {} } as unknown as SVGGElement
            const camera = { x: 0, y: 0, k: 1 }
            const before = captureBranchPaint(scene, camera, 'parent')
            nodes = [...nodes, nodeForID.child]
            let commit!: () => void
            const ready = new Promise<void>(resolve => { commit = resolve })
            let finished = false
            animateBranchPaint(scene, before, camera, 'parent', true, { width: 200, height: 200 }, () => {}, ready, () => { finished = true })
            assert.equal(callbacks.size, 0)
            assert.equal(nodeForID.child.position, 'translate(20,0)')
            assert.equal(nodeForID.child.style.opacity, '0')

            commit()
            await ready
            frame(500)
            frame(1400)
            assert.equal(finished, false)
            assert.notEqual(nodeForID.child.position, 'translate(20,0)')
            assert.notEqual(nodeForID.child.position, 'translate(100,0)')
            for (let now = 1416; now < 1900 && !finished; now += 16) frame(now)
            assert.equal(finished, true)
            assert.equal(nodeForID.child.position, 'translate(100,0)')
            assert.equal(nodeForID.child.style.opacity, '1')
            assert.equal(callbacks.size, 0)
        } finally { Object.assign(global, original) }
    })

    it('paints live graph updates once after the active branch animation finishes', () => {
        const source = readFileSync(resolve(__dirname, '../src/Topology.tsx'), 'utf8')
        const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const topology = ast.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === 'Topology')!
        const methods = topology.members.filter(member => member.name
            && ['refreshLiveTopology', 'finishBranchMotion'].includes(member.name.getText(ast)))
            .map(member => member.getText(ast)).join('\n')
        const probe = runInNewContext(ts.transpile(`new class { ${methods} }`, { target: ts.ScriptTarget.ES2020 }))
        let paints = 0
        probe.renderTree = () => { paints++ }
        probe.stopBranchMotion = () => assert.fail('a live update must not stop the branch motion')
        probe.refreshLiveTopology()
        probe.refreshLiveTopology()
        assert.equal(paints, 0)
        probe.finishBranchMotion()
        assert.equal(paints, 1)
        probe.finishBranchMotion()
        assert.equal(paints, 1)
        probe.refreshLiveTopology()
        assert.equal(paints, 2)
    })
})
