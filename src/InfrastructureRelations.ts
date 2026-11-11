import type { RelationEdge, RelationNode } from './TopologyRelationTraversal'

export type InfrastructureRelationType = 'membership' | 'placement' | 'physical' | 'virtual'
export const infrastructureRelationLabels: Record<InfrastructureRelationType, string> = {
    membership: '소속·구성', placement: '실행 위치', physical: '물리 연결', virtual: '가상 네트워크'
}
const type = (node: RelationNode) => String(node.data?.Type || '').toLowerCase()
const interfaces = new Set(['device', 'nic', 'interface', 'bond', 'bridge', 'ovsbridge', 'openvswitch', 'vlan',
    'ovsport', 'port', 'switchport', 'tuntap', 'tun', 'tap', 'veth', 'internal', 'patch'])

/** A collector-reported Linux dummy is an interface, not an invented endpoint.
 * Do not turn a name/type-only placeholder into a verified connection. */
export const verifiedLinuxDummy = (node: RelationNode) => type(node) === 'dummy'
    && String(node.data?.Driver || '').toLowerCase() === 'dummy'
    && Number.isInteger(Number(node.data?.IfIndex)) && Number(node.data?.IfIndex) > 0
    && Number(node.data?.MTU) > 0 && !!node.data?.MAC

export const verifiedDummyBridge = (edge: RelationEdge) => {
    const dummy = type(edge.source) === 'dummy' ? edge.source : edge.target
    const bridge = dummy === edge.source ? edge.target : edge.source
    return verifiedLinuxDummy(dummy) && ['bridge', 'ovsbridge'].includes(type(bridge))
        && Number(bridge.data?.IfIndex) > 0 && Number(dummy.data?.MasterIndex) === Number(bridge.data.IfIndex)
}

/** Direction is always the collected Parent → Child orientation. A network
 * adjacency is bidirectional; its stored orientation is not packet flow. */
export function infrastructureRelation(edge: RelationEdge): {
    type: InfrastructureRelationType; label: string; directed: boolean; evidence: string
} | undefined {
    if ([edge.source, edge.target].some(node => ['k8s', 'kubernetes'].includes(String(node.data?.Manager || '').toLowerCase()))) return
    const a = type(edge.source), b = type(edge.target), relation = String(edge.data?.RelationType || '').toLowerCase()
    const network = (node: RelationNode) => interfaces.has(type(node)) || verifiedLinuxDummy(node)
    let kind: InfrastructureRelationType | undefined
    if (relation === 'ownership' && a === 'host' && b === 'libvirt') kind = 'placement'
    else if ((relation === 'ownership' && (a === 'host' && network(edge.target) || a === 'switch' && b === 'switchport'
        || ['ovsbridge', 'openvswitch'].includes(a) && ['ovsport', 'port', 'internal'].includes(b)))
        || (relation === 'vownership' && a === 'libvirt' && network(edge.target))) kind = 'membership'
    // The LLDP probe records both ownership and layer2 for chassis → port.
    // This is chassis composition, not another cable or measured traffic hop.
    else if (relation === 'layer2' && a === 'switch' && b === 'switchport') kind = 'membership'
    // libvirt enrichInterface/enrichHostDev records NIC → domain as vlayer2;
    // the inverse vownership edge has a different meaning and is retained.
    else if (relation === 'vlayer2' && network(edge.source) && b === 'libvirt') kind = 'virtual'
    else if (['layer2', 'vlayer2', 'manual', 'vf', 'mapping', 'patch', 'veth', 'tunnel'].includes(relation)
        && network(edge.source) && network(edge.target)) {
        if ([a, b].includes('dummy') && !verifiedDummyBridge(edge)) return
        kind = relation !== 'vlayer2' && [a, b].includes('switchport') && [a, b].some(t => ['device', 'nic', 'interface'].includes(t))
            ? 'physical' : 'virtual'
    }
    if (!kind) return
    const manual = relation === 'manual' || edge.data?.ManualPortMapping || edge.data?.Source === 'manual'
    const lldp = edge.data?.LLDP || String(edge.data?.Probe || '').toLowerCase() === 'lldp'
        || edge.source.data?.LLDP || edge.target.data?.LLDP
    const evidence = manual ? '수동 포트 매핑' : lldp ? 'LLDP 수집' : relation === 'vlayer2' && b === 'libvirt'
        ? 'libvirt 수집 · NIC → VM 연결 구성' : [a, b].includes('dummy')
        ? 'netlink · dummy Driver / IfIndex / MasterIndex' : `수집 관계: ${relation}`
    return { type: kind, label: infrastructureRelationLabels[kind], directed: kind === 'membership' || kind === 'placement', evidence }
}
