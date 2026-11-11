import { ReactNode, createElement, Fragment, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'

interface TopologyReactRoot {
    render(content: ReactNode): void
    unmount(): void
}

function RootContent({ content, onRendered }: { content: ReactNode, onRendered?: () => void }) {
    useLayoutEffect(() => { onRendered?.() }, [onRendered])
    return createElement(Fragment, null, content)
}

// D3 owns these containers; React owns only their contents. Reuse one React 18
// root per container instead of invoking the deprecated render API each tick.
export class TopologyReactRoots {
    private roots = new WeakMap<Element, { root: TopologyReactRoot, removing: boolean }>()
    private pending = new Map<Element, number>()
    private serial = 0
    private idle = new Set<() => void>()
    private staged = false
    private queued = new Map<Element, () => void>()
    private frame = 0

    setStaged(staged: boolean) {
        this.staged = staged
        if (!staged && this.queued.size) {
            if (this.frame) window.cancelAnimationFrame(this.frame)
            this.frame = 0
            const queued = Array.from(this.queued.values()); this.queued.clear(); queued.forEach(render => render())
        }
    }
    private scheduleBatch() {
        if (this.frame || !this.queued.size) return
        this.frame = window.requestAnimationFrame(() => {
            this.frame = 0
            // Give browser paint and Ant's layout effects a frame between
            // small initial batches. The whole graph remains hidden meanwhile.
            const batch = Array.from(this.queued.entries()).slice(0, 8)
            batch.forEach(([element, render]) => { this.queued.delete(element); render() })
            this.scheduleBatch()
        })
    }

    whenIdle(): Promise<void> {
        return this.pending.size ? new Promise(resolve => this.idle.add(resolve)) : Promise.resolve()
    }
    private notifyIdle() {
        if (this.pending.size) return
        this.idle.forEach(resolve => resolve()); this.idle.clear()
    }

    constructor(
        private create: (element: Element) => TopologyReactRoot = createRoot,
        private defer: (callback: () => void) => void = callback => queueMicrotask(callback)
    ) { }

    render(content: ReactNode, element: Element, onRendered?: () => void) {
        let entry = this.roots.get(element)
        if (!entry) {
            entry = { root: this.create(element), removing: false }
            this.roots.set(element, entry)
        }
        entry.removing = false
        const version = ++this.serial
        this.pending.set(element, version)
        const render = () => entry!.root.render(createElement(RootContent, { content, onRendered: () => {
            if (this.pending.get(element) === version) this.pending.delete(element)
            onRendered?.(); this.notifyIdle()
        } }))
        if (this.staged) { this.queued.set(element, render); this.scheduleBatch() }
        else render()
    }

    unmount(element: Element) {
        const entry = this.roots.get(element)
        if (!entry || entry.removing) return
        entry.removing = true
        this.queued.delete(element)
        if (!this.queued.size && this.frame) { window.cancelAnimationFrame(this.frame); this.frame = 0 }
        this.pending.delete(element); this.notifyIdle()
        // Topology teardown can run during the parent React root's commit.
        // Dispose nested roots after that commit, before the next browser task.
        this.defer(() => {
            if (!entry.removing || this.roots.get(element) !== entry) return
            entry.root.unmount()
            this.roots.delete(element)
        })
    }
}
