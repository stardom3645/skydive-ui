import { strict as assert } from 'assert'
import { serialize, deserialize } from 'v8'
import { GeometryWorker, InfrastructureGeometryClient } from '../src/InfrastructureGeometryClient'
import { computeInfrastructureGeometry, InfrastructureGeometryJob, InfrastructureGeometryRequest } from '../src/InfrastructureGeometry'

const compact = (offset = 0): Extract<InfrastructureGeometryJob, { kind: 'compact' }> => ({ kind: 'compact',
    cards: [{ id: 'host', type: 'host', weight: 5020, x: offset, y: 0, width: 480, height: 300 },
        { id: 'vm', hostID: 'host', parentID: 'host', type: 'libvirt', weight: 7080, x: offset, y: 700, width: 480, height: 400 }],
    edges: [{ id: 'hierarchy:host->vm', sourceID: 'host', targetID: 'vm', hierarchy: true }], viewport: { width: 1300, height: 900 } })
class FakeWorker implements GeometryWorker {
    onmessage: GeometryWorker['onmessage'] = null
    onerror: GeometryWorker['onerror'] = null
    onmessageerror: GeometryWorker['onmessageerror'] = null
    jobs: InfrastructureGeometryRequest[] = []
    terminated = false
    postMessage(message: InfrastructureGeometryRequest) { this.jobs.push(deserialize(serialize(message))) }
    terminate() { this.terminated = true }
    complete(index: number) { const request = this.jobs[index]
        this.onmessage?.({ data: deserialize(serialize({ id: request.id, result: computeInfrastructureGeometry(request.job) })) } as any) }
}

describe('Off-thread Infrastructure geometry', () => {
    it('preserves the existing exact positions, routes, Map/Set types and input data across the worker boundary', () => {
        const worker = new FakeWorker(); let paints = 0
        const client = new InfrastructureGeometryClient(() => worker, () => paints++)
        const job = compact(), input = serialize(job)
        client.beginFrame(); assert.equal(client.compact('scene', job), undefined)
        assert.equal(paints, 0); worker.complete(0); assert.equal(paints, 1)
        const plan = client.compact('scene', job)!
        assert.deepEqual(plan, computeInfrastructureGeometry(job))
        assert(plan.positions instanceof Map); assert(plan.movedIDs instanceof Set)
        assert.deepEqual(serialize(job), input)
        const traffic: Extract<InfrastructureGeometryJob, { kind: 'traffic' }> = { kind: 'traffic',
            cards: job.cards.map(card => ({ ...card, ...plan.positions.get(card.id)! })),
            edges: [{ id: 'relation:actual', sourceID: 'host', targetID: 'vm' }], preferred: plan.routes, regions: plan.bundles }
        client.beginFrame(); assert.equal(client.traffic('routes', traffic), undefined)
        worker.complete(1)
        assert.deepEqual(client.traffic('routes', traffic), computeInfrastructureGeometry(traffic))
        assert.equal(worker.jobs.length, 2)
    })
    it('coalesces rapid changes to one running and one latest pending scene; obsolete replies do not paint', () => {
        const worker = new FakeWorker(); let paints = 0
        const client = new InfrastructureGeometryClient(() => worker, () => paints++)
        for (let i = 0; i < 50; i++) { client.beginFrame(); client.compact(String(i), compact(i)) }
        assert.equal(worker.jobs.length, 1)
        worker.complete(0); assert.equal(worker.jobs.length, 2); assert.equal(paints, 0)
        assert.equal((worker.jobs[1].job as any).cards[0].x, 49)
        worker.complete(1); assert.equal(paints, 1)
    })
    it('does not repaint an obsolete expansion after collapse/layer change or unmount', () => {
        const worker = new FakeWorker(); let paints = 0
        const client = new InfrastructureGeometryClient(() => worker, () => paints++)
        client.beginFrame(); client.compact('old', compact())
        client.beginFrame(); client.finishFrame(); worker.complete(0)
        assert.equal(paints, 0)
        client.beginFrame(); client.compact('next', compact(100)); client.dispose(); worker.complete(1)
        assert.equal(paints, 0); assert(worker.terminated)
    })
    it('retains the synchronous path when workers are unavailable, and recovers from a worker error', async () => {
        const unavailable = new InfrastructureGeometryClient(() => { throw new Error('blocked') }, () => assert.fail())
        assert.deepEqual(unavailable.compact('scene', compact()), computeInfrastructureGeometry(compact()))
        const worker = new FakeWorker(); let paints = 0
        const client = new InfrastructureGeometryClient(() => worker, () => paints++)
        client.compact('scene', compact()); worker.onerror!({}); await Promise.resolve()
        assert.equal(paints, 1); assert(worker.terminated)
        assert.deepEqual(client.compact('scene', compact()), computeInfrastructureGeometry(compact()))
    })
    it('never reenters preflight synchronously when cloning/postMessage fails', async () => {
        const worker = new FakeWorker(); worker.postMessage = () => { throw new Error('clone failed') }
        let paints = 0
        const client = new InfrastructureGeometryClient(() => worker, () => paints++)
        assert.equal(client.compact('scene', compact()), undefined); assert.equal(paints, 0)
        await Promise.resolve(); assert.equal(paints, 1)
        assert(client.compact('scene', compact()))
    })
    it('distinguishes continuation plans and bounds cached scenes', () => {
        const client = new InfrastructureGeometryClient(() => { throw new Error('unsupported') }, () => undefined)
        const plan = client.compact('scene', compact())!
        assert.equal(client.identity(plan), client.identity(plan))
        assert.notEqual(client.identity(plan), client.identity({ ...plan }))
        for (let i = 0; i < 20; i++) client.compact(String(i), compact(i))
        assert.equal((client as any).cache.size, 8)
    })
})
