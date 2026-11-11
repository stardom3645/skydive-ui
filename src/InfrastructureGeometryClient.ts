import { computeInfrastructureGeometry, InfrastructureGeometryJob, InfrastructureGeometryResult, InfrastructureGeometryResponse } from './InfrastructureGeometry'
import { InfrastructureCompactPlan } from './InfrastructureCompactLayout'
import { CompactRoute } from './InfrastructureCompactRouting'

type Pending = { id: number; key: string; job: InfrastructureGeometryJob }
export interface GeometryWorker {
    onmessage: ((event: MessageEvent<InfrastructureGeometryResponse>) => void) | null
    onerror: ((event: any) => void) | null
    onmessageerror: ((event: any) => void) | null
    postMessage(message: { id: number; job: InfrastructureGeometryJob }): void
    terminate(): void
}

/** One worker per topology, one running job and at most one pending scene.
 * Rapid expand/collapse/refresh replaces pending work, never queues every frame.
 * An obsolete result may warm the bounded cache but cannot repaint the scene. */
export class InfrastructureGeometryClient {
    private worker?: GeometryWorker
    private cache = new Map<string, InfrastructureGeometryResult>()
    private identities = new WeakMap<object, number>()
    private nextIdentity = 0
    private serial = 0
    private running?: Pending
    private pending?: Pending
    private desired?: string
    private disposed = false

    constructor(factory: () => GeometryWorker, private ready: () => void) {
        try {
            this.worker = factory()
            this.worker.onmessage = ({ data }) => this.receive(data)
            this.worker.onerror = this.worker.onmessageerror = () => this.fail()
        } catch (_) { /* Unsupported/blocked worker: retain synchronous behavior. */ }
    }

    beginFrame() { this.desired = undefined; this.pending = undefined }
    finishFrame() { this.beginFrame() }
    get waiting() { return this.desired !== undefined }
    identity(plan?: InfrastructureCompactPlan) {
        if (!plan) return 0
        if (!this.identities.has(plan)) this.identities.set(plan, ++this.nextIdentity)
        return this.identities.get(plan)!
    }
    compact(key: string, job: Extract<InfrastructureGeometryJob, { kind: 'compact' }>) {
        return this.read(`compact:${key}`, job) as InfrastructureCompactPlan | undefined
    }
    traffic(key: string, job: Extract<InfrastructureGeometryJob, { kind: 'traffic' }>) {
        return this.read(`traffic:${key}`, job) as Map<string, CompactRoute> | undefined
    }
    private remember(key: string, result: InfrastructureGeometryResult) {
        this.cache.delete(key); this.cache.set(key, result)
        if (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value!)
    }
    private read(key: string, job: InfrastructureGeometryJob): InfrastructureGeometryResult | undefined {
        const cached = this.cache.get(key)
        if (cached) return cached
        if (!this.worker) {
            const result = computeInfrastructureGeometry(job)
            this.remember(key, result)
            return result
        }
        this.desired = key
        if (this.running?.key !== key) {
            this.pending = { id: ++this.serial, key, job }
            this.start()
        }
        return undefined
    }
    private start() {
        if (this.running || !this.pending || !this.worker) return
        this.running = this.pending; this.pending = undefined
        try { this.worker.postMessage({ id: this.running.id, job: this.running.job }) }
        catch (_) { this.fail() }
    }
    private receive(response: InfrastructureGeometryResponse) {
        if (this.disposed || !this.running || response.id !== this.running.id) return
        if (response.error || !response.result) { this.fail(); return }
        const key = this.running.key
        this.remember(key, response.result)
        this.running = undefined
        this.start()
        if (this.desired === key) this.ready()
    }
    private fail() {
        if (this.disposed) return
        this.worker?.terminate(); this.worker = undefined
        this.running = this.pending = undefined
        if (this.desired !== undefined) {
            // postMessage can fail synchronously. Resume after the current
            // preflight has restored its last committed presentation.
            Promise.resolve().then(() => { if (!this.disposed && this.desired !== undefined) this.ready() })
        }
    }
    clear() { this.beginFrame(); this.cache.clear() }
    dispose() {
        this.disposed = true; this.worker?.terminate(); this.worker = undefined
        this.running = this.pending = undefined; this.clear()
    }
}
