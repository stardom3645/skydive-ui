import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { parseExternalObjectRequest, sameAnalyzerOrigin, safeLocalReturn } from '../src/ExternalObjectNavigation'
import { authenticatedRequestOptions } from '../src/api/authentication'

function probe() {
    const ast = ts.createSourceFile('App.tsx', fs.readFileSync(path.resolve(__dirname, '../src/App.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const app = ast.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'App') as ts.ClassDeclaration
    const names = ['beginExternalObjectNavigation', 'checkExternalObjectAccess', 'applyExternalObjectNavigation']
    const methods = app.members.filter(member => member.name && names.includes(member.name.getText(ast))).map(member => member.getText(ast)).join('\n')
    const requests: Array<{ url: string; resolve: (response: any) => void; signal: AbortSignal }> = []
    const fetcher = (url: string, options: RequestInit) => new Promise((resolve, reject) => {
        requests.push({ url, resolve, signal: options.signal! })
        options.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    })
    const context: any = { parseExternalObjectRequest, sameAnalyzerOrigin, safeLocalReturn, authenticatedRequestOptions,
        AbortController, URL, URLSearchParams, fetch: fetcher, window: { location: { href: 'http://netdive.test:8082/ui_v2/' }, setTimeout, clearTimeout } }
    vm.createContext(context); vm.runInContext(ts.transpile(`class Probe { ${methods} }; this.Probe = Probe`, { target: ts.ScriptTarget.ES2018 }), context)
    const panel = new context.Probe(), navigations: any[] = [], search = '?ndv=1&ndKind=graph&ndID=collected'
    panel.props = { session: { endpoint: 'http://netdive.test:8082', token: 'local-token' }, history: { location: { pathname: '/', search }, push: (...args: any[]) => navigations.push(args) } }
    panel.state = {}; panel.setState = (update: any, complete?: () => void) => { Object.assign(panel.state, update); complete?.() }
    panel.tc = { resolveExternalObject: () => { throw new Error('unverified access must not resolve objects') } }
    return { panel, requests, navigations, search }
}
const settled = () => new Promise(resolve => setImmediate(resolve))

describe('External object access and request lifecycle', () => {
    it('does no access request on ordinary visits and cannot overwrite a newer invalid or cleared link with an aborted result', async () => {
        const { panel, requests, search } = probe()
        panel.beginExternalObjectNavigation(''); assert.equal(requests.length, 0)
        panel.beginExternalObjectNavigation(search); assert.equal(requests.length, 1)
        panel.beginExternalObjectNavigation('?ndv=1&ndKind=vm&ndID=not-a-uuid')
        await settled(); assert.equal(requests[0].signal.aborted, true); assert.equal(panel.state.externalObjectNavigation.state, 'invalid')
        panel.beginExternalObjectNavigation(search); panel.tc.closeRelationshipExplorer = () => undefined
        panel.beginExternalObjectNavigation(''); await settled(); assert.equal(panel.state.externalObjectNavigation, undefined)
    })
    it('preserves the local login target on 401, reports 403, and refuses a different Analyzer origin', async () => {
        for (const status of [401, 403]) {
            const { panel, requests, navigations, search } = probe()
            panel.externalObjectGraphReady = true; panel.beginExternalObjectNavigation(search)
            assert.equal(requests[0].url, 'http://netdive.test:8082/api/status')
            requests[0].resolve({ ok: false, status }); await settled()
            if (status === 401) { assert.equal(navigations[0][0], '/login'); assert.equal(navigations[0][1].from, '/' + search) }
            else assert.equal(panel.state.externalObjectNavigation.state, 'forbidden')
        }
        const { panel, requests, search } = probe(); panel.props.session.endpoint = 'https://another-analyzer.test'
        panel.beginExternalObjectNavigation(search); assert.equal(requests.length, 0); assert.equal(panel.state.externalObjectNavigation.state, 'invalid')
    })
})
