import { strict as assert } from 'assert'
import { canonicalVMUUID, parseExternalObjectRequest, resolveExternalObject, externalObjectURL, safeLocalReturn, sameAnalyzerOrigin } from '../src/ExternalObjectNavigation'
import { wallObjectLinks } from '../src/WallNavigationAPI'
import { RelationNode, RelationEdge } from '../src/TopologyRelationTraversal'

const uuid = '12345678-1234-5678-abcd-123456789012'
const n = (id: string, Type: string, data: any = {}): RelationNode => ({ id, data: { Name: id, Type, ...data } })
const kube = (id: string, Type: string, cluster: string, namespace = '', Name = id) => n(id, Type, { Name, Manager: 'k8s', ClusterName: cluster, K8s: { UID: id, Namespace: namespace } })
const edge = (source: RelationNode, target: RelationNode): RelationEdge => ({ id: source.id + '-' + target.id, source, target, data: { RelationType: 'ownership' } })

describe('External object identity contract', () => {
    it('leaves direct access alone and validates a versioned single identity without name/IP fallbacks', () => {
        assert.deepEqual(parseExternalObjectRequest('?config=existing'), {})
        const parsed = parseExternalObjectRequest('?ndv=1&ndKind=vm&ndID=' + uuid + '&from=1000&to=2000&wallDashboard=vm-dash&wallPanel=3')
        assert.deepEqual(parsed.request?.selector, { kind: 'vm', id: uuid })
        for (const query of ['ndv=2&ndKind=vm&ndID=' + uuid, 'ndv=1&ndKind=vm&ndID=10.0.0.1',
            'ndv=1&ndKind=host&ndID=my-host', 'ndv=1&ndKind=vm&ndID=' + uuid + '&ndID=' + uuid,
            'ndv=1&ndKind=vm&ndID=' + uuid + '&from=2000&to=1000', 'ndv=1&ndKind=vm&ndID=' + uuid + '&wallDashboard=../../login',
            'ndv=1&ndKind=vm&ndID=' + uuid + '&config=https://another.test/config', 'ndv=1&ndKind=vm&ndID=' + uuid + '&data=https://another.test/graph']) assert.ok(parseExternalObjectRequest(query).error)
        assert.equal(canonicalVMUUID(uuid.replace(/-/g, '').toUpperCase()), uuid)
        assert.equal(canonicalVMUUID('00000000-0000-0000-0000-000000000000'), undefined)
    })
    it('encodes identifiers, keeps only bounded Wall context and never copies arbitrary return URLs', () => {
        const request = parseExternalObjectRequest('?ndv=1&ndKind=vm&ndID=' + uuid + '&from=now-1h&to=now&returnTo=https://evil.test').request!
        const link = externalObjectURL('http://netdive.test:8082/ui_v2/?data=old#stale', request)!
        assert.equal(new URL(link).pathname, '/ui_v2/')
        assert.equal(new URL(link).searchParams.get('returnTo'), null)
        assert.deepEqual(parseExternalObjectRequest(new URL(link).search).request, request)
        assert.equal(externalObjectURL('javascript:alert(1)', request), undefined)
        for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/login?again=1', { pathname: '//evil.test' }]) assert.equal(safeLocalReturn(value), '/')
        assert.equal(safeLocalReturn('/?ndv=1&ndKind=vm&ndID=' + uuid), '/?ndv=1&ndKind=vm&ndID=' + uuid)
        assert.equal(sameAnalyzerOrigin('http://netdive.test:8082', 'http://netdive.test:8082/ui_v2/'), true)
        for (const endpoint of ['https://another.test', 'http://user:secret@netdive.test:8082', 'http://[bad', 'javascript:alert(1)']) assert.equal(sameAnalyzerOrigin(endpoint, 'http://netdive.test:8082/ui_v2/'), false)
    })
    it('uses only collected VM UUIDs and fails closed for migrated/duplicated, deleted and missing objects', () => {
        const vm = n('graph-vm', 'libvirt', { UUID: uuid, Name: 'same-name' }), host = n('host-id', 'host', { Name: 'same-name', ManagementIP: '10.0.0.1' })
        const nodes = new Map([vm, host].map(a => [a.id, a]))
        assert.deepEqual(resolveExternalObject({ kind: 'vm', id: uuid }, nodes, []), { state: 'ready', nodeID: vm.id })
        assert.equal(resolveExternalObject({ kind: 'vm', id: 'same-name' }, nodes, []).state, 'not-found')
        assert.deepEqual(resolveExternalObject({ kind: 'graph', id: host.id }, nodes, []), { state: 'ready', nodeID: host.id })
        nodes.set('old-host-vm', n('old-host-vm', 'libvirt', { UUID: uuid, State: 'DOWN' }))
        assert.equal(resolveExternalObject({ kind: 'vm', id: uuid }, nodes, []).state, 'ambiguous')
        vm.data.DeletedAt = 1; nodes.delete('old-host-vm')
        assert.equal(resolveExternalObject({ kind: 'vm', id: uuid }, nodes, []).state, 'not-found')
    })
    it('scopes equal resource names through a collected cluster-incarnation UID and membership edges', () => {
        const a = kube('root-a', 'cluster', 'same-a'), b = kube('root-b', 'cluster', 'same-b')
        const sa = kube('system-a', 'namespace', 'same-a', '', 'kube-system'), sb = kube('system-b', 'namespace', 'same-b', '', 'kube-system')
        const na = kube('ns-a', 'namespace', 'same-a', '', 'app'), nb = kube('ns-b', 'namespace', 'same-b', '', 'app')
        const pa = kube('pod-a', 'pod', 'same-a', 'app', 'api'), pb = kube('pod-b', 'pod', 'same-b', 'app', 'api')
        const nodes = new Map([a, b, sa, sb, na, nb, pa, pb].map(a => [a.id, a])), edges = [edge(a, sa), edge(b, sb), edge(a, na), edge(b, nb), edge(na, pa), edge(nb, pb)]
        const selector = { kind: 'kubernetes' as const, id: pa.id, clusterUID: sa.id }
        assert.deepEqual(resolveExternalObject(selector, nodes, edges), { state: 'ready', nodeID: pa.id })
        assert.equal(resolveExternalObject({ ...selector, clusterUID: sb.id }, nodes, edges).state, 'not-found')
        assert.equal(resolveExternalObject({ ...selector, clusterUID: 'same-a' }, nodes, edges).state, 'unsupported')
        const extraSystem = kube('system-old', 'namespace', 'same-a', '', 'kube-system'); nodes.set(extraSystem.id, extraSystem)
        assert.equal(resolveExternalObject(selector, nodes, [...edges, edge(a, extraSystem)]).state, 'ambiguous')
        nodes.delete(extraSystem.id)
        pb.data.K8s.UID = pa.id
        assert.equal(resolveExternalObject(selector, nodes, edges).state, 'ambiguous')
        pb.data.K8s.UID = pb.id; sa.data.K8s.UID = sb.id
        assert.equal(resolveExternalObject({ ...selector, clusterUID: sb.id }, nodes, edges).state, 'ambiguous')
        const orphan = { ...pa, id: 'orphan', data: { ...pa.data, K8s: { ...pa.data.K8s, UID: 'orphan' } } }; nodes.set(orphan.id, orphan)
        assert.equal(resolveExternalObject({ ...selector, id: orphan.id }, nodes, edges).state, 'unsupported')
    })
})

