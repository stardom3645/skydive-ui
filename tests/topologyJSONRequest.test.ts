import { strict as assert } from 'assert'
import { topologyJSONRequest } from '../src/api/topologyJSONRequest'

class FakeXMLHttpRequest {
    static latest?: FakeXMLHttpRequest
    status = 200
    responseText = '{"ok":true}'
    requestHeaders: Record<string, string> = {}
    method = ''
    url = ''
    sent = false
    aborted = false
    onload?: () => void
    onerror?: () => void
    onabort?: () => void
    onloadend?: () => void
    constructor() { FakeXMLHttpRequest.latest = this }
    open(method: string, url: string) { this.method = method; this.url = url }
    setRequestHeader(name: string, value: string) { this.requestHeaders[name] = value }
    send() { this.sent = true }
    abort() { this.aborted = true; this.onabort?.(); this.onloadend?.() }
    complete() { this.onload?.(); this.onloadend?.() }
    fail() { this.onerror?.(); this.onloadend?.() }
}

describe('topology JSON request lifecycle', () => {
    let original: any
    beforeEach(() => {
        original = (globalThis as any).XMLHttpRequest
        ;(globalThis as any).XMLHttpRequest = FakeXMLHttpRequest
    })
    afterEach(() => {
        if (original === undefined) delete (globalThis as any).XMLHttpRequest
        else (globalThis as any).XMLHttpRequest = original
        FakeXMLHttpRequest.latest = undefined
    })

    it('keeps GET headers and no-store semantics and resolves a fetch-compatible response', async () => {
        const pending = topologyJSONRequest('/api/topology', { cache: 'no-store', headers: { 'X-Auth-Token': 'token' } })
        const xhr = FakeXMLHttpRequest.latest!
        assert.equal(xhr.method, 'GET')
        assert.equal(xhr.url, '/api/topology')
        const headers = Object.entries(xhr.requestHeaders).reduce<Record<string, string>>((result, [key, value]) => {
            result[key.toLowerCase()] = value
            return result
        }, {})
        assert.equal(headers['x-auth-token'], 'token')
        assert.equal(headers['cache-control'], 'no-cache, no-store')
        xhr.complete()
        const response = await pending
        assert.equal(response.ok, true)
        assert.deepEqual(await response.json(), { ok: true })
    })

    it('cancels an active request with AbortError and does not leave it pending', async () => {
        const controller = new AbortController()
        const pending = topologyJSONRequest('/api/topology', { signal: controller.signal })
        const xhr = FakeXMLHttpRequest.latest!
        controller.abort()
        assert.equal(xhr.aborted, true)
        await assert.rejects(pending, error => (error as any)?.name === 'AbortError')
    })

    it('rejects before sending when the signal was already aborted', async () => {
        const controller = new AbortController()
        controller.abort()
        const pending = topologyJSONRequest('/api/topology', { signal: controller.signal })
        assert.equal(FakeXMLHttpRequest.latest, undefined)
        await assert.rejects(pending, error => (error as any)?.name === 'AbortError')
    })

    it('rejects transport failures instead of returning an empty response', async () => {
        const pending = topologyJSONRequest('/api/topology')
        FakeXMLHttpRequest.latest!.fail()
        await assert.rejects(pending, error => error instanceof TypeError && error.message.includes('Network error'))
    })
})