describe('Verified Wall object links', () => {
    const catalog = { version: 1, state: 'ready', wallURL: 'https://wall.test:8081/portal/', orgId: 1, vmUUID: uuid, domains: ['i-2-1-VM'],
        dashboards: [{ uid: 'vm-dash', title: 'VM', uuidVariable: 'vm_uuid' }] }
    it('uses the saved origin, actual UUID variable and validated time/panel context', () => {
        const links = wallObjectLinks(catalog, uuid, 'i-2-1-VM', { from: '1000', to: '2000', dashboardUID: 'vm-dash', panelID: '3' })
        assert.equal(links.length, 1)
        const url = new URL(links[0].url)
        assert.equal(url.origin, 'https://wall.test:8081'); assert.equal(url.pathname, '/portal/d/vm-dash')
        assert.equal(url.searchParams.get('var-vm_uuid'), uuid); assert.equal(url.searchParams.get('from'), '1000'); assert.equal(url.searchParams.get('viewPanel'), '3')
        assert.equal(url.searchParams.get('orgId'), '1')
    })
    it('does not advertise missing, conflicting or unverified dashboards/metrics', () => {
        for (const candidate of [{ ...catalog, state: 'not-found' }, { ...catalog, vmUUID: undefined }, { ...catalog, domains: ['another-domain'] },
            { ...catalog, domains: ['i-2-1-VM', 'clone'] }, { ...catalog, wallURL: 'https://user:password@wall.test' },
            { ...catalog, dashboards: [{ uid: '../outside', title: 'bad', uuidVariable: 'vm_uuid' }] }]) assert.deepEqual(wallObjectLinks(candidate, uuid, 'i-2-1-VM'), [])
        assert.deepEqual(wallObjectLinks(catalog, uuid, 'i-2-1-VM', { from: 'javascript:bad', to: 'now' }), [])
        assert.deepEqual(wallObjectLinks(catalog, uuid, 'i-2-1-VM', { orgID: '2' }), [])
        assert.deepEqual(wallObjectLinks({ ...catalog, orgId: undefined }, uuid, 'i-2-1-VM'), [])
    })
    it('prepares an idempotent native Wall link without changing dashboard queries, variables or layout', () => {
        const { prepareDashboard } = require('../scripts/prepare-wall-netdive-link.cjs')
        const dashboard = { uid: 'actual-export', title: 'VM', panels: [{ id: 1, targets: [{ expr: 'unchanged' }] }],
            templating: { list: [{ name: 'vm_uuid', type: 'query', query: { query: 'label_values(libvirt_domain_info_meta,uuid)' } }] }, links: [{ title: 'existing', url: '/existing' }] }
        const original = JSON.stringify(dashboard), patched = prepareDashboard(dashboard, 'http://netdive.test:8082/ui_v2/')
        assert.equal(JSON.stringify(dashboard), original)
        assert.deepEqual(patched.panels, dashboard.panels); assert.deepEqual(patched.templating, dashboard.templating)
        assert.equal(patched.links[0].url, 'http://netdive.test:8082/ui_v2/?ndv=1&ndKind=vm&ndID=${vm_uuid:percentencode}&from=${__from}&to=${__to}&wallDashboard=${__dashboard.uid}&wallOrg=${__org.id}')
        assert.deepEqual(prepareDashboard(patched, 'http://netdive.test:8082/ui_v2/'), patched)
        assert.throws(() => prepareDashboard({ ...dashboard, templating: { list: [{ name: 'host', type: 'query', query: 'label_values(node_uname_info,instance)' }] } }, 'http://netdive.test:8082/ui_v2/'))
    })
})
